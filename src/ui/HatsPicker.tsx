import { useRef } from 'preact/hooks';
import type { HatBank } from '../domain/model';
import { hatPattern } from '../engine/arranger';
import { resolveHats } from '../engine/variations';
import { editPart, setHats, song } from '../state/store';

export function HatsPicker() {
  const s = song.value;
  const part = editPart.value;
  const own = s.parts[part].hats;
  const choice = resolveHats(s, part);
  const auto = own === null && part !== 'verse';
  const swipe = useRef<{ x: number; id: number } | null>(null);
  const swiped = useRef(false);

  const pick = (bank: HatBank, index: number) => setHats(part, { bank, index });

  const onDown = (e: PointerEvent) => {
    swipe.current = { x: e.clientX, id: e.pointerId };
    swiped.current = false;
  };
  const onUp = (e: PointerEvent) => {
    const st = swipe.current;
    swipe.current = null;
    if (!st || st.id !== e.pointerId) return;
    const dx = e.clientX - st.x;
    if (Math.abs(dx) > 40) {
      swiped.current = true;
      const i = Math.max(0, Math.min(11, choice.index + (dx > 0 ? -1 : 1)));
      pick(choice.bank, i);
    }
  };
  // Swallow the click that follows a swipe so it does not select a number.
  const onClickCapture = (e: MouseEvent) => {
    if (swiped.current) {
      swiped.current = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };

  return (
    <div class={`hats-box${auto ? ' is-auto' : ''}`}>
      <div class="hats-head">
        <span class="hats-label">HATS / RIDE</span>
        {auto && <span class="hats-badge">AUTO</span>}
        {!auto && part !== 'verse' && (
          <button type="button" class="hats-reset" onClick={() => setHats(part, null)}>
            auto
          </button>
        )}
        <div class="hats-seg" role="group" aria-label="Bank">
          {(['hats', 'ride'] as const).map((b) => (
            <button
              key={b}
              type="button"
              class={`hats-bank${choice.bank === b ? ' is-on' : ''}`}
              aria-pressed={choice.bank === b}
              onClick={() => pick(b, choice.index)}
            >
              {b === 'hats' ? 'Hats' : 'Ride'}
            </button>
          ))}
        </div>
      </div>
      <div class="hats-name">{hatPattern(choice).name}</div>
      <div
        class="hats-grid"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (swipe.current = null)}
        onClickCapture={onClickCapture}
      >
        {Array.from({ length: 12 }, (_, i) => (
          <button
            key={i}
            type="button"
            class={`hats-num${i === choice.index ? ' is-on' : ''}`}
            aria-pressed={i === choice.index}
            onClick={() => pick(choice.bank, i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
