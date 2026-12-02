// Builds the hits of one bar from a bar plan and the (live) song.
import { HAT_CHARS, STEPS_PER_BEAT, stepsPerBar, type HatChoice, type HatPattern, type Meter, type PartId, type Song } from '../domain/model';
import { VELOCITY, type SoundId } from '../domain/types';
import { HAT_PATTERNS, NO_HATS, RIDE_PATTERNS } from '../data/hats';
import { buildFill } from './fills';
import { resolveHats, resolvePattern } from './variations';

export type BarKind = 'countIn' | 'groove' | 'ending';

export interface BarPlan {
  /** Absolute tick of the bar start. */
  start: number;
  meter: Meter;
  kind: BarKind;
  part: PartId;
  /** Bar index since this part started (drives 2-bar patterns). */
  barInPart: number;
  /** Beat index where a fill takes over the rest of the bar, or null. */
  fillFrom: number | null;
  /** Crash + kick on the downbeat (entering a part after a fill). */
  crash: boolean;
}

export interface BarHit {
  /** Step within the bar (16ths). */
  step: number;
  sound: SoundId;
  vel: number;
}

export function hatPattern(choice: HatChoice): HatPattern {
  if (choice.bank === 'none') return NO_HATS;
  const list = choice.bank === 'ride' ? RIDE_PATTERNS : HAT_PATTERNS;
  return list[Math.max(0, Math.min(list.length - 1, choice.index))]!;
}

/** Expand a hat pattern over a bar of `meter` beats. */
export function hatHits(p: HatPattern, meter: Meter): BarHit[] {
  const out: BarHit[] = [];
  for (let beat = 0; beat < meter; beat++) {
    const cell = beat === 0 && p.first ? p.first : beat === meter - 1 && p.last ? p.last : p.cell;
    for (let i = 0; i < STEPS_PER_BEAT; i++) {
      const c = HAT_CHARS[cell[i] ?? '-'];
      if (!c) continue;
      out.push({ step: beat * STEPS_PER_BEAT + i, sound: c.sound, vel: c.accent ? 112 : 78 });
    }
  }
  return out;
}

const GHOST = VELOCITY.ghost;

export function buildBar(plan: BarPlan, song: Song): BarHit[] {
  const meter = plan.meter;
  const n = stepsPerBar(meter);
  if (plan.kind === 'countIn') {
    return Array.from({ length: meter }, (_, b) => ({ step: b * STEPS_PER_BEAT, sound: 'sidestick' as SoundId, vel: b === 0 ? 120 : 90 }));
  }
  if (plan.kind === 'ending') {
    return [
      { step: 0, sound: 'kick', vel: 120 },
      { step: 0, sound: 'crash', vel: 124 },
    ];
  }

  const pat = resolvePattern(song, plan.part);
  const barIdx = plan.barInPart % pat.bars;
  const off = barIdx * n;
  let hits: BarHit[] = [];
  for (let s = 0; s < n; s++) {
    const k = pat.kick[off + s] ?? 0;
    const sn = pat.snare[off + s] ?? 0;
    if (k > 0) hits.push({ step: s, sound: 'kick', vel: k });
    if (sn > 0) hits.push({ step: s, sound: 'snare', vel: sn });
  }
  if (song.ghosts) {
    const occupied = (s: number) => hits.some((h) => h.step === s && (h.sound === 'snare' || h.sound === 'kick'));
    const ghosts: BarHit[] = [];
    for (const h of hits) {
      if (h.sound !== 'snare' || h.vel <= GHOST + 10) continue;
      for (const g of [h.step - 1, h.step + 3]) {
        if (g >= 0 && g < n && !occupied(g) && !ghosts.some((x) => x.step === g)) ghosts.push({ step: g, sound: 'snare', vel: GHOST });
      }
    }
    hits.push(...ghosts);
  }
  hits.push(...hatHits(hatPattern(resolveHats(song, plan.part)), meter));

  if (plan.crash) {
    hits = hits.filter((h) => !(h.step === 0 && (h.sound.startsWith('hat') || h.sound === 'ride' || h.sound === 'rideBell')));
    hits.push({ step: 0, sound: 'crash', vel: 118 });
    if (!hits.some((h) => h.step === 0 && h.sound === 'kick')) hits.push({ step: 0, sound: 'kick', vel: 118 });
  }

  if (plan.fillFrom !== null && plan.fillFrom < meter) {
    const from = plan.fillFrom * STEPS_PER_BEAT;
    hits = hits.filter((h) => h.step < from);
    for (const f of buildFill(meter - plan.fillFrom, plan.start)) hits.push({ step: from + f.step, sound: f.sound, vel: f.vel });
  }
  return hits;
}
