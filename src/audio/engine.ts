// Audio facade: Drummer (EventSource) + look-ahead Scheduler + Sampler + kit loading.
import { stepsPerBar, STEPS_PER_BEAT, type PartId, type Song } from '../domain/model';
import { TPQ } from '../domain/time';
import { VELOCITY, type SoundId } from '../domain/types';
import { Drummer, type DrummerInfo } from '../engine/drummer';
import { quantizeStep } from '../engine/quantize';
import { Scheduler } from '../engine/scheduler';
import { createTicker, type Ticker } from '../engine/timer';
import type { EventSource, NoteSink } from '../engine/types';
import { ensureRunning, getAudioContext, onAudioStateChange } from './context';
import { loadKit, type LoadedKit } from './kitLoader';
import { Sampler } from './sampler';
import type { KitIndex } from './types';
import { DEFAULT_MIX, type Mix, type MixGroup } from '../domain/model';

/** Which mix fader each sound follows. */
const MIX_GROUP: Partial<Record<SoundId, MixGroup>> = {
  kick: 'kick',
  hatClosed: 'hats',
  hatPedal: 'hats',
  hatOpen: 'hats',
  ride: 'hats',
  rideBell: 'hats',
  crash: 'hats',
  crash2: 'hats',
  tambourine: 'hats',
  cowbell: 'hats',
};

/** Seconds after the final crash before the engine stops itself. */
const RING_OUT = 2.5;
const BASE = import.meta.env.BASE_URL;

const silent: EventSource = { collect() {}, timeSig: () => ({ num: 4, den: 4 }) };

export interface RecordedHit {
  part: PartId;
  /** index into the pattern arrays (bar * stepsPerBar + step) */
  index: number;
  /** quantized tick of the hit (grid position it was written to) */
  tick: number;
  sound: 'kick' | 'snare';
  vel: number;
}

export class DrumEngine {
  private sampler: Sampler | null = null;
  private readonly kits = new Map<string, Promise<LoadedKit>>();
  private kitId: string | null = null;
  private readonly scheduler: Scheduler;
  private readonly ticker: Ticker;
  private drummer: Drummer | null = null;
  private readonly listeners = new Set<() => void>();
  private getSong: () => Song = () => {
    throw new Error('no song');
  };

  constructor() {
    const sink: NoteSink = {
      play: (time, sound, vel, gain) => this.sampler?.play(time, sound, vel, gain * this.level(sound)),
      stopAll: () => this.sampler?.stopAll(),
    };
    this.scheduler = new Scheduler({ clock: { now: () => getAudioContext().currentTime }, sink, source: silent });
    this.ticker = createTicker(25, () => {
      this.scheduler.setBpm(this.getSong().bpm);
      this.scheduler.pump();
      this.checkEnd();
    });
    onAudioStateChange(() => {
      // Phones can suspend/interrupt audio (calls, other apps, power saving). The clock stops with it,
      // so a running transport would freeze mid-bar: stop cleanly instead.
      if (getAudioContext().state !== 'running' && this.scheduler.playing) this.stopNow();
      this.emit();
    });
  }

  private getMix: () => Mix = () => DEFAULT_MIX;

  /** Instrument levels (read live, applied as notes are scheduled). */
  bindMix(getMix: () => Mix): void {
    this.getMix = getMix;
  }

  private level(sound: string): number {
    return this.getMix()[MIX_GROUP[sound as SoundId] ?? 'snare'];
  }

  /** The song is read live (tempo, patterns, hats, kit changes apply on the fly). */
  bind(getSong: () => Song): void {
    this.getSong = getSong;
  }

  get playing(): boolean {
    return this.scheduler.playing;
  }

  static async kitIndex(): Promise<KitIndex> {
    try {
      const r = await fetch(`${BASE}kits/index.json`);
      if (r.ok) return (await r.json()) as KitIndex;
    } catch {
      /* fall through */
    }
    return { kits: [{ id: 'virtuosity', name: 'Studio', path: 'kits/virtuosity/kit.json' }] };
  }

  private load(id: string): Promise<LoadedKit> {
    let p = this.kits.get(id);
    if (!p) {
      p = loadKit(getAudioContext(), `${BASE}kits/${id}/kit.json`);
      p.catch(() => this.kits.delete(id));
      this.kits.set(id, p);
    }
    return p;
  }

