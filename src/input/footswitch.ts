// Maps footswitch gestures (on-screen transport buttons + keyboard / BT pedals) to store actions.
import { PART_IDS } from '../domain/model';
import { fill, next, playStop, selectSection, stopNow } from '../state/store';
import { GestureDetector } from './gestures';

/** The three switches. Anything a pedal sends is mapped onto these. */
export type SwitchId = 'play' | 'fill' | 'next';

export const footswitch = new GestureDetector({
  tap(id) {
    if (id === 'play') playStop();
    else if (id === 'fill') fill();
    else if (id === 'next') next();
  },
  /** Hold PLAY = stop now; hold FILL / NEXT = ending. */
  hold(id) {
    if (id === 'play') stopNow();
    else playStop();
  },
  /** Double tap PLAY = stop now (the first tap already queued the ending). */
  double(id) {
    if (id === 'play') stopNow();
    else if (id === 'fill') fill();
    else if (id === 'next') next();
  },
});

/**
 * Keyboard map. Bluetooth page-turner pedals send arrow / PageUp / PageDown keys.
 *  Space / Enter      → PLAY (start / ending)     Esc → stop now
 *  ← ↑ PageUp         → FILL
 *  → ↓ PageDown       → NEXT
 *  1 2 3              → select Verse / Chorus / Bridge
 */
const KEYS: Record<string, SwitchId> = {
  ' ': 'play',
  Enter: 'play',
  ArrowLeft: 'fill',
  ArrowUp: 'fill',
  PageUp: 'fill',
  ArrowRight: 'next',
  ArrowDown: 'next',
  PageDown: 'next',
};

export function installKeyboard(): () => void {
  const isTyping = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  };
  const down = (e: KeyboardEvent) => {
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') return stopNow();
    const sec = PART_IDS[Number(e.key) - 1];
    if (sec && /^[123]$/.test(e.key)) return selectSection(sec);
    const id = KEYS[e.key];
    if (!id) return;
    e.preventDefault();
    if (e.repeat) return;
    footswitch.press(id);
  };
  const up = (e: KeyboardEvent) => {
    const id = KEYS[e.key];
    if (id) footswitch.release(id);
  };
  const blur = () => footswitch.reset();
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
  };
}
