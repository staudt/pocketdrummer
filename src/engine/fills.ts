// Fill generation: deterministic per seed so live re-evaluation never changes a fill mid-flight.
import { STEPS_PER_BEAT } from '../domain/model';
import type { SoundId } from '../domain/types';

export interface FillHit {
  /** Step relative to the fill start. */
  step: number;
  sound: SoundId;
  vel: number;
}

type Template = (len: number) => FillHit[];

const rise = (i: number, len: number, lo = 60, hi = 122) => Math.round(lo + ((hi - lo) * i) / Math.max(1, len - 1));

const TEMPLATES: Template[] = [
  // snare 16th roll, crescendo
  (len) => Array.from({ length: len }, (_, i) => ({ step: i, sound: 'snare' as SoundId, vel: rise(i, len) })),
  // snare then descending toms, 16ths
  (len) => {
    const seq: SoundId[] = ['snare', 'tomHigh', 'tomMid', 'tomFloor'];
    return Array.from({ length: len }, (_, i) => ({ step: i, sound: seq[Math.min(3, Math.floor((i * 4) / len))]!, vel: rise(i, len, 85, 120) }));
  },
  // 8ths: snare/snare/tom/floor
  (len) => {
    const seq: SoundId[] = ['snare', 'snare', 'tomHigh', 'tomFloor'];
    const out: FillHit[] = [];
    for (let i = 0; i < len; i += 2) out.push({ step: i, sound: seq[Math.min(3, Math.floor((i * 4) / len))]!, vel: rise(i, len, 90, 120) });
    return out;
  },
  // "e-&-a" pattern: snare on 1, toms on the rest of each beat
  (len) => {
    const out: FillHit[] = [];
    for (let i = 0; i < len; i++) {
      const pos = i % STEPS_PER_BEAT;
      if (pos === 1) continue;
      const late = i >= len / 2;
      out.push({ step: i, sound: pos === 0 ? 'snare' : late ? 'tomFloor' : 'tomHigh', vel: pos === 0 ? 115 : 95 });
    }
    return out;
  },
  // flams of snare + crash-less kick unison on 8ths
  (len) => {
    const out: FillHit[] = [];
    for (let i = 0; i < len; i += 2) {
      out.push({ step: i, sound: 'snare', vel: rise(i, len, 95, 124) });
      out.push({ step: i, sound: i % 4 === 0 ? 'kick' : 'tomFloor', vel: 100 });
    }
    return out;
  },
];

/** Small deterministic hash → template index. */
export function pickTemplate(seed: number): number {
  let h = seed | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return Math.abs(h) % TEMPLATES.length;
}

/** A fill of `beats` beats (1..2); kick on each beat start except where the template already has one. */
export function buildFill(beats: number, seed: number): FillHit[] {
  const len = beats * STEPS_PER_BEAT;
  const hits = TEMPLATES[pickTemplate(seed)]!(len);
  for (let b = 0; b < beats; b++) {
    const s = b * STEPS_PER_BEAT;
    if (!hits.some((h) => h.step === s && h.sound === 'kick')) hits.push({ step: s, sound: 'kick', vel: 96 });
  }
  return hits;
}

export const FILL_TEMPLATE_COUNT = TEMPLATES.length;
