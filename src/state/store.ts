// App state: songs (persisted), UI state, transport info, and the footswitch actions.
import { computed, effect, signal } from '@preact/signals';
import { DrumEngine, engine } from '../audio/engine';
import { emptyPattern, PART_IDS, stepsPerBar, type HatChoice, type Meter, type PartId, type Pattern, type Song } from '../domain/model';
import { PATTERN_LIMITS, VELOCITY } from '../domain/types';
import type { DrummerInfo } from '../engine/drummer';
import { DEFAULT_HATS, defaultPattern, fitPattern, resolvePattern } from '../engine/variations';

const KEY = 'pocketdrummer.v1';

interface Persisted {
  songs: Song[];
  current: string;
  countIn: boolean;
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
      if (Array.isArray(p.songs) && p.songs.length) return { ...p, countIn: p.countIn ?? true };
    }
  } catch {
    /* ignore */
  }
  const s = newSong('My song');
  return { songs: [s], current: s.id, countIn: true };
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
/** REC armed: pad hits are written into `recPart` while it plays. */
export const recArmed = signal(false);
/** Section being recorded (fixed when REC is armed). */
export const recPart = signal<PartId>('verse');
/** Replace mode: tick where the one-pass take ends (null until the section starts playing). */
let recUntil: number | null = null;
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
  const data: Persisted = { songs: songs.value, current: currentId.value, countIn: countIn.value };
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
  if (!engine.playing) {
    void engine.start(editPart.peek(), countIn.peek());
    return;
  }
  const t = transport.peek();
  if (t?.pending?.to === 'end') engine.stopNow();
  else engine.act('end');
}

/** Stop immediately (double tap PLAY, Esc). */
export function stopNow(): void {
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

/** REC toggle. Replace mode clears the section now and records one pass (1–2 bars) when it plays. */
export function toggleRec(): void {
  if (recArmed.peek()) {
    recArmed.value = false;
    return;
  }
  const part = editPart.peek();
  recPart.value = part;
  recUntil = null;
  recSawPlay = false;
  recArmed.value = true;
  if (recMode.peek() === 'replace') clearPattern(part);
  if (!engine.playing) void engine.start(part, countIn.peek());
  else if (transport.peek()?.part !== part) engine.act(part);
}

/** Pad hit: always plays; while REC is armed and the recorded section is playing, writes it in. */
export function padHit(inst: 'kick' | 'snare'): void {
  const t = transport.peek();
  if (!recArmed.peek() || !engine.playing || !t || t.part !== recPart.peek() || t.state !== 'playing') {
    engine.audition(inst);
    return;
  }
  const part = recPart.peek();
  const bars = ownPattern(song.peek(), part).bars;
  const hit = engine.recordHit(inst, bars);
  if (hit && hit.part === part) setStep(part, hit.sound, hit.index, hit.vel);
}

function trackRecording(t: DrummerInfo | null): void {
  if (!recArmed.peek()) return;
  if (!t) {
    if (recSawPlay) recArmed.value = false;
    return;
  }
  recSawPlay = true;
  if (recMode.peek() !== 'replace' || t.state !== 'playing' || t.part !== recPart.peek()) return;
  if (recUntil === null) {
    const bars = ownPattern(song.peek(), recPart.peek()).bars;
    // Started on (or just after) a downbeat: that bar counts; mid-bar: the take starts at the next bar.
    recUntil = t.barStart + (t.barPos < 0.12 ? bars : bars + 1) * t.barLen;
  } else if (t.tick >= recUntil) {
    recArmed.value = false;
  }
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
