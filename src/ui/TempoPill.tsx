// Tempo pill (ported from tko): drag sideways = tempo, tap = tap tempo, long-press = cycle presets.
import { signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { registerTap, TAP_RESET_MS } from '../input/tapTempo';
import { padTempo, setBpm, song } from '../state/store';

const DEAD_PX = 6;
const PX_PER_BPM = 6;
const TAP_MS = 300;
const LONG_MS = 500;
const PRESETS = [80, 100, 120, 140];

const dragging = signal(false);
const collecting = signal(false);
const pulse = signal(0);

export function nextPreset(bpm: number): number {
  return PRESETS.find((p) => p > bpm) ?? PRESETS[0]!;
}

/** Tempo for a drag of `dx` pixels from `base`: dead zone, then 1 BPM per 6 px. */
export function dragBpm(base: number, dx: number): number {
  const steps = Math.round(Math.max(0, Math.abs(dx) - DEAD_PX) / PX_PER_BPM);
  return Math.max(30, Math.min(300, base + Math.sign(dx) * steps));
}

let taps: number[] = [];
let tapTimer: ReturnType<typeof setTimeout> | null = null;

function tap(now: number): void {
  const r = registerTap(taps, now);
  taps = r.taps;
  collecting.value = true;
  pulse.value++;
  if (tapTimer) clearTimeout(tapTimer);
  tapTimer = setTimeout(() => {
    taps = [];
    collecting.value = false;
  }, TAP_RESET_MS);
  if (r.bpm !== null && taps.length >= 3) setBpm(r.bpm);
}

interface Press {
  id: number;
  x: number;
  t: number;
  bpm: number;
  drag: boolean;
  long: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

export function TempoPill({ big = false }: { big?: boolean }) {
  const press = useRef<Press | null>(null);
  const bpm = song.value.bpm;

  const down = (e: PointerEvent) => {
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ }
    const p: Press = { id: e.pointerId, x: e.clientX, t: performance.now(), bpm: song.peek().bpm, drag: false, long: false, timer: null };
    p.timer = setTimeout(() => {
      p.timer = null;
      if (press.current !== p || p.drag) return;
      p.long = true;
      setBpm(nextPreset(song.peek().bpm));
    }, LONG_MS);
    press.current = p;
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId || p.long) return;
    const dx = e.clientX - p.x;
    if (!p.drag) {
      if (Math.abs(dx) < DEAD_PX) return;
      p.drag = true;
      dragging.value = true;
      if (p.timer) clearTimeout(p.timer);
      p.timer = null;
    }
    setBpm(dragBpm(p.bpm, dx));
  };
  const up = (e: PointerEvent, cancelled = false) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    dragging.value = false;
    if (p.timer) clearTimeout(p.timer);
    if (cancelled || p.drag || p.long) return;
    const now = performance.now();
    if (now - p.t < TAP_MS) tap(now);
  };

  return (
    <div
      class={`tempo${big ? ' big' : ''}${collecting.value ? ' collecting' : ''}${dragging.value ? ' dragging' : ''}`}
      role="slider"
      style={{ '--gx': `${bpm * 6}px` }}
      aria-label="Tempo: drag sideways to change, tap repeatedly for tap tempo, long-press for presets"
      aria-valuenow={bpm}
      aria-valuemin={30}
      aria-valuemax={300}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => up(e)}
      onPointerCancel={(e) => up(e, true)}
    >
      <span class="tp-chev l" aria-hidden="true">‹</span>
      <span class="tp-num">{collecting.value && taps.length < 3 ? 'TAP' : `♩ ${bpm}`}</span>
      <span class="tp-chev r" aria-hidden="true">›</span>
      {pulse.value + padTempo.value > 0 && <i class="tp-flash" key={`${pulse.value}-${padTempo.value}`} />}
    </div>
  );
}
