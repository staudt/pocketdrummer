// App state: songs (persisted), UI state, transport info, and the footswitch actions.
import { computed, effect, signal } from '@preact/signals';
import { DrumEngine, engine } from '../audio/engine';
import { emptyPattern, PART_IDS, stepsPerBar, type HatChoice, type Meter, type PartId, type Pattern, type Song } from '../domain/model';
import { PATTERN_LIMITS, VELOCITY } from '../domain/types';
import type { DrummerInfo } from '../engine/drummer';
import { analyzeTake, MIN_TAKE_HITS, type TakeHit } from '../engine/freeTake';
import { registerTap } from '../input/tapTempo';
import { HAT_PATTERNS, RIDE_PATTERNS, V1_HAT_NAMES, V1_RIDE_NAMES } from '../data/hats';
import { DEFAULT_HATS, defaultPattern, fitPattern, resolvePattern } from '../engine/variations';

const KEY = 'pocketdrummer.v1';

interface Persisted {
  songs: Song[];
  current: string;
  countIn: boolean;
  /** 2 = hat/ride lists in the "most common first" order. */
  hatsOrder?: number;
}

/** Saved songs from before the hat lists were reordered: remap indices by pattern name. */
export function migrateHats(s: Song): Song {
  const map = (c: HatChoice | null): HatChoice | null => {
    if (!c || c.bank === 'none') return c;
    const [oldNames, list] = c.bank === 'ride' ? [V1_RIDE_NAMES, RIDE_PATTERNS] : [V1_HAT_NAMES, HAT_PATTERNS];
    const i = list.findIndex((p) => p.name === oldNames[c.index]);
    return { bank: c.bank, index: i < 0 ? 0 : i };
  };
  const parts = { ...s.parts };
  for (const id of PART_IDS) parts[id] = { ...parts[id], hats: map(parts[id].hats) };
  return { ...s, parts };
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function newSong(name = 'New song'): Song {
  return {
    id: uid(),
    name,
    bpm: 96,
    meter: 4,
    swing: false,
    ghosts: false,
    kit: 'virtuosity',
    parts: {
      verse: { pattern: defaultPattern(4), hats: DEFAULT_HATS },
      chorus: { pattern: null, hats: null },
      bridge: { pattern: null, hats: null },
    },
  };
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Persisted;
      if (Array.isArray(p.songs) && p.songs.length) {
        const songs = (p.hatsOrder ?? 1) < 2 ? p.songs.map(migrateHats) : p.songs;
        return { ...p, songs, countIn: p.countIn ?? true, hatsOrder: 2 };
      }
    }
  } catch {
    /* ignore */
  }
  const s = newSong('My song');
  return { songs: [s], current: s.id, countIn: true, hatsOrder: 2 };
}

const initial = load();
export const songs = signal<Song[]>(initial.songs);
export const currentId = signal<string>(initial.current);
export const countIn = signal<boolean>(initial.countIn);
export const song = computed<Song>(() => songs.value.find((s) => s.id === currentId.value) ?? songs.value[0]!);

/** Part shown in the editor (follows the playing part while playing). */
export const editPart = signal<PartId>('verse');
/** Recording mode: replace = clear the section and record one pass; add = overdub until REC is tapped again. */
export const recMode = signal<'replace' | 'add'>('replace');
/**
 * Recording state. 'wait' = armed, waiting for the next bar line (or for the section to start);
 * 'rec' = pad hits are written into `recPart`.
 */
export const recState = signal<'off' | 'wait' | 'rec' | 'free'>('off');
/** Free recording (started while stopped): hits so far. */
export const freeHits = signal<TakeHit[]>([]);
/** Result of the last free take, for the ½× / 2× fix-up (or an error message). */
export const takeResult = signal<{ bpm: number; part: PartId; hits: TakeHit[] } | { error: string } | null>(null);
export const recArmed = computed(() => recState.value !== 'off');
/** Section being recorded (fixed when REC is armed). */
export const recPart = signal<PartId>('verse');
/** Tick where the take starts (null until known: the section hasn't started playing yet). */
let recStart: number | null = null;
/** Replace mode: tick where the one-pass take ends. */
let recUntil: number | null = null;
/** Replace mode: the section is still playing, so clearing waits until just before the take starts. */
let recClearPending = false;
/** Transport has been seen running since REC was armed (start() is async, so the first frames may still be stopped). */
let recSawPlay = false;
/** Stage mode: big performance view. */
export const stage = signal(false);
/** Transport info sampled every animation frame (null when stopped). */
export const transport = signal<DrummerInfo | null>(null);
export const playing = computed(() => transport.value !== null);
/** Kits available (public/kits/index.json). */
export const kitNames = signal<{ id: string; name: string }[]>([{ id: 'virtuosity', name: 'Studio' }]);