  /** Call from a user gesture: unlocks audio and makes sure the song's kit is loaded. */
  async ensureReady(): Promise<void> {
    const running = ensureRunning();
    if (!this.sampler) this.sampler = new Sampler(getAudioContext());
    await running;
    this.sampler.resetMaster();
    await this.useKit(this.getSong().kit);
  }

  async useKit(id: string): Promise<void> {
    const kit = await this.load(id);
    this.kitId = id;
    this.sampler?.setKit(kit);
    this.emit();
  }

  /** Preload a kit without switching to it. */
  preload(id: string): void {
    void this.load(id).catch(() => {});
  }

  get currentKit(): string | null {
    return this.kitId;
  }

  async start(part: PartId, countIn = true): Promise<void> {
    await this.ensureReady();
    if (this.scheduler.playing) this.stopNow();
    this.drummer = new Drummer(() => this.getSong(), { startPart: part, countIn });
    this.scheduler.setSource(this.drummer);
    this.scheduler.setBpm(this.getSong().bpm);
    this.scheduler.start(0);
    this.ticker.start();
    this.emit();
  }

  /** Queue a part change / fill (same part) / ending. */
  act(to: PartId | 'end'): void {
    if (!this.drummer || !this.scheduler.playing) return;
    this.drummer.act(to, this.scheduler.scheduledUntil);
    this.emit();
  }

  cancelPending(): void {
    this.drummer?.cancel(this.scheduler.scheduledUntil);
    this.emit();
  }

  stopNow(): void {
    if (!this.scheduler.playing) return;
    this.ticker.stop();
    this.scheduler.stop();
    this.drummer = null;
    this.emit();
  }

  private latency(): number {
    const c = getAudioContext();
    return (c.outputLatency ?? 0) + (c.baseLatency ?? 0);
  }

  /** Audible transport tick (latency-compensated) or null when stopped. */
  currentTick(): number | null {
    return this.scheduler.currentTick(this.latency());
  }

  /** Tick up to which events are already committed to the audio clock. */
  committedTick(): number {
    return this.scheduler.scheduledUntil;
  }

  info(): DrummerInfo | null {
    const t = this.currentTick();
    if (t === null || !this.drummer) return null;
    return this.drummer.infoAt(t);
  }

  private checkEnd(): void {
    const d = this.drummer;
    if (!d || d.ended === null) return;
    if (getAudioContext().currentTime - this.latency() >= this.scheduler.timeAt(d.ended) + RING_OUT) this.stopNow();
  }

  audition(sound: SoundId, vel: number = VELOCITY.normal): void {
    const ready = this.ensureReady();
    // Only play right away when audio is running; otherwise wait for resume so the hit isn't lost.
    if (this.sampler && this.kitId && getAudioContext().state === 'running') this.sampler.audition(sound, vel, this.level(sound));
    else ready.then(() => this.sampler?.audition(sound, vel, this.level(sound))).catch(() => {});
  }

  /**
   * LEARN: a live pad hit. Plays it immediately and returns where it lands in the playing part's pattern
   * (quantized, swing-aware), or null when not playing a groove bar.
   */
  recordHit(sound: 'kick' | 'snare', bars: 1 | 2): RecordedHit | null {
    this.audition(sound);
    const d = this.drummer;
    if (!d || !this.scheduler.playing) return null;
    const c = getAudioContext();
    // The player reacts to what they hear: compare against the audible tick at the moment of the tap.
    const tick = this.scheduler.tickAt(c.currentTime - this.latency());
    const bar = d.bar(tick);
    if (!bar || bar.kind !== 'groove') return null;
    const song = this.getSong();
    const n = stepsPerBar(bar.meter);
    let step = quantizeStep(tick - bar.start, n, song.swing ? 2 / 3 : 0.5);
    const abs = bar.start + step * (TPQ / STEPS_PER_BEAT);
    let barIdx = bar.barInPart % bars;
    if (step >= n) {
      step = 0;
      barIdx = (barIdx + 1) % bars;
    }
    // Already heard live: if the grid position is still ahead of the scheduler, don't play it twice.
    if (abs >= this.scheduler.scheduledUntil) d.skipOnce(abs, sound);
    return { part: bar.part, index: barIdx * n + step, tick: abs, sound, vel: VELOCITY.normal };
  }

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    this.listeners.forEach((l) => l());
  }
}

export const engine = new DrumEngine();
if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__engine = engine;
