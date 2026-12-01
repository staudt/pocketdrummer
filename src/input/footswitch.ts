// Maps footswitch gestures (touch bar + keyboard / BT page-turner pedals) to store actions.
import { PART_IDS, type PartId } from '../domain/model';
import { partDouble, partHold, partTap, nextPart, startStop, transport } from '../state/store';
import { GestureDetector } from './gestures';

/** Switch ids: a part id, or a virtual switch from a 2-button pedal. */
type SwitchId = PartId | 'next' | 'prev' | 'fill' | 'startstop';

function currentPart(): PartId | null {
  return transport.peek()?.part ?? null;
}

export const footswitch = new GestureDetector({
  tap(id) {
    const s = id as SwitchId;
    if (s === 'next') nextPart(1);
    else if (s === 'prev') nextPart(-1);
    else if (s === 'fill') {
      const p = currentPart();
      if (p) partTap(p);
      else startStop();
    } else if (s === 'startstop') startStop();
    else partTap(s);
  },
  hold() {
    partHold();
  },
  double(id) {
    const s = id as SwitchId;
    // Double tap stops only on the playing part's switch (or the generic fill/startstop switches).
    const p = currentPart();
    if (s === p || s === 'fill' || s === 'startstop') partDouble();
    else if ((PART_IDS as readonly string[]).includes(s)) partTap(s as PartId);
  },
});

/**
 * Keyboard map. Bluetooth page-turner pedals send arrow / PageUp / PageDown keys.
 *  1 2 3          → Verse / Chorus / Bridge switches
 *  → ↓ PageDown   → next part      ← ↑ PageUp → fill (same part)
 *  Space / Enter  → start / ending   Esc → stop now
 * Each key behaves like a footswitch: tap / hold (ending) / double tap.
 */
const KEYS: Record<string, SwitchId> = {
  '1': 'verse',
  '2': 'chorus',
  '3': 'bridge',
  ArrowRight: 'next',
  ArrowDown: 'next',
  PageDown: 'next',
  ArrowLeft: 'fill',
  ArrowUp: 'fill',
  PageUp: 'fill',
  ' ': 'startstop',
  Enter: 'startstop',
};

export function installKeyboard(): () => void {
  const isTyping = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  };
  const down = (e: KeyboardEvent) => {
    if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      partDouble();
      return;
    }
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
