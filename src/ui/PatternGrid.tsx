// Section selector + kick/snare grid + recording controls.
import { PART_IDS, PART_LABEL, STEPS_PER_BEAT, stepsPerBar, type PartId } from '../domain/model';
import { isAuto, resolvePattern } from '../engine/variations';
import { Pads } from './Pads';
import {
  clearPattern,
  cueSection,
  editPart,
  nextTarget,
  playing,
  recMode,
  recPart,
  recState,
  resetPartToAuto,
  selectSection,
  setBars,
  song,
  toggleRec,
  toggleStep,
  transport,
} from '../state/store';

/** Section tabs. In stage mode (`live`) they're big and a tap while playing switches right away (fill → section). */
export function Sections({ live = false }: { live?: boolean }) {
  const t = transport.value;
  const sel = editPart.value;
  const target = t ? nextTarget(t, sel) : null;
  return (
    <div class={`sec${live ? ' live' : ''}`} role="tablist" aria-label="Section">
      {PART_IDS.map((p) => {
        const isPlaying = t?.part === p && t.state !== 'countIn';
        const isNext = !!t && target === p && t.part !== p;
        return (
          <button
            key={p}
            role="tab"
            aria-selected={p === sel}
            class={`sec-tab${p === sel ? ' is-sel' : ''}${isPlaying ? ' is-playing' : ''}${isNext ? ' is-next' : ''}`}
            style={{ '--c': `var(--${p})` }}
            onClick={() => (live ? cueSection(p) : selectSection(p))}
          >
            <i class="sec-dot" />
            {PART_LABEL[p]}
            {isNext && <span class="sec-next">NEXT</span>}
          </button>
        );
      })}
    </div>
  );
}

function Grid() {
  const s = song.value;
  const part = editPart.value;
  const pat = resolvePattern(s, part);
  const n = stepsPerBar(s.meter);
  const t = transport.value;
  let playBar = -1;
  let playStep = -1;
  if (t && t.part === part && (t.state === 'playing' || t.state === 'ending')) {
    playBar = t.barInPart % pat.bars;
    playStep = Math.min(n - 1, Math.floor(t.barPos * n));
  }
  const rows: { inst: 'kick' | 'snare'; bar: number }[] = [];
  for (let b = 0; b < pat.bars; b++) rows.push({ inst: 'kick', bar: b }, { inst: 'snare', bar: b });
  return (
    <div class={`grid${isAuto(s, part) ? ' is-auto' : ''}${pat.bars === 2 ? ' two' : ''}`}>
      {rows.map(({ inst, bar }) => (
        <div class={`grid-row${inst === 'snare' && bar === 0 && pat.bars === 2 ? ' bar-end' : ''}`} key={`${inst}${bar}`}>
          <span class="grid-inst">
            {inst === 'kick' ? 'K' : 'S'}
            {pat.bars === 2 && <sub>{bar + 1}</sub>}
          </span>
          <div class="grid-cells" style={{ gridTemplateColumns: `repeat(${s.meter}, 1fr)` }}>
            {Array.from({ length: s.meter }, (_, beat) => (
              <div class="grid-beat" key={beat}>
                {Array.from({ length: STEPS_PER_BEAT }, (_, i) => {
                  const st = beat * STEPS_PER_BEAT + i;
                  const idx = bar * n + st;
                  const v = pat[inst][idx] ?? 0;
                  return (
                    <button
                      key={i}
                      class={`grid-cell${i === 0 ? ' is-beat' : ''}${v ? ' is-on' : ''}${bar === playBar && st === playStep ? ' is-play' : ''}`}
                      aria-label={`${inst} bar ${bar + 1} step ${st + 1}`}
                      aria-pressed={v > 0}
                      onClick={() => toggleStep(part, inst, idx)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Tools() {
  const s = song.value;
  const part = editPart.value;
  const pat = resolvePattern(s, part);
  const auto = isAuto(s, part);
  const rs = recPart.value === part ? recState.value : 'off';
  const t = transport.value;
  const waitBeats = rs === 'wait' && t && t.part === part && t.state === 'playing' ? Math.max(1, Math.ceil((1 - t.barPos) * t.beatsInBar)) : null;
  const mode = recMode.value;
  return (
    <div class="tools">
      <button
        class={`tool rec${rs === 'rec' || rs === 'free' ? ' is-rec' : rs === 'wait' ? ' is-wait' : ''}`}
        onClick={toggleRec}
        aria-pressed={rs !== 'off'}
        aria-label={rs === 'wait' ? 'Recording starts at the next bar; tap to cancel' : rs === 'free' ? 'Finish free recording' : playing.value ? 'Record (from the next bar)' : 'Free record: play at your tempo'}
      >
        <i class="rec-dot" />
        REC
        {waitBeats !== null && <span class="rec-in">{waitBeats}</span>}
      </button>
      <button
        class={`tool toggle${mode === 'add' ? ' is-on' : ''}`}
        onClick={() => (recMode.value = mode === 'replace' ? 'add' : 'replace')}
        aria-pressed={mode === 'add'}
        title="Off: recording replaces the pattern. On: recording adds to it."
      >
        <i class="toggle-sw" />
        Append
      </button>
      <button class="tool" onClick={() => setBars(part, pat.bars === 1 ? 2 : 1)} aria-label="Pattern length">
        {pat.bars} bar{pat.bars === 2 ? 's' : ''}
      </button>
      <span class="tools-spacer" />
      {part !== 'verse' &&
        (auto ? (
          <span class="tool-badge" title="Generated from the Verse until you edit it">AUTO</span>
        ) : (
          <button class="tool" onClick={() => resetPartToAuto(part)}>
            Auto
          </button>
        ))}
      <button class="tool" onClick={() => clearPattern(part)}>
        Clear
      </button>
    </div>
  );
}

export function PatternGrid() {
  return (
    <section class="pattern">
      <Sections />
      <Grid />
      <Tools />
      <Pads />
    </section>
  );
}

export type { PartId };
