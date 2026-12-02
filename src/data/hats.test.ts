import { describe, it, expect } from 'vitest';
import { HAT_PATTERNS, RIDE_PATTERNS } from './hats';
import { HAT_CHARS, type HatPattern } from '../domain/model';

const ALLOWED = new Set(['-', ...Object.keys(HAT_CHARS)]);

function cellStrings(p: HatPattern): string[] {
  return [p.cell, p.first, p.last].filter((s): s is string => s !== undefined);
}

function checkList(list: readonly HatPattern[]) {
  expect(list).toHaveLength(12);

  const names = list.map((p) => p.name);
  expect(new Set(names).size).toBe(names.length);

  for (const p of list) {
    expect(p.name.length).toBeLessThanOrEqual(14);
    for (const s of cellStrings(p)) {
      expect(s).toHaveLength(4);
      for (const ch of s) {
        expect(ALLOWED.has(ch), `char '${ch}' in '${s}' (${p.name})`).toBe(true);
      }
    }
  }
}

describe('HAT_PATTERNS', () => {
  it('has 12 unique, valid patterns', () => {
    checkList(HAT_PATTERNS);
  });
});

describe('RIDE_PATTERNS', () => {
  it('has 12 unique, valid patterns', () => {
    checkList(RIDE_PATTERNS);
  });
});

describe('hat order + none', () => {
  it('None produces no hits and lists start with the common patterns', async () => {
    const { hatHits, hatPattern } = await import('../engine/arranger');
    expect(hatHits(hatPattern({ bank: 'none', index: 0 }), 4)).toHaveLength(0);
    expect(HAT_PATTERNS[0]!.name).toBe('8ths');
    expect(RIDE_PATTERNS[0]!.name).toBe('Ride 8ths');
  });

  it('v1 names cover every pattern (for migrating saved songs)', async () => {
    const { V1_HAT_NAMES, V1_RIDE_NAMES } = await import('./hats');
    expect([...V1_HAT_NAMES].sort()).toEqual(HAT_PATTERNS.map((p) => p.name).sort());
    expect([...V1_RIDE_NAMES].sort()).toEqual(RIDE_PATTERNS.map((p) => p.name).sort());
  });
});
