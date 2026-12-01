import type { HatPattern } from '../domain/model';

// Hat and ride grooves, ordered from sparsest (1) to busiest (12).
// Cell notation: one 4-char string per beat (16ths); see HAT_CHARS in domain/model.ts.
// `first` / `last` override the first / last beat of each bar.

export const HAT_PATTERNS: readonly HatPattern[] = [
  { name: 'Quarters', cell: 'X---' },
  { name: 'Offbeat open', cell: '--O-' },
  { name: 'Disco open', cell: 'x-o-' },
  { name: '8ths', cell: 'X-x-' },
  { name: '8ths accent', cell: 'X-X-' },
  { name: 'Pedal 8ths', cell: 'p-p-' },
  { name: 'Open on last', cell: 'X-x-', last: 'X-o-' },
  { name: 'Shuffle-ready', cell: 'X--x' },
  { name: 'Funk 16ths', cell: 'xxXx' },
  { name: '16ths', cell: 'Xxxx' },
  { name: '16ths, open', cell: 'Xxxo' },
  { name: 'Driving 16ths', cell: 'XxXx', last: 'XxXo' },
];

export const RIDE_PATTERNS: readonly HatPattern[] = [
  { name: 'Ride quarters', cell: 'R---' },
  { name: 'Bell quarters', cell: 'B---' },
  { name: 'Ride 8ths', cell: 'R-r-' },
  { name: 'Bell on 1', cell: 'R-r-', first: 'B-r-' },
  { name: 'Jazz ride', cell: 'R--r' },
  { name: 'Ride accent', cell: 'R-R-' },
  { name: 'Bell on last', cell: 'R-r-', last: 'B-r-' },
  { name: 'Funk ride', cell: 'R-rr' },
  { name: 'Ride + tamb', cell: 'R-t-' },
  { name: 'Cowbell 8ths', cell: 'R-w-' },
  { name: 'Ride 16ths', cell: 'Rrrr' },
  { name: 'Driving ride', cell: 'RrRr' },
];
