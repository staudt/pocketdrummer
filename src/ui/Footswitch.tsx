// The on-screen footswitch bar: one switch per part. Press = tap (switch / fill / start),
// hold = ending, double tap on the playing part = stop.
import { PART_IDS, PART_LABEL, type PartId } from '../domain/model';
import { footswitch } from '../input/footswitch';
import { transport } from '../state/store';

function Switch({ id }: { id: PartId }) {
  const t = transport.value;
  const active = !!t && t.part === id && t.state !== 'ended';
  const pending = !!t?.pending && t.pending.to === id;
  const ending = active && t?.pending?.to === 'end';
  const badge = pending || ending ? t?.beatsToChange : null;
  const release = (e: PointerEvent) => {
    footswitch.release(id);
    (e.currentTarget as HTMLElement).classList.remove('down');
  };
  return (
    <button
      class={`fs fs-${id}${active ? ' active' : ''}${pending ? ' pending' : ''}${ending ? ' ending' : ''}`}
      style={{ '--c': `var(--${id})` }}
      onPointerDown={(e) => {
        e.preventDefault();
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ }
        (e.currentTarget as HTMLElement).classList.add('down');
        navigator.vibrate?.(12);
        footswitch.press(id);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`${PART_LABEL[id]}: tap to switch or fill, hold to end, double-tap to stop`}
    >
      <span class="fs-led" />
      <span class="fs-label">{PART_LABEL[id]}</span>
      {badge != null && <span class="fs-badge">{ending ? `END ${badge}` : badge}</span>}
    </button>
  );
}

export function FootswitchBar({ big = false }: { big?: boolean }) {
  const playing = transport.value !== null;
  return (
    <div class={`fsbar${big ? ' big' : ''}`}>
      <div class="fsbar-row">
        {PART_IDS.map((id) => (
          <Switch id={id} key={id} />
        ))}
      </div>
      <div class="fsbar-hint">{playing ? 'Tap: switch / fill · Hold: end · Double-tap: stop' : 'Tap a part to count in and start'}</div>
    </div>
  );
}