let saveTimer: ReturnType<typeof setTimeout> | null = null;
effect(() => {
  const data: Persisted = { songs: songs.value, current: currentId.value, countIn: countIn.value, hatsOrder: 2 };
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full / private mode */
    }
  }, 300);
});

engine.bind(() => song.peek());
void (async () => {
  const idx = await DrumEngine.kitIndex();
  kitNames.value = idx.kits.map((k) => ({ id: k.id, name: k.name }));
})();

// ---- song edits -------------------------------------------------------------------------------

export function updateSong(fn: (s: Song) => Song): void {
  const cur = song.peek();
  const next = fn(cur);
  songs.value = songs.peek().map((s) => (s.id === cur.id ? next : s));
}

const clampBpm = (v: number) => Math.round(Math.max(PATTERN_LIMITS.minBpm, Math.min(PATTERN_LIMITS.maxBpm, v)));

export function setBpm(v: number): void {
  updateSong((s) => ({ ...s, bpm: clampBpm(v) }));
}

export function setMeter(meter: Meter): void {
  updateSong((s) => {
    const parts = { ...s.parts };
    for (const id of PART_IDS) {
      const p = parts[id];
      parts[id] = { ...p, pattern: p.pattern ? fitPattern(p.pattern, meter) : id === 'verse' ? defaultPattern(meter) : null };
    }
    // A brand-new default verse should become the meter's default beat, not a truncated one.
    return { ...s, meter, parts };
  });
}

export function setSwing(v: boolean): void {
  updateSong((s) => ({ ...s, swing: v }));
}

export function setGhosts(v: boolean): void {
  updateSong((s) => ({ ...s, ghosts: v }));
}

export function setKit(id: string): void {
  updateSong((s) => ({ ...s, kit: id }));
  void engine.useKit(id).catch(() => {});
}

export function setHats(part: PartId, choice: HatChoice | null): void {
  updateSong((s) => ({ ...s, parts: { ...s.parts, [part]: { ...s.parts[part], hats: choice } } }));
}

/** The part's own pattern, materializing an auto pattern into an editable copy. */
function ownPattern(s: Song, part: PartId): Pattern {
  const p = s.parts[part].pattern;
  if (p) return fitPattern(p, s.meter);
  const r = resolvePattern(s, part);
  return { bars: r.bars, kick: [...r.kick], snare: [...r.snare] };
}

function setPattern(part: PartId, fn: (p: Pattern, s: Song) => Pattern): void {
  updateSong((s) => ({ ...s, parts: { ...s.parts, [part]: { ...s.parts[part], pattern: fn(ownPattern(s, part), s) } } }));
}

export function toggleStep(part: PartId, inst: 'kick' | 'snare', index: number): void {
  setPattern(part, (p) => {
    const arr = [...p[inst]];
    arr[index] = arr[index] ? 0 : VELOCITY.normal;
    return { ...p, [inst]: arr };
  });
}

export function setStep(part: PartId, inst: 'kick' | 'snare', index: number, vel: number): void {
  setPattern(part, (p) => {
    const arr = [...p[inst]];
    arr[index] = vel;
    return { ...p, [inst]: arr };
  });
}

export function clearPattern(part: PartId): void {
  setPattern(part, (p, s) => emptyPattern(s.meter, p.bars));
}

/** Back to the auto-generated pattern and hats (chorus / bridge only). */
export function resetPartToAuto(part: PartId): void {
  if (part === 'verse') return;
  updateSong((s) => ({ ...s, parts: { ...s.parts, [part]: { pattern: null, hats: null } } }));
}

export function setBars(part: PartId, bars: 1 | 2): void {
  setPattern(part, (p, s) => {
    if (p.bars === bars) return p;
    const n = stepsPerBar(s.meter);
    if (bars === 2) return { bars, kick: [...p.kick, ...p.kick], snare: [...p.snare, ...p.snare] };
    return { bars, kick: p.kick.slice(0, n), snare: p.snare.slice(0, n) };
  });
}

// ---- songs ------------------------------------------------------------------------------------

export function selectSong(id: string): void {
  if (engine.playing) engine.stopNow();
  currentId.value = id;
  void engine.useKit(song.peek().kit).catch(() => {});
}

export function addSong(): void {
  const s = newSong(`Song ${songs.peek().length + 1}`);
  songs.value = [...songs.peek(), s];
  selectSong(s.id);
}

