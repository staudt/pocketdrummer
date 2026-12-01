/** Instrument slots shared by kits, the sampler and the arranger (same ids as the kit sprites). */
export const SOUND_IDS = [
  'kick',
  'snare',
  'sidestick',
  'clap',
  'hatClosed',
  'hatPedal',
  'hatOpen',
  'ride',
  'rideBell',
  'crash',
  'crash2',
  'tomHigh',
  'tomMid',
  'tomFloor',
  'tambourine',
  'cowbell',
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

export type BeatUnit = 2 | 4 | 8 | 16;

export interface TimeSignature {
  num: number;
  den: BeatUnit;
}

/** MIDI-style velocity, 1..127. */
export const VELOCITY = {
  ghost: 40,
  normal: 96,
  accent: 127,
} as const;

export const PATTERN_LIMITS = {
  minBpm: 30,
  maxBpm: 300,
} as const;
