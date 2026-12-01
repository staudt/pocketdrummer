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