export function duplicateSong(): void {
  const cur = song.peek();
  const s: Song = { ...structuredClone(cur), id: uid(), name: `${cur.name} copy` };
  songs.value = [...songs.peek(), s];
  selectSong(s.id);
}

export function renameSong(name: string): void {
  updateSong((s) => ({ ...s, name: name.trim() || s.name }));
}

export function deleteSong(): void {
  const list = songs.peek();
  if (list.length <= 1) return;
  const cur = song.peek();
  songs.value = list.filter((s) => s.id !== cur.id);
  selectSong(songs.peek()[0]!.id);
}

// ---- transport actions (touch buttons, keyboard, later BT/MIDI all call these) ----------------

/** Where NEXT goes: the selected section if it differs from the playing one, else Verse ⇄ Chorus. */
export function nextTarget(t: DrummerInfo | null = transport.peek(), sel: PartId = editPart.peek()): PartId {
  const cur = t?.part ?? sel;
  if (sel !== cur) return sel;
  return cur === 'verse' ? 'chorus' : 'verse';
}

/** PLAY: stopped → count-in + start the selected section; playing → ending (fill + crash). */
export function playStop(): void {
  if (recState.peek() === 'free') return finishFree();
  if (!engine.playing) {
    void engine.start(editPart.peek(), countIn.peek());
    return;
  }
  const t = transport.peek();
  // After the ending hit (cymbal still ringing out): PLAY starts again.
  if (t?.state === 'ended') void engine.start(editPart.peek(), countIn.peek());
  else if (t?.pending?.to === 'end') engine.stopNow();
  else engine.act('end');
}

/** Stop immediately (double tap PLAY, Esc). */
export function stopNow(): void {
  if (recState.peek() === 'free') recState.value = 'off';
  engine.stopNow();
}

/** FILL: a fill, staying in the section. Stopped → same as PLAY. */
export function fill(): void {
  const t = transport.peek();
  if (!engine.playing || !t) return playStop();
  engine.act(t.part);
}

/** NEXT: fill, then switch to nextTarget(). Stopped → start the selected section. */
export function next(): void {
  if (!engine.playing) return playStop();
  engine.act(nextTarget());
}

/** Section selector: what you edit/record and, while playing, where NEXT goes. */
export function selectSection(p: PartId): void {
  editPart.value = p;
}

/**
 * REC toggle. Recording always starts on a bar line: while the section is playing, the next one
 * (REC shows as waiting until then); otherwise when the section starts. Replace mode clears the
 * section right as the take starts and records one pass (1–2 bars); add mode overdubs until REC is tapped again.
 */
export function toggleRec(): void {
  const st = recState.peek();
  if (st === 'free') return finishFree();
  if (st !== 'off') {
    recState.value = 'off';
    return;
  }
  const part = editPart.peek();
  if (!engine.playing) {
    // Stopped: free recording. No click; the player sets the tempo, the first hit is beat 1.
    recPart.value = part;
    freeHits.value = [];
    showTake(null);
    recState.value = 'free';
    void engine.ensureReady();
    return;
  }
  const replace = recMode.peek() === 'replace';
  const t = transport.peek();
  recPart.value = part;
  recUntil = null;
  recSawPlay = false;
  recState.value = 'wait';
  if (engine.playing && t && t.part === part && t.state === 'playing') {
    recStart = t.barStart + t.barLen;
    recClearPending = replace;
    return;
  }
  // Section isn't audible yet: safe to clear now; the take starts with its first bar.
  recStart = null;
  recClearPending = false;
  if (replace) clearPattern(part);
  if (!engine.playing) void engine.start(part, countIn.peek());
  else if (t?.part !== part) engine.act(part);
}

function beginTake(start: number, barLen: number): void {
  const part = recPart.peek();
  if (recClearPending) clearPattern(part);
  recClearPending = false;
  if (recMode.peek() === 'replace') recUntil = start + ownPattern(song.peek(), part).bars * barLen;
  recState.value = 'rec';
}

// ---- free recording --------------------------------------------------------------------------

let takeTimer: ReturnType<typeof setTimeout> | null = null;
function showTake(r: typeof takeResult.value): void {
  takeResult.value = r;
  if (takeTimer) clearTimeout(takeTimer);
  takeTimer = r ? setTimeout(() => (takeResult.value = null), 'error' in r ? 4000 : 15000) : null;
}

function applyTake(part: PartId, hits: TakeHit[], forceBpm?: number): boolean {
  const s = song.peek();
  const r = analyzeTake(hits, s.meter, forceBpm);
  if (!r) return false;
  updateSong((x) => ({ ...x, bpm: r.bpm, parts: { ...x.parts, [part]: { ...x.parts[part], pattern: r.pattern } } }));
  showTake({ bpm: r.bpm, part, hits });
  return true;
}

