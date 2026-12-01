import { describe, expect, it } from 'vitest';
import { GestureDetector, type Timers } from './gestures';

function setup() {
  let now = 0;
  const pending: { at: number; fn: () => void; id: number }[] = [];
  let nextId = 1;
  const timers: Timers = {
    now: () => now,
    set: (fn, ms) => {
      const id = nextId++;
      pending.push({ at: now + ms, fn, id });
      return id;
    },
    clear: (h) => {
      const i = pending.findIndex((p) => p.id === h);
      if (i >= 0) pending.splice(i, 1);
    },
  };
  const log: string[] = [];
  const g = new GestureDetector({ tap: (id) => log.push(`tap:${id}`), hold: (id) => log.push(`hold:${id}`), double: (id) => log.push(`double:${id}`) }, timers);
  const advance = (ms: number) => {
    now += ms;
    for (const p of [...pending].sort((a, b) => a.at - b.at)) {
      if (p.at <= now) {
        pending.splice(pending.indexOf(p), 1);
        p.fn();
      }
    }
  };
  return { g, log, advance };
}

describe('GestureDetector', () => {
  it('fires tap immediately on press', () => {
    const { g, log, advance } = setup();
    g.press('a');
    expect(log).toEqual(['tap:a']);
    advance(100);
    g.release('a');
    advance(1000);
    expect(log).toEqual(['tap:a']);
  });

  it('fires hold after 600 ms', () => {
    const { g, log, advance } = setup();
    g.press('a');
    advance(650);
    g.release('a');
    expect(log).toEqual(['tap:a', 'hold:a']);
  });

  it('detects double tap on the same switch only', () => {
    const { g, log, advance } = setup();
    g.press('a');
    advance(80);
    g.release('a');
    advance(120);
    g.press('a');
    g.release('a');
    expect(log).toEqual(['tap:a', 'double:a']);
    advance(500);
    g.press('a');
    g.release('a');
    advance(100);
    g.press('b');
    expect(log).toEqual(['tap:a', 'double:a', 'tap:a', 'tap:b']);
  });

  it('ignores key auto-repeat', () => {
    const { g, log } = setup();
    g.press('a');
    g.press('a');
    g.press('a');
    expect(log).toEqual(['tap:a']);
  });
});
