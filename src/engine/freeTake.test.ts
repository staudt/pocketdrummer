import { describe, expect, it } from 'vitest';
import { analyzeTake, type TakeHit } from './freeTake';

/** Build a take from 16th-step positions at `bpm`, with deterministic jitter (seconds). */
function take(bpm: number, steps: [number, 'kick' | 'snare'][], jitter = 0.015): TakeHit[] {
  const step = 15 / bpm;
  return steps.map(([k, inst], i) => ({ t: 3 + k * step + jitter * Math.sin(i * 2.7), inst }));
}

/** Basic rock beat (kick 1, 3, "and" of 3; snare 2, 4), repeated for `bars` bars. */
function rock(bars: number): [number, 'kick' | 'snare'][] {
  const out: [number, 'kick' | 'snare'][] = [];
  for (let b = 0; b < bars; b++) out.push([b * 16, 'kick'], [b * 16 + 4, 'snare'], [b * 16 + 8, 'kick'], [b * 16 + 10, 'kick'], [b * 16 + 12, 'snare']);
  return out;
}

const on = (arr: number[]) => arr.flatMap((v, i) => (v ? [i] : []));

describe('free take', () => {
  for (const bpm of [72, 92, 120, 145]) {
    it(`finds ${bpm} BPM and the rock pattern from 2 sloppy bars`, () => {
      const r = analyzeTake(take(bpm, rock(2)), 4)!;
      expect(Math.abs(r.bpm - bpm)).toBeLessThanOrEqual(1);
      expect(r.pattern.bars).toBe(1);
      expect(on(r.pattern.kick)).toEqual([0, 8, 10]);
      expect(on(r.pattern.snare)).toEqual([4, 12]);
    });
  }

  it('keeps two different bars as a 2-bar pattern', () => {
    const steps: [number, 'kick' | 'snare'][] = [
      [0, 'kick'], [4, 'snare'], [8, 'kick'], [12, 'snare'],
      [16, 'kick'], [20, 'snare'], [22, 'kick'], [24, 'kick'], [28, 'snare'],
    ];
    const r = analyzeTake(take(100, steps), 4)!;
    expect(r.bpm).toBe(100);
    expect(r.pattern.bars).toBe(2);
    expect(on(r.pattern.kick)).toEqual([0, 8, 16, 22, 24]);
  });

  it('forced tempo (½× / 2×) re-quantizes', () => {
    const hits = take(90, rock(2), 0);
    const half = analyzeTake(hits, 4, 45)!;
    expect(half.bpm).toBe(45);
    expect(on(half.pattern.snare)).toEqual([2, 6, 10, 14]);
  });

  it('needs a few hits', () => {
    expect(analyzeTake(take(100, [[0, 'kick'], [4, 'snare']]), 4)).toBeNull();
  });
});
