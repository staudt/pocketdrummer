import { useState } from 'preact/hooks';
import { PART_LABEL } from '../domain/model';
import { padHit, playing, recArmed, recMode, recPart, transport } from '../state/store';

type Inst = 'kick' | 'snare';

function hint(): string | null {
  if (!recArmed.value) return null;
  const part = PART_LABEL[recPart.value];
  const t = transport.value;
  if (!playing.value || !t || t.state === 'countIn') return `Get ready — recording ${part}`;
  if (t.part !== recPart.value) return `Recording starts when ${part} plays`;
  return recMode.value === 'replace' ? `● Recording ${part} — one pass` : `● Adding to ${part} — tap REC to stop`;
}

export function Pads() {
  const [flash, setFlash] = useState<Inst | null>(null);
  const h = hint();

  const hit = (inst: Inst, e: PointerEvent) => {
    e.preventDefault();
    padHit(inst);
    setFlash(inst);
    setTimeout(() => setFlash((f) => (f === inst ? null : f)), 110);
  };

  return (
    <div class={`pads${recArmed.value ? ' is-rec' : ''}`}>
      {(['kick', 'snare'] as const).map((inst) => (
        <button
          key={inst}
          class={`pad pad-${inst}${flash === inst ? ' is-hit' : ''}`}
          onPointerDown={(e) => hit(inst, e)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {inst === 'kick' ? 'KICK' : 'SNARE'}
        </button>
      ))}
      {h && <div class="pads-hint">{h}</div>}
    </div>
  );
}
