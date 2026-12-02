// Pocket Drummer song model (what the user edits and what is persisted).
import type { SoundId } from './types';

/** Every beat is divided into 4 steps (16th notes). One step = TPQ / 4 = 120 ticks. */
export const STEPS_PER_BEAT = 4;

export type Meter = 4 | 3;

export type PartId = 'verse' | 'chorus' | 'bridge';
export const PART_IDS: readonly PartId[] = ['verse', 'chorus', 'bridge'];
export const PART_LABEL: Record<PartId, string> = { verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge' };

/** Kick/snare pattern. Arrays hold velocities 0..127 (0 = no hit), length = bars * meter * STEPS_PER_BEAT. */
export interface Pattern {
  bars: 1 | 2;
  kick: number[];
  snare: number[];
}

export type HatBank = 'none' | 'hats' | 'ride';

export interface HatChoice {
  bank: HatBank;
  /** 0..11 (ignored for 'none') */
  index: number;
}

export interface Part {
  /** null = auto-generated from the verse */
  pattern: Pattern | null;
  /** null = auto-derived from the verse */
  hats: HatChoice | null;
}

export interface Song {
  id: string;
  name: string;
  bpm: number;
  meter: Meter;
  swing: boolean;
  /** Adds soft ghost snares around the backbeat. */
  ghosts: boolean;
  kit: string;
  parts: Record<PartId, Part>;
}

/**
 * Hat/ride pattern described with a per-beat cell string of length STEPS_PER_BEAT (4 chars).
 * Characters:
 *   '-' rest
 *   'x' closed hat (soft)   'X' closed hat (accent)
 *   'p' pedal hat
 *   'o' open hat (soft)     'O' open hat (accent)
 *   'r' ride (soft)         'R' ride (accent)
 *   'b' ride bell (soft)    'B' ride bell (accent)
 *   't' tambourine          'w' cowbell
 * `cell` repeats on every beat. Optional `first` / `last` override the first / last beat of each bar.
 */
export interface HatPattern {
  name: string;
  cell: string;
  first?: string;
  last?: string;
}

export const HAT_CHARS: Record<string, { sound: SoundId; accent: boolean }> = {
  x: { sound: 'hatClosed', accent: false },
  X: { sound: 'hatClosed', accent: true },
  p: { sound: 'hatPedal', accent: false },
  o: { sound: 'hatOpen', accent: false },
  O: { sound: 'hatOpen', accent: true },
  r: { sound: 'ride', accent: false },
  R: { sound: 'ride', accent: true },
  b: { sound: 'rideBell', accent: false },
  B: { sound: 'rideBell', accent: true },
  t: { sound: 'tambourine', accent: false },
  w: { sound: 'cowbell', accent: false },
};

export function stepsPerBar(meter: Meter): number {
  return meter * STEPS_PER_BEAT;
}

export function emptyPattern(meter: Meter, bars: 1 | 2 = 1): Pattern {
  const n = stepsPerBar(meter) * bars;
  return { bars, kick: new Array<number>(n).fill(0), snare: new Array<number>(n).fill(0) };
}

/** Level per instrument group, 0..1 (app-wide, persisted). */
export interface Mix {
  kick: number;
  snare: number;
  hats: number;
}
export const DEFAULT_MIX: Mix = { kick: 1, snare: 1, hats: 0.75 };
export type MixGroup = keyof Mix;
