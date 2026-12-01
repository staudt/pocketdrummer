import { describe, expect, it } from 'vitest';
import { quantizeStep } from './quantize';

describe('quantizeStep', () => {
  it('snaps to the nearest 16th', () => {
    expect(quantizeStep(0, 16, 0.5)).toBe(0);
    expect(quantizeStep(50, 16, 0.5)).toBe(0);
    expect(quantizeStep(70, 16, 0.5)).toBe(1);
    expect(quantizeStep(480 * 2 + 10, 16, 0.5)).toBe(8);
  });
  it('a late hit near the bar end snaps to the next downbeat', () => {
    expect(quantizeStep(1920 - 20, 16, 0.5)).toBe(16);
  });
  it('uses the swung grid', () => {
    // swung "&" sits at 320 ticks; straight "a" at 360 → a hit at 330 is the "&" (step 2)
    expect(quantizeStep(330, 16, 2 / 3)).toBe(2);
    expect(quantizeStep(330, 16, 0.5)).toBe(3);
  });
});
