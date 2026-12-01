import { useState } from 'preact/hooks';
import { learn, padHit, playing } from '../state/store';

type Inst = 'kick' | 'snare';

export function Pads() {
  const [flash, setFlash] = useState<Inst | null>(null);
  const on = learn.value;
  const isPlaying = playing.value;

  const hit = (inst: Inst, e: PointerEvent) => {
    e.preventDefault();
    padHit(inst);
    setFlash(inst);
    setTimeout(() => setFlash((f) => (f === inst ? null : f)), 110);
  };

  return (
    <div class={`pads-wrap${on ? ' is-learn' : ''}`}>
      {on && (
        <div class="pads-hint">
          {isPlaying ? 'Tap along — hits snap to the grid' : 'Press a part below to start, then tap along'}
        </div>
      )}
      <div class="pads-row">
        {(['kick', 'snare'] as const).map((inst) => (
          <button
            key={inst}
            type="button"
            class={`pads-pad pads-${inst}${flash === inst ? ' is-hit' : ''}`}
            onPointerDown={(e) => hit(inst, e)}
          >
            {inst === 'kick' ? 'KICK' : 'SNARE'}
          </button>
        ))}
      </div>
    </div>
  );
}
