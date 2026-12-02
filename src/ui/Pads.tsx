import { useState } from 'preact/hooks';
import { PART_LABEL } from '../domain/model';
import { dismissTake, freeHits, padHit, playing, recArmed, recMode, recPart, recState, scaleTake, takeResult, transport } from '../state/store';

type Inst = 'kick' | 'snare';

function hint(): string | null {
  if (!recArmed.value) return null;
  const part = PART_LABEL[recPart.value];
  if (recState.value === 'free') {
    const n = freeHits.value.length;
    return n ? `● ${n} hit${n > 1 ? 's' : ''} — tap REC or PLAY when done` : `Play ${part} at your tempo — first hit is beat 1`;
  }
  const t = transport.value;
  if (!playing.value || !t || t.state === 'countIn') return `Get ready — recording ${part}`;
  if (t.part !== recPart.value) return `Recording starts when ${part} plays`;
  if (recState.value === 'wait') return `Recording ${part} from the next bar…`;
  return recMode.value === 'replace' ? `● Recording ${part} — one pass` : `● Adding to ${part} — tap REC to stop`;
}

/** After a free take: detected tempo, with ½× / 2× to fix a wrong guess. */
function TakeToast() {
  const r = takeResult.value;
  if (!r || recState.value === 'free') return null;
  if ('error' in r) return <div class="take take-err">{r.error}</div>;
  return (
    <div class="take" role="status">
      <span class="take-bpm">
        <b>{r.bpm}</b> BPM
      </span>
      <button type="button" class="take-btn" onClick={() => scaleTake(0.5)} aria-label="Half tempo">½×</button>
      <button type="button" class="take-btn" onClick={() => scaleTake(2)} aria-label="Double tempo">2×</button>
      <button type="button" class="take-x" onClick={dismissTake} aria-label="Dismiss">✕</button>
    </div>
  );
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
    <div class={`pads${recState.value === 'rec' || recState.value === 'free' ? ' is-rec' : recArmed.value ? ' is-wait' : ''}`}>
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
      <TakeToast />
    </div>
  );
}
