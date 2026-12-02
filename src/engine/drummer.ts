// The live drummer: an EventSource that plans bars lazily (count-in → parts ⇄ fills → ending)
// and reads the song live, so edits are heard as soon as their ticks enter the look-ahead window.
import { STEPS_PER_BEAT, type PartId, type Song } from '../domain/model';
import { swingOffset, TPQ } from '../domain/time';
import type { TimeSignature } from '../domain/types';
import { buildBar, type BarPlan } from './arranger';
import type { EventSource, NoteOut } from './types';

const BEAT = TPQ;
const STEP = TPQ / STEPS_PER_BEAT;
/** Longest fill, in beats. */
const MAX_FILL_BEATS = 2;
const SWING = 2 / 3;

export type DrummerState = 'countIn' | 'playing' | 'ending' | 'ended';

/** What is queued to happen at the bar starting at `at`. */
export interface Pending {
  to: PartId | 'end';
  /** Absolute tick where the change lands (a bar start). */
  at: number;
  /** Absolute tick where the fill starts (may equal `at` when there is no fill). */
  fillAt: number;
}

export interface DrummerInfo {
  state: DrummerState;
  part: PartId;
  /** 0-based beat inside the bar */
  beat: number;
  beatsInBar: number;
  /** 0..1 progress through the bar */
  barPos: number;
  /** 0..1 progress through the current beat */
  beatPos: number;
  barInPart: number;
  inFill: boolean;
  pending: Pending | null;
  /** Whole beats until the pending change lands (1 = it lands on the next downbeat). */
  beatsToChange: number | null;
  /** Absolute tick of this info, of the bar start, and the bar length in ticks. */
  tick: number;
  barStart: number;
  barLen: number;
}

export interface DrummerOptions {
  startPart: PartId;
  countIn: boolean;
}

export class Drummer implements EventSource {
  private bars: BarPlan[] = [];
  private pending: Pending | null = null;
  /** Tick of the ending bar's downbeat once the drummer has decided to end. */
  ended: number | null = null;
  /** `${tick}:${sound}` notes to drop once (a recorded hit that was already auditioned live). */
  private readonly skip = new Set<string>();

  constructor(
    private readonly song: () => Song,
    opts: DrummerOptions,
  ) {
    const meter = song().meter;
    if (opts.countIn) {
      this.bars.push({ start: 0, meter, kind: 'countIn', part: opts.startPart, barInPart: 0, fillFrom: null, crash: false });
    } else {
      this.bars.push({ start: 0, meter, kind: 'groove', part: opts.startPart, barInPart: 0, fillFrom: null, crash: false });
    }
  }

  timeSig(): TimeSignature {
    return { num: this.song().meter, den: 4 };
  }

  private barLen(b: BarPlan): number {
    return b.meter * BEAT;
  }

  private last(): BarPlan {
    return this.bars[this.bars.length - 1]!;
  }

  /** Create the bar that follows `prev`, applying a pending change that lands there. */
  private nextBar(prev: BarPlan): BarPlan | null {
    if (prev.kind === 'ending') return null;
    const start = prev.start + this.barLen(prev);
    const meter = this.song().meter;
    const p = this.pending;
    if (p && p.at <= start) {
      this.pending = null;
      if (p.to === 'end') {
        this.ended = start;
        return { start, meter, kind: 'ending', part: prev.part, barInPart: 0, fillFrom: null, crash: true };
      }
      return { start, meter, kind: 'groove', part: p.to, barInPart: 0, fillFrom: null, crash: true };
    }
    if (prev.kind === 'countIn') return { start, meter, kind: 'groove', part: prev.part, barInPart: 0, fillFrom: null, crash: false };
    const bar: BarPlan = { start, meter, kind: 'groove', part: prev.part, barInPart: prev.barInPart + 1, fillFrom: null, crash: false };
    // A pending change landing after this bar may need its fill in this bar.
    if (p && p.fillAt < start + this.barLen(bar) && p.at === start + this.barLen(bar)) bar.fillFrom = Math.max(0, Math.round((p.fillAt - start) / BEAT));
    return bar;
  }

  private barAt(tick: number): BarPlan | null {
    for (let i = this.bars.length - 1; i >= 0; i--) {
      const b = this.bars[i]!;
      if (b.start <= tick) return tick < b.start + this.barLen(b) ? b : null;
    }
    return null;
  }

  /** Ensure bars are planned through `tick`. */
  private planThrough(tick: number): void {
    let b = this.last();
    while (b.start + this.barLen(b) <= tick) {
      const n = this.nextBar(b);
      if (!n) return;
      this.bars.push(n);
      b = n;
    }
    if (this.bars.length > 16) this.bars.splice(0, this.bars.length - 16);
  }

