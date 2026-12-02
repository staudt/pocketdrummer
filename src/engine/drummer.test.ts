import { describe, expect, it } from 'vitest';
import type { Song } from '../domain/model';
import { Drummer } from './drummer';
import type { NoteOut } from './types';
import { defaultPattern } from './variations';

const BAR = 4 * 480;

function song(over: Partial<Song> = {}): Song {
  return {
    id: 's',
    name: 'Test',
    bpm: 120,
    meter: 4,
    swing: false,
    ghosts: false,
    kit: 'virtuosity',
    parts: {
      verse: { pattern: defaultPattern(4), hats: { bank: 'hats', index: 3 } },
      chorus: { pattern: null, hats: null },
      bridge: { pattern: null, hats: null },
    },
    ...over,
  };
}

/** Collect in 100-tick windows from `from` to `to`, like the scheduler does. */
function run(d: Drummer, from: number, to: number): NoteOut[] {
  const out: NoteOut[] = [];
  for (let t = from; t < to; t += 100) d.collect(t, Math.min(to, t + 100), out);
  return out;
}

const at = (notes: NoteOut[], sound: string) => notes.filter((n) => n.sound === sound).map((n) => n.tick);

describe('Drummer', () => {
  it('count-in plays sidestick quarters, then the groove', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: true });
    const notes = run(d, 0, 2 * BAR);
    expect(at(notes, 'sidestick')).toEqual([0, 480, 960, 1440]);
    expect(at(notes, 'kick')).toEqual([BAR + 0, BAR + 8 * 120, BAR + 10 * 120]);
    expect(at(notes, 'snare')).toEqual([BAR + 4 * 120, BAR + 12 * 120]);
    expect(d.infoAt(BAR + 10).state).toBe('playing');
  });

  it('emits every note exactly once regardless of window size', () => {
    const s = song();
    const a = new Drummer(() => s, { startPart: 'verse', countIn: false });
    const b = new Drummer(() => s, { startPart: 'verse', countIn: false });
    const one: NoteOut[] = [];
    a.collect(0, 4 * BAR, one);
    const many = run(b, 0, 4 * BAR);
    const key = (n: NoteOut) => `${n.tick}:${n.sound}:${n.vel}`;
    expect(many.map(key).sort()).toEqual(one.map(key).sort());
  });

  it('switching part early in a bar fills the last 2 beats and lands with a crash on the next bar', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: false });
    run(d, 0, 300);
    d.act('chorus', 300);
    expect(d.getPending()).toEqual({ to: 'chorus', at: BAR, fillAt: 2 * 480 });
    const notes = run(d, 300, 2 * BAR);
    // groove up to beat 2, fill from beat 2 (no hats in the fill)
    const fillHats = notes.filter((n) => n.tick >= 960 && n.tick < BAR && n.sound.startsWith('hat'));
    expect(fillHats).toEqual([]);
    expect(at(notes, 'crash')).toEqual([BAR]);
    expect(d.infoAt(BAR + 1).part).toBe('chorus');
    expect(d.infoAt(BAR + 1).barInPart).toBe(0);
  });

  it('switching on the last beat moves the change one bar later', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: false });
    run(d, 0, 3 * 480 + 50);
    d.act('bridge', 3 * 480 + 50);
    expect(d.getPending()).toEqual({ to: 'bridge', at: 2 * BAR, fillAt: BAR + 2 * 480 });
    const notes = run(d, 3 * 480 + 50, 3 * BAR);
    expect(at(notes, 'crash')).toEqual([2 * BAR]);
    expect(d.infoAt(2 * BAR + 1).part).toBe('bridge');
  });

  it('a fill on the same part restarts the part with a crash', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: false });
    run(d, 0, BAR + 100);
    d.act('verse', BAR + 100);
    run(d, BAR + 100, 2 * BAR + 100);
    const info = d.infoAt(2 * BAR + 50);
    expect(info.part).toBe('verse');
    expect(info.barInPart).toBe(0);
  });

  it('end plays a fill, then a final crash bar, and stops producing notes', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: false });
    run(d, 0, 100);
    d.act('end', 100);
    const notes = run(d, 100, 5 * BAR);
    expect(d.ended).toBe(BAR);
    expect(at(notes, 'crash')).toEqual([BAR]);
    expect(notes.filter((n) => n.tick > BAR)).toEqual([]);
  });

  it('after the ending bar (ring-out) it reports ended, never the count-in', () => {
    const s = song();
    const d = new Drummer(() => s, { startPart: 'verse', countIn: true });
    run(d, 0, BAR + 100);
    d.act('end', BAR + 100);
    run(d, BAR + 100, 6 * BAR);
    const info = d.infoAt(d.ended! + 2 * BAR);
    expect(info.state).toBe('ended');
  });

  it('swing delays the offbeat 8th to the triplet position', () => {
    const s = song({ swing: true });
    const d = new Drummer(() => s, { startPart: 'verse', countIn: false });
    const notes = run(d, 0, BAR);
    const off = notes.find((n) => n.tick === 240 && n.sound === 'hatClosed');
    expect(off?.offsetTicks).toBeCloseTo(80);
  });

  it('3/4 bars are 3 beats long', () => {
    const s = song({ meter: 3, parts: { verse: { pattern: defaultPattern(3), hats: null }, chorus: { pattern: null, hats: null }, bridge: { pattern: null, hats: null } } });
    const d = new Drummer(() => s, { startPart: 'verse', countIn: true });
    const notes = run(d, 0, 3 * 480 * 2);
    expect(at(notes, 'sidestick')).toEqual([0, 480, 960]);
    expect(at(notes, 'kick')[0]).toBe(1440);
  });
});
