import { useEffect, useRef } from 'preact/hooks';
import { engine } from '../audio/engine';
import { kitNames, setKit, song } from '../state/store';

export function KitPicker() {
  const cur = song.value.kit;
  const list = kitNames.value;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('.is-on');
    el?.scrollIntoView({ inline: 'center', block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.length]);

  const pick = (id: string) => {
    setKit(id);
    engine.audition('kick');
    setTimeout(() => engine.audition('snare'), 120);
  };

  return (
    <div class="kit-row">
      <span class="kit-label">KIT</span>
      <div class="kit-scroll" ref={ref}>
        {list.map((k) => (
          <button
            key={k.id}
            type="button"
            class={`kit-chip${k.id === cur ? ' is-on' : ''}`}
            aria-pressed={k.id === cur}
            onClick={() => pick(k.id)}
          >
            {k.name}
          </button>
        ))}
      </div>
    </div>
  );
}
