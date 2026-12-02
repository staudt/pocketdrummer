// Free recording: the player taps kick/snare with no click; find the tempo and the pattern.
// The first hit is beat 1. Tempo = the grid (16ths) that the hits fit best, weighted by
// musical plausibility (tempo near 100, snare backbeat, hits on 8ths) to resolve ½× / 2×.
import { emptyPattern, stepsPerBar, type Meter, type Pattern } from '../domain/model';
import { PATTERN_LIMITS, VELOCITY } from '../domain/types';

export interface TakeHit {
  /** Seconds (any clock; only differences matter). */
  t: number;
  inst: 'kick' | 'snare';
}

export interface TakeResult {
  bpm: number;
  pattern: Pattern;
}

/** Fewest hits worth analysing. */
export const MIN_TAKE_HITS = 4;

const MIN_BPM = 50;
const MAX_BPM = 200;
/** Timing slop treated as "on the grid" (seconds). */
const SIGMA = 0.03;

/** Grid positions (16th steps from the first hit) at `bpm`. */
function positions(hits: readonly TakeHit[], bpm: number, t0: number, step = 15 / bpm): number[] {
  return hits.map((h) => Math.round((h.t - t0) / step));
}

function score(hits: readonly TakeHit[], bpm: number, meter: Meter): number {
  const t0 = hits[0]!.t;
  const step = 15 / bpm;
  let fit = 0;
  let eighths = 0;
  let snares = 0;
  let backbeat = 0;
  const bar = stepsPerBar(meter);
  for (const h of hits) {
    const p = (h.t - t0) / step;
    const k = Math.round(p);
    const e = (p - k) * step;
    fit += Math.exp(-0.5 * (e / SIGMA) ** 2);
    if (k % 2 === 0) eighths++;
    if (h.inst === 'snare') {
      snares++;
      const inBar = k % bar;
      // 4/4: snare on 2 and 4; 3/4: snare on 2 or 3.
      if (meter === 4 ? inBar === 4 || inBar === 12 : inBar === 4 || inBar === 8) backbeat++;
    }
  }
  const n = hits.length;
  const prior = Math.exp(-0.5 * (Math.log2(bpm / 100) / 0.6) ** 2);
  const bb = snares ? 0.4 + backbeat / snares : 0.9;
  return (fit / n) ** 6 * prior * bb * (0.6 + (0.4 * eighths) / n);
}

/** Least-squares refine of the step length given each hit's grid position. */
function refine(hits: readonly TakeHit[], ks: readonly number[]): number | null {
  const n = hits.length;
  let sk = 0;
  let st = 0;
  let skk = 0;
  let skt = 0;
  for (let i = 0; i < n; i++) {
    const k = ks[i]!;
    const t = hits[i]!.t;
    sk += k;
    st += t;
    skk += k * k;
    skt += k * t;
  }
  const den = n * skk - sk * sk;
  if (den <= 0) return null;
  const step = (n * skt - sk * st) / den;
  return step > 0 ? 15 / step : null;
}

export function detectBpm(hits: readonly TakeHit[], meter: Meter): number | null {
  if (hits.length < MIN_TAKE_HITS) return null;
  let best = 0;
  let bestBpm = 0;
  for (let b = MIN_BPM; b <= MAX_BPM; b += 0.25) {
    const s = score(hits, b, meter);
    if (s > best) {
      best = s;
      bestBpm = b;
    }
  }
  if (!bestBpm) return null;
  const refined = refine(hits, positions(hits, bestBpm, hits[0]!.t));
  const bpm = refined && Math.abs(refined - bestBpm) / bestBpm < 0.05 ? refined : bestBpm;
  return Math.round(Math.max(PATTERN_LIMITS.minBpm, Math.min(PATTERN_LIMITS.maxBpm, bpm)));
}

/**
 * Quantize the take at `bpm` into a pattern of `bars` bars (the section's selected length).
 * - Played longer: keep the last `bars` bars (a lone hit on the final downbeat is the "landing", ignored).
 * - Played half the space or less: repeat it to fill.
 */
export function takePattern(hits: readonly TakeHit[], bpm: number, meter: Meter, bars: 1 | 2): Pattern {
  const bar = stepsPerBar(meter);
  const span = bar * bars;
  const p = emptyPattern(meter, bars);
  if (!hits.length) return p;
  let notes = positions(hits, bpm, hits[0]!.t).map((k, i) => ({ k, inst: hits[i]!.inst }));
  const lastBar = Math.floor(Math.max(...notes.map((n) => n.k)) / bar);
  if (lastBar > 0 && notes.every((n) => Math.floor(n.k / bar) < lastBar || n.k % bar === 0)) {
    notes = notes.filter((n) => Math.floor(n.k / bar) < lastBar);
  }
  const playedBars = Math.floor(Math.max(...notes.map((n) => n.k)) / bar) + 1;
  const from = Math.max(0, playedBars - bars) * bar;
  notes = notes.filter((n) => n.k >= from).map((n) => ({ ...n, k: n.k - from }));
  const last = Math.max(...notes.map((n) => n.k));
  const tile = last < span / 2 ? span / 2 : span;
  for (const n of notes) {
    for (let k = n.k % tile; k < span; k += tile) p[n.inst][k] = VELOCITY.normal;
  }
  return p;
}

export function analyzeTake(hits: readonly TakeHit[], meter: Meter, bars: 1 | 2): TakeResult | null {
  const bpm = detectBpm(hits, meter);
  if (bpm === null) return null;
  return { bpm, pattern: takePattern(hits, bpm, meter, bars) };
}
