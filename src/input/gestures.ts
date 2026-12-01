// Footswitch gesture detection, shared by touch buttons, keyboard and (later) BT/MIDI pedals.
// Tap fires on PRESS (like a real footswitch: no waiting for release); a hold fires after HOLD_MS;
// a second press of the same switch within DOUBLE_MS is a double tap.

export const HOLD_MS = 600;
export const DOUBLE_MS = 350;

export interface GestureHandlers {
  tap(id: string): void;
  hold(id: string): void;
  double(id: string): void;
}

export interface Timers {
  now(): number;
  set(fn: () => void, ms: number): unknown;
  clear(h: unknown): void;
}

const realTimers: Timers = {
  now: () => performance.now(),
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class GestureDetector {
  private down = new Map<string, unknown>();
  private lastPress = new Map<string, number>();

  constructor(
    private readonly h: GestureHandlers,
    private readonly t: Timers = realTimers,
  ) {}

  press(id: string): void {
    if (this.down.has(id)) return; // key auto-repeat / duplicate pointer
    const now = this.t.now();
    const last = this.lastPress.get(id);
    if (last !== undefined && now - last < DOUBLE_MS) {
      this.lastPress.delete(id);
      this.down.set(id, null);
      this.h.double(id);
      return;
    }
    this.lastPress.set(id, now);
    this.down.set(
      id,
      this.t.set(() => {
        this.down.set(id, null);
        this.lastPress.delete(id);
        this.h.hold(id);
      }, HOLD_MS),
    );
    this.h.tap(id);
  }

  release(id: string): void {
    const timer = this.down.get(id);
    if (timer) this.t.clear(timer);
    this.down.delete(id);
  }

  reset(): void {
    for (const t of this.down.values()) if (t) this.t.clear(t);
    this.down.clear();
    this.lastPress.clear();
  }
}
