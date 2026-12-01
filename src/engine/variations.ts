// Default patterns and the auto-generated Chorus / Bridge derived from the Verse.
import { emptyPattern, stepsPerBar, type HatChoice, type Meter, type PartId, type Pattern, type Song } from '../domain/model';
import { VELOCITY } from '../domain/types';

const N = VELOCITY.normal;
const A = VELOCITY.accent;

/** A basic rock/pop beat for the meter. */
export function defaultPattern(meter: Meter): Pattern {
  const p = emptyPattern(meter);
  if (meter === 4) {
    p.kick[0] = A;
    p.kick[8] = N;
    p.kick[10] = N;
    p.snare[4] = N;
    p.snare[12] = N;
  } else {
    p.kick[0] = A;
    p.snare[4] = N;
    p.snare[8] = N;
  }
  return p;
}

export const DEFAULT_HATS: HatChoice = { bank: 'hats', index: 3 };

/** Resize a pattern to a meter, bar by bar (extra steps dropped, missing steps empty). */
export function fitPattern(p: Pattern, meter: Meter): Pattern {
  const n = stepsPerBar(meter);
  const oldN = p.kick.length / p.bars;
  if (oldN === n) return p;
  const out = emptyPattern(meter, p.bars);
  for (let b = 0; b < p.bars; b++) {
    for (let s = 0; s < Math.min(n, oldN); s++) {
      out.kick[b * n + s] = p.kick[b * oldN + s] ?? 0;
      out.snare[b * n + s] = p.snare[b * oldN + s] ?? 0;
    }
  }
  return out;
}

function verse(song: Song): Pattern {
  return fitPattern(song.parts.verse.pattern ?? defaultPattern(song.meter), song.meter);
}

/** Chorus: the verse with a pushed kick into the next bar and a kick under the last backbeat. */
function autoChorus(song: Song): Pattern {
  const v = verse(song);
  const p: Pattern = { bars: v.bars, kick: [...v.kick], snare: [...v.snare] };
  const n = stepsPerBar(song.meter);
  const lastBar = (v.bars - 1) * n;
  const push = lastBar + n - 2; // "&" of the last beat
  if (!p.snare[push]) p.kick[push] = Math.max(p.kick[push] ?? 0, N);
  return p;
}

/** Bridge: half-time — kick on 1, one snare in the middle (4/4: beat 3, 3/4: beat 3). */
function autoBridge(song: Song): Pattern {
  const p = emptyPattern(song.meter);
  p.kick[0] = A;
  if (song.meter === 4) {
    p.snare[8] = N;
    p.kick[14] = VELOCITY.ghost + 30;
  } else {
    p.snare[8] = N;
  }
  return p;
}

export function resolvePattern(song: Song, part: PartId): Pattern {
  const own = song.parts[part].pattern;
  if (own) return fitPattern(own, song.meter);
  if (part === 'verse') return verse(song);
  if (part === 'chorus') return autoChorus(song);
  return autoBridge(song);
}

export function resolveHats(song: Song, part: PartId): HatChoice {
  const own = song.parts[part].hats;
  if (own) return own;
  const v = song.parts.verse.hats ?? DEFAULT_HATS;
  if (part === 'verse') return v;
  // Chorus opens up to the ride; Bridge drops back to quarter-note hats.
  if (part === 'chorus') return v.bank === 'hats' ? { bank: 'ride', index: 2 } : { bank: 'ride', index: Math.min(11, v.index + 3) };
  return { bank: 'hats', index: 0 };
}

export function isAuto(song: Song, part: PartId): boolean {
  return part !== 'verse' && song.parts[part].pattern === null;
}
