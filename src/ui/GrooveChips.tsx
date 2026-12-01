import { setGhosts, setMeter, setSwing, song } from '../state/store';

function Seg<T extends string | number>(props: {
  value: T;
  options: { value: T; label: string }[];
  onPick: (v: T) => void;
  label: string;
}) {
  return (
    <div class="groove-seg" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          class={`groove-chip${o.value === props.value ? ' is-on' : ''}`}
          aria-pressed={o.value === props.value}
          onClick={() => props.onPick(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function GrooveChips() {
  const s = song.value;
  return (
    <div class="groove-row">
      <Seg
        label="Meter"
        value={s.meter}
        options={[
          { value: 4, label: '4/4' },
          { value: 3, label: '3/4' },
        ]}
        onPick={setMeter}
      />
      <Seg
        label="Feel"
        value={s.swing ? 'swing' : 'straight'}
        options={[
          { value: 'straight', label: 'Straight' },
          { value: 'swing', label: 'Swing' },
        ]}
        onPick={(v) => setSwing(v === 'swing')}
      />
      <button
        type="button"
        class={`groove-chip groove-toggle${s.ghosts ? ' is-on' : ''}`}
        aria-pressed={s.ghosts}
        onClick={() => setGhosts(!s.ghosts)}
      >
        Ghosts
      </button>
    </div>
  );
}
