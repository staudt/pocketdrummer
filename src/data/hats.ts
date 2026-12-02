import type { HatPattern } from '../domain/model';

// Hat and ride grooves, most common first (the everyday closed-hat / ride 8ths lead each list).
// Cell notation: one 4-char string per beat (16ths); see HAT_CHARS in domain/model.ts.
// `first` / `last` override the first / last beat of each bar.

export const HAT_PATTERNS: readonly HatPattern[] = [
  { name: '8ths', cell: 'X-x-' },
  { name: '8ths accent', cell: 'X-X-' },
  { name: 'Quarters', cell: 'X---' },
  { name: '16ths', cell: 'Xxxx' },
  { name: 'Funk 16ths', cell: 'xxXx' },
  { name: 'Driving 16ths', cell: 'XxXx', last: 'XxXo' },
  { name: 'Shuffle-ready', cell: 'X--x' },
  { name: 'Open on last', cell: 'X-x-', last: 'X-o-' },
  { name: '16ths, open', cell: 'Xxxo' },
  { name: 'Disco open', cell: 'x-o-' },
  { name: 'Offbeat open', cell: '--O-' },
  { name: 'Pedal 8ths', cell: 'p-p-' },
];

export const RIDE_PATTERNS: readonly HatPattern[] = [
  { name: 'Ride 8ths', cell: 'R-r-' },
  { name: 'Ride accent', cell: 'R-R-' },
  { name: 'Ride quarters', cell: 'R---' },
  { name: 'Bell on 1', cell: 'R-r-', first: 'B-r-' },
  { name: 'Bell on last', cell: 'R-r-', last: 'B-r-' },
  { name: 'Jazz ride', cell: 'R--r' },
  { name: 'Funk ride', cell: 'R-rr' },
  { name: 'Ride 16ths', cell: 'Rrrr' },
  { name: 'Driving ride', cell: 'RrRr' },
  { name: 'Bell quarters', cell: 'B---' },
  { name: 'Ride + tamb', cell: 'R-t-' },
  { name: 'Cowbell 8ths', cell: 'R-w-' },
];

export const NO_HATS: HatPattern = { name: 'None', cell: '----' };

/** Pattern names in the original (v1) order, to migrate saved songs. */
export const V1_HAT_NAMES = ['Quarters', 'Offbeat open', 'Disco open', '8ths', '8ths accent', 'Pedal 8ths', 'Open on last', 'Shuffle-ready', 'Funk 16ths', '16ths', '16ths, open', 'Driving 16ths'];
export const V1_RIDE_NAMES = ['Ride quarters', 'Bell quarters', 'Ride 8ths', 'Bell on 1', 'Jazz ride', 'Ride accent', 'Bell on last', 'Funk ride', 'Ride + tamb', 'Cowbell 8ths', 'Ride 16ths', 'Driving ride'];
