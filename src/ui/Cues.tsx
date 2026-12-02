// Visual cues for the guitarist: beat pulse, bar progress, part banner, change countdown.
import { PART_LABEL, type PartId } from '../domain/model';
import type { DrummerInfo } from '../engine/drummer';
import { editPart, recPart, recState, transport } from '../state/store';

export function statusText(t: DrummerInfo | null, idle: PartId): { main: string; sub: string } {
  if (!t) return recState.value === 'free' ? { main: PART_LABEL[recPart.value], sub: '● Free recording' } : { main: PART_LABEL[idle], sub: 'Press PLAY · or REC to play freely' };
  const p = t.pending;
  if (t.state === 'countIn') return { main: PART_LABEL[t.part], sub: 'Count-in' };
  if (t.state === 'ended' || (t.state === 'ending' && !p)) return { main: 'End', sub: '' };
  if (p) {
    const n = t.beatsToChange ?? 0;
    if (p.to === 'end') return { main: PART_LABEL[t.part], sub: `Ending in ${n}` };
    if (p.to === t.part) return { main: PART_LABEL[t.part], sub: `Fill · again in ${n}` };
    return { main: PART_LABEL[t.part], sub: `→ ${PART_LABEL[p.to]} in ${n}` };
  }
  if (t.inFill) return { main: PART_LABEL[t.part], sub: 'Fill' };
  return { main: PART_LABEL[t.part], sub: recState.value === 'rec' ? '● Recording' : recState.value === 'wait' ? 'Recording next bar' : `Bar ${t.barInPart + 1}` };
}

/** Beat dots + big counter + bar progress; the strip flashes on every beat (stronger on 1). */
export function BeatCue({ big = false }: { big?: boolean }) {
  const t = transport.value;
  const beats = t?.beatsInBar ?? 4;
  const beat = t ? t.beat : -1;
  const counting = t?.state === 'countIn';
  return (
    <div class={`beatcue${big ? ' big' : ''}${t ? ' on' : ''}${counting ? ' counting' : ''}`}>
      {t && <i class={`beatcue-flash${beat === 0 ? ' one' : ''}`} key={`${t.barInPart}-${beat}-${t.barPos < 0.01}`} />}
      <span class="beatcue-num" aria-live="off">
        {t ? beat + 1 : '–'}
      </span>
      <span class="beatcue-dots">
        {Array.from({ length: beats }, (_, i) => (
          <i class={`${i === beat ? 'lit' : ''}${i === 0 ? ' first' : ''}`} key={i} />
        ))}
      </span>
      <span class="beatcue-bar">
        <i style={{ transform: `scaleX(${t ? t.barPos : 0})` }} />
      </span>
    </div>
  );
}

export function PartBanner({ big = false }: { big?: boolean }) {
  const t = transport.value;
  const { main, sub } = statusText(t, editPart.value);
  const pendingPart = t?.pending && t.pending.to !== 'end' && t.pending.to !== t.part ? t.pending.to : null;
  return (
    <div class={`banner${big ? ' big' : ''}${t ? ' on' : ''}${t?.pending ? ' pending' : ''}`} style={pendingPart ? { '--next': `var(--${pendingPart})` } : undefined}>
      <span class="banner-main">{main}</span>
      {sub && <span class="banner-sub">{sub}</span>}
    </div>
  );
}

/** Full-screen big count-in numbers. */
export function CountInOverlay() {
  const t = transport.value;
  if (!t || t.state !== 'countIn') return null;
  return (
    <div class="countin" aria-hidden="true">
      <span key={t.beat}>{t.beat + 1}</span>
    </div>
  );
}