/** End the free take: detect tempo + pattern, write it to the section and play it back. */
export function finishFree(): void {
  recState.value = 'off';
  const hits = freeHits.peek();
  const part = recPart.peek();
  if (hits.length < MIN_TAKE_HITS || !applyTake(part, hits)) {
    showTake(hits.length ? { error: `Need at least ${MIN_TAKE_HITS} hits — try again` } : null);
    return;
  }
  editPart.value = part;
  void engine.start(part, false);
}

/** Fix a ½× / 2× tempo guess: re-quantize the same take at the new tempo. */
export function scaleTake(factor: 0.5 | 2): void {
  const r = takeResult.peek();
  if (!r || 'error' in r) return;
  const bpm = Math.round(r.bpm * factor);
  if (bpm < PATTERN_LIMITS.minBpm || bpm > PATTERN_LIMITS.maxBpm) return;
  applyTake(r.part, r.hits, bpm);
}

export function dismissTake(): void {
  showTake(null);
}

// Stopped, not recording: steady KICK taps (4+) set the tempo, like tap tempo on the big pad.
let padTaps: number[] = [];
export const padTempo = signal(0);
function padTempoTap(): void {
  const now = performance.now();
  const r = registerTap(padTaps, now);
  padTaps = r.taps;
  if (r.bpm === null || padTaps.length < 4) return;
  const gaps = padTaps.slice(1).map((x, i) => x - padTaps[i]!);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (gaps.some((g) => Math.abs(g - avg) > avg * 0.15)) return;
  setBpm(r.bpm);
  padTempo.value++;
}

/** Pad hit: always plays; while recording, hits that land inside the take are written in. */
export function padHit(inst: 'kick' | 'snare'): void {
  const t = transport.peek();
  if (recState.peek() === 'free') {
    engine.audition(inst);
    freeHits.value = [...freeHits.peek(), { t: performance.now() / 1000, inst }];
    return;
  }
  if (!engine.playing && recState.peek() === 'off') {
    engine.audition(inst);
    if (inst === 'kick') padTempoTap();
    else padTaps = [];
    return;
  }
  if (recState.peek() === 'off' || recStart === null || !engine.playing || !t || t.part !== recPart.peek() || t.state !== 'playing') {
    engine.audition(inst);
    return;
  }
  // A slightly early tap on the take's first downbeat counts.
  if (recState.peek() === 'wait' && t.tick >= recStart - t.barLen / 16) beginTake(recStart, t.barLen);
  if (recState.peek() !== 'rec') {
    engine.audition(inst);
    return;
  }
  const part = recPart.peek();
  const bars = ownPattern(song.peek(), part).bars;
  const hit = engine.recordHit(inst, bars);
  if (!hit || hit.part !== part || hit.tick < recStart || (recUntil !== null && hit.tick >= recUntil)) return;
  setStep(part, hit.sound, hit.index, hit.vel);
}

function trackRecording(t: DrummerInfo | null): void {
  const st = recState.peek();
  if (st === 'off' || st === 'free') return;
  if (!t) {
    if (recSawPlay) recState.value = 'off';
    return;
  }
  recSawPlay = true;
  if (t.state !== 'playing' || t.part !== recPart.peek()) return;
  if (recStart === null) recStart = t.barStart; // section just started: this bar is the first of the take
  if (st === 'wait') {
    // Start (and clear) a little before the bar line, before its downbeat is committed to audio.
    const lead = Math.min(t.barLen / 8, 240);
    if (engine.committedTick() >= recStart - lead || t.tick >= recStart) beginTake(recStart, t.barLen);
    return;
  }
  if (recUntil !== null && t.tick >= recUntil) recState.value = 'off';
}

// ---- transport polling ------------------------------------------------------------------------

let lastPart: PartId | null = null;
function frame(): void {
  const info = engine.info();
  const prev = transport.peek();
  if (info !== prev) transport.value = info;
  if (info && info.part !== lastPart && info.state !== 'countIn') {
    lastPart = info.part;
    editPart.value = info.part;
  }
  if (!info) lastPart = null;
  trackRecording(info);
  requestAnimationFrame(frame);
}
if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(frame);

// Keep the screen on while playing.
let wakeLock: { release(): Promise<void> } | null = null;
effect(() => {
  const on = playing.value;
  const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
  if (on && !wakeLock && nav.wakeLock) {
    nav.wakeLock.request('screen').then((l) => (wakeLock = l), () => {});
  } else if (!on && wakeLock) {
    void wakeLock.release().catch(() => {});
    wakeLock = null;
  }
});
