import { PART_IDS, PART_LABEL, STEPS_PER_BEAT, stepsPerBar, type PartId } from '../domain/model';
import { isAuto, resolvePattern } from '../engine/variations';
import {
  clearPattern,
  editPart,
  learn,
  resetPartToAuto,
  setBars,
  song,
  toggleStep,
  transport,
} from '../state/store';

function Cells(props: { part: PartId; inst: 'kick' | 'snare'; vels: number[]; bar: number; n: number; play: number }) {
  const { part, inst, vels, bar, n, play } = props;
  const out = [];
  for (let st = 0; st < n; st++) {
    const idx = bar * n + st;
    const v = vels[idx] ?? 0;
    const cls =
      'pg-cell' + (st % STEPS_PER_BEAT === 0 ? ' is-beat' : '') + (v ? ' is-on' : '') + (st === play ? ' is-play' : '') +
      (st > 0 && st % STEPS_PER_BEAT === 0 ? ' is-gap' : '');
    out.push(
      <button
        key={st}
        type="button"
        class={cls}
        aria-label={`${inst} step ${idx + 1}`}
        aria-pressed={v > 0}
        onClick={() => toggleStep(part, inst, idx)}
      />,
    );
  }
  return <div class="pg-cells" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>{out}</div>;
}

export function PatternGrid() {
  const s = song.value;
  const part = editPart.value;
  const pat = resolvePattern(s, part);
  const auto = isAuto(s, part);
  const n = stepsPerBar(s.meter);
  const t = transport.value;
  let playBar = -1;
  let playStep = -1;
  if (t && t.part === part && (t.state === 'playing' || t.state === 'ending')) {
    playBar = t.barInPart % pat.bars;
    playStep = Math.min(n - 1, Math.floor(t.barPos * n));
  }
  const l = learn.value;

  return (
    <div class={`pg-box${auto ? ' is-auto' : ''}`}>
      <div class="pg-head">
        <div class="pg-tabs" role="tablist">
          {PART_IDS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={p === part}
              class={`pg-tab pg-tab-${p}${p === part ? ' is-on' : ''}`}
              onClick={() => (editPart.value = p)}
            >
              {PART_LABEL[p]}
            </button>
          ))}
        </div>
        <div class="pg-ctrls">
          <div class="pg-bars" role="group" aria-label="Bars">
            {([1, 2] as const).map((b) => (
              <button
                key={b}
                type="button"
                class={`pg-mini${pat.bars === b ? ' is-on' : ''}`}
                aria-pressed={pat.bars === b}
                onClick={() => setBars(part, b)}
              >
                {b}
              </button>
            ))}
          </div>
          <button type="button" class={`pg-mini pg-learn${l ? ' is-rec' : ''}`} aria-pressed={l} onClick={() => (learn.value = !l)}>
            {l ? 'REC' : 'LEARN'}
          </button>
          <button type="button" class="pg-mini" onClick={() => clearPattern(part)}>
            Clear
          </button>
          {part !== 'verse' &&
            (auto ? (
              <span class="pg-badge">AUTO</span>
            ) : (
              <button type="button" class="pg-mini" onClick={() => resetPartToAuto(part)}>
                Auto
              </button>
            ))}
        </div>
      </div>
      <div class="pg-bars-wrap">
        {Array.from({ length: pat.bars }, (_, bar) => (
          <div class="pg-bar" key={bar}>
            {pat.bars === 2 && <span class="pg-barno">{bar + 1}</span>}
            <div class="pg-rows">
              {(['kick', 'snare'] as const).map((inst) => (
                <div class="pg-row" key={inst}>
                  <span class="pg-inst">{inst === 'kick' ? 'K' : 'S'}</span>
                  <Cells part={part} inst={inst} vels={pat[inst]} bar={bar} n={n} play={bar === playBar ? playStep : -1} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
