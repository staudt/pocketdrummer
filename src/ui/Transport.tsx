// Bottom transport: PLAY/STOP · FILL · NEXT — the on-screen footswitches (same gestures as a pedal).
import type { ComponentChildren } from 'preact';
import { PART_LABEL } from '../domain/model';
import { footswitch, type SwitchId } from '../input/footswitch';
import { editPart, nextTarget, transport } from '../state/store';

const ICON = {
  play: <svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" /></svg>,
  stop: <svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>,
  fill: <svg viewBox="0 0 24 24"><path d="M3 8c3-3 6 3 9 0s6 3 9 0v3c-3 3-6-3-9 0s-6-3-9 0zm0 6c3-3 6 3 9 0s6 3 9 0v3c-3 3-6-3-9 0s-6-3-9 0z" /></svg>,
  next: <svg viewBox="0 0 24 24"><path d="M4 5v14l9-7zm9 0v14l9-7z" /></svg>,
};

function Btn(props: { id: SwitchId; cls?: string; color?: string; aria: string; children: ComponentChildren }) {
  const release = (e: PointerEvent) => {
    footswitch.release(props.id);
    (e.currentTarget as HTMLElement).classList.remove('down');
  };
  return (
    <button
      class={`tb tb-${props.id} ${props.cls ?? ''}`}
      style={props.color ? { '--c': props.color } : undefined}
      onPointerDown={(e) => {
        e.preventDefault();
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          /* synthetic or already-released pointer */
        }
        (e.currentTarget as HTMLElement).classList.add('down');
        navigator.vibrate?.(12);
        footswitch.press(props.id);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={props.aria}
    >
      {props.children}
    </button>
  );
}

export function TransportBar({ big = false }: { big?: boolean }) {
  const t = transport.value;
  const playing = t !== null && t.state !== 'ended';
  const p = t?.pending ?? null;
  const n = t?.beatsToChange ?? null;
  const ending = p?.to === 'end';
  const filling = !!p && !!t && p.to === t.part;
  const switching = !!p && !!t && p.to !== 'end' && p.to !== t.part;
  const target = switching && p && p.to !== 'end' ? p.to : nextTarget(t, editPart.value);

  return (
    <div class={`tbar${big ? ' big' : ''}`}>
      <Btn id="play" cls={`${playing ? 'is-playing' : ''}${ending ? ' is-pending' : ''}`} aria="Play / stop. Tap while playing: ending. Double-tap or hold: stop now.">
        <span class="tb-icon">{playing ? ICON.stop : ICON.play}</span>
        <span class="tb-label">{ending ? 'ENDING' : playing ? 'STOP' : 'PLAY'}</span>
        {ending && n !== null && <span class="tb-badge">{n}</span>}
      </Btn>
      <Btn id="fill" cls={filling ? 'is-pending' : ''} color={t ? `var(--${t.part})` : undefined} aria="Fill">
        <span class="tb-icon">{ICON.fill}</span>
        <span class="tb-label">FILL</span>
        {filling && n !== null && <span class="tb-badge">{n}</span>}
      </Btn>
      <Btn id="next" cls={switching ? 'is-pending' : ''} color={`var(--${playing ? target : editPart.value})`} aria={`Next: fill then switch to ${PART_LABEL[target]}`}>
        <span class="tb-icon">{ICON.next}</span>
        <span class="tb-label">
          {playing ? 'NEXT' : 'START'}
          <small>{PART_LABEL[playing ? target : editPart.value]}</small>
        </span>
        {switching && n !== null && <span class="tb-badge">{n}</span>}
      </Btn>
    </div>
  );
}