  collect(fromTick: number, toTick: number, out: NoteOut[]): void {
    this.planThrough(toTick);
    const song = this.song();
    const swing = song.swing ? SWING : 0.5;
    for (const bar of this.bars) {
      const end = bar.start + this.barLen(bar);
      if (end <= fromTick || bar.start >= toTick) continue;
      for (const h of buildBar(bar, song)) {
        const tick = bar.start + h.step * STEP;
        if (tick < fromTick || tick >= toTick) continue;
        if (this.skip.size && this.skip.delete(`${tick}:${h.sound}`)) continue;
        out.push({ tick, offsetTicks: swingOffset(tick, BEAT, swing), sound: h.sound, vel: h.vel, gain: 1 });
      }
    }
  }

  /**
   * Queue a part change (or 'end'). `committed` is the first tick not yet handed to the audio sink.
   * The fill covers the remaining whole beats of the current bar (max 2). When no whole beat is left
   * the change moves to the bar after, with its fill at the end of the next bar.
   */
  act(to: PartId | 'end', committed: number): void {
    if (this.ended !== null) return;
    this.planThrough(committed);
    let bar = this.barAt(committed) ?? this.last();
    if (bar.kind === 'countIn') {
      // During the count-in: just change the part the groove starts with (no fill).
      if (to === 'end') {
        this.pending = { to, at: bar.start + this.barLen(bar), fillAt: bar.start + this.barLen(bar) };
      } else {
        bar.part = to;
        this.pending = null;
      }
      return;
    }
    const firstFree = Math.ceil((committed - bar.start) / BEAT);
    let barEnd = bar.start + this.barLen(bar);
    if (firstFree >= bar.meter) {
      // Too late in this bar: land one bar later, fill at the end of the next bar.
      this.planThrough(barEnd);
      const next = this.barAt(barEnd);
      if (!next || next.kind === 'ending') return;
      bar = next;
      barEnd = bar.start + this.barLen(bar);
    }
    const fillFrom = Math.max(bar.kind === 'groove' && bar.start >= committed ? 0 : firstFree, bar.meter - MAX_FILL_BEATS);
    const fillBeat = Math.max(fillFrom, Math.ceil((committed - bar.start) / BEAT));
    bar.fillFrom = fillBeat < bar.meter ? fillBeat : null;
    this.pending = { to, at: barEnd, fillAt: bar.start + fillBeat * BEAT };
    // Bars already planned past the landing point are re-planned.
    const idx = this.bars.indexOf(bar);
    this.bars.length = idx + 1;
  }

  /** Cancel a queued change (and its fill, if not yet audible). */
  cancel(committed: number): void {
    if (!this.pending) return;
    const bar = this.barAt(this.pending.fillAt);
    if (bar && bar.fillFrom !== null && bar.start + bar.fillFrom * BEAT >= committed) bar.fillFrom = null;
    this.pending = null;
  }

  /** Suppress one upcoming note (used when a live pad hit is recorded ahead of the grid). */
  skipOnce(tick: number, sound: string): void {
    this.skip.add(`${tick}:${sound}`);
    if (this.skip.size > 64) this.skip.clear();
  }

  /** The planned bar containing `tick`, if any. */
  bar(tick: number): Readonly<BarPlan> | null {
    return this.barAt(tick);
  }

  getPending(): Pending | null {
    return this.pending;
  }

  infoAt(tick: number): DrummerInfo {
    // Past the last planned bar (ending ring-out): stay on the last bar, never fall back to the count-in.
    const bar = this.barAt(Math.max(0, tick)) ?? (tick < 0 ? this.bars[0]! : this.last());
    const len = this.barLen(bar);
    const inBar = Math.max(0, Math.min(len - 1e-6, tick - bar.start));
    const beat = Math.floor(inBar / BEAT);
    const state: DrummerState =
      bar.kind === 'countIn' ? 'countIn' : bar.kind === 'ending' ? (tick >= bar.start + BEAT ? 'ended' : 'ending') : this.ended !== null ? 'ending' : 'playing';
    const p = this.pending;
    return {
      state,
      part: bar.part,
      beat,
      beatsInBar: bar.meter,
      barPos: inBar / len,
      beatPos: (inBar % BEAT) / BEAT,
      barInPart: bar.barInPart,
      inFill: bar.fillFrom !== null && beat >= bar.fillFrom,
      pending: p,
      beatsToChange: p ? Math.max(0, Math.ceil((p.at - tick) / BEAT)) : null,
      tick,
      barStart: bar.start,
      barLen: len,
    };
  }
}
