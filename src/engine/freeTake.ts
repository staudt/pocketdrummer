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

/** Quantize the take at `bpm` into a 1- or 2-bar pattern (later repeats are merged in). */
export function takePattern(hits: readonly TakeHit[], bpm: number, meter: Meter): Pattern {
  const bar = stepsPerBar(meter);
  if (!hits.length) return emptyPattern(meter, 1);
  // Fit the grid origin so the first hit is beat 1 but drift is spread over the take.
  const ks = positions(hits, bpm, hits[0]!.t);
  const last = Math.max(...ks);
  const played = Math.floor(last / bar) + 1;
  const key = (b: number, inst: 'kick' | 'snare') =>
    ks
      .map((k, i) => (Math.floor(k / bar) === b && hits[i]!.inst === inst ? k % bar : -1))
      .filter((x) => x >= 0)
      .sort((a, b2) => a - b2)
      .join(',');
  // Two bars only when the second bar really differs from the first.
  const twoBars = played >= 2 && (key(0, 'kick') !== key(1, 'kick') || key(0, 'snare') !== key(1, 'snare'));
  const bars: 1 | 2 = twoBars ? 2 : 1;
  const p = emptyPattern(meter, bars);
  const len = bar * bars;
  ks.forEach((k, i) => {
    const idx = k % len;
    p[hits[i]!.inst][idx] = VELOCITY.normal;
  });
  return p;
}

export function analyzeTake(hits: readonly TakeHit[], meter: Meter, forceBpm?: number): TakeResult | null {
  const bpm = forceBpm ?? detectBpm(hits, meter);
  if (bpm === null) return null;
  return { bpm, pattern: takePattern(hits, bpm, meter) };
}

