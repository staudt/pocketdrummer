import { STEPS_PER_BEAT } from '../domain/model';
import { swingOffset, TPQ } from '../domain/time';

const STEP = TPQ / STEPS_PER_BEAT;

/**
 * Nearest grid step for a hit `tickInBar` ticks after a bar start, with the grid warped by swing
 * (so a late "&" in a shuffle snaps to the "&", not to the "a"). May return `stepsInBar` (= next downbeat).
 */
export function quantizeStep(tickInBar: number, stepsInBar: number, swing: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let s = 0; s <= stepsInBar; s++) {
    const t = s * STEP + swingOffset(s * STEP, TPQ, swing);
    const d = Math.abs(t - tickInBar);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}
