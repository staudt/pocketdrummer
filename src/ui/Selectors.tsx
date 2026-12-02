import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { engine } from '../audio/engine';
import { HAT_PATTERNS, RIDE_PATTERNS } from '../data/hats';
import { PART_LABEL, STEPS_PER_BEAT, type HatBank, type HatChoice, type Meter } from '../domain/model';
import { hatHits, hatPattern } from '../engine/arranger';
import { resolveHats } from '../engine/variations';
import { editPart, kitNames, setGhosts, setHats, setKit, setMeter, setSwing, song } from '../state/store';

// ---- bottom sheet -------------------------------------------------------------------------------

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.querySelector<HTMLElement>('.is-on')?.scrollIntoView({ block: 'center' });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div class="sheet-root">
      <div class="sheet-backdrop" onClick={onClose} />
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div class="sheet-head">
          <span class="sheet-title">{title}</span>
          <button type="button" class="sheet-close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div class="sheet-body" ref={body}>
          {children}
        </div>
      </div>
    </div>
  );
}

// ---- stepper ------------------------------------------------------------------------------------

interface StepperProps {
  caption: ComponentChildren;
  value: string;
  onPrev: () => void;
  onNext: () => void;
  onOpen: () => void;
  label: string;
  open: boolean;
}

function Stepper({ caption, value, onPrev, onNext, onOpen, label, open }: StepperProps) {
  return (
    <div class="sel-step">
      <button type="button" class="sel-arrow" aria-label={`Previous ${label}`} onClick={onPrev}>
        ‹
      </button>
      <button type="button" class="sel-mid" aria-haspopup="dialog" aria-expanded={open} onClick={onOpen}>
        <span class="sel-cap">{caption}</span>
        <span class="sel-val">{value}</span>
      </button>
      <button type="button" class="sel-arrow" aria-label={`Next ${label}`} onClick={onNext}>
        ›
      </button>
    </div>
  );
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

// ---- kit ----------------------------------------------------------------------------------------

function pickKit(id: string) {
  setKit(id);
  engine.audition('kick');
  setTimeout(() => engine.audition('snare'), 120);
}

function KitSelector() {
  const [open, setOpen] = useState(false);
  const list = kitNames.value;
  const cur = song.value.kit;
  const idx = list.findIndex((k) => k.id === cur);
  const name = list[idx]?.name ?? cur;
  const step = (d: number) => {
    if (!list.length) return;
    const next = list[wrap((idx < 0 ? 0 : idx) + d, list.length)];
    if (next) pickKit(next.id);
  };
  return (
    <>
      <Stepper caption="KIT" value={name} label="kit" open={open} onPrev={() => step(-1)} onNext={() => step(1)} onOpen={() => setOpen(true)} />
      {open && (
        <Sheet title="Kit" onClose={() => setOpen(false)}>
          {list.map((k) => (
            <button
              key={k.id}
              type="button"
              class={`sheet-row${k.id === cur ? ' is-on' : ''}`}
              onClick={() => {
                pickKit(k.id);
                setOpen(false);
              }}
            >
              <span class="sheet-name">{k.name}</span>
            </button>
          ))}
        </Sheet>
      )}
    </>
  );
}

// ---- groove -------------------------------------------------------------------------------------

const GROOVES: readonly { meter: Meter; swing: boolean; label: string }[] = [
  { meter: 4, swing: false, label: '4/4' },
  { meter: 4, swing: true, label: '4/4 Swing' },
  { meter: 3, swing: false, label: '3/4' },
  { meter: 3, swing: true, label: '3/4 Swing' },
];

function applyGroove(g: { meter: Meter; swing: boolean }) {
  const s = song.peek();
  if (s.meter !== g.meter) setMeter(g.meter);
  if (s.swing !== g.swing) setSwing(g.swing);
}

function GrooveSelector() {
  const [open, setOpen] = useState(false);
  const s = song.value;
  const idx = GROOVES.findIndex((g) => g.meter === s.meter && g.swing === s.swing);
  const step = (d: number) => {
    const g = GROOVES[wrap(idx + d, GROOVES.length)];
    if (g) applyGroove(g);
  };
  return (
    <>
      <Stepper
        caption={s.ghosts ? 'GROOVE · GHOSTS' : 'GROOVE'}
        value={GROOVES[idx]?.label ?? '—'}
        label="groove"
        open={open}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        onOpen={() => setOpen(true)}
      />
      {open && (
        <Sheet title="Groove" onClose={() => setOpen(false)}>
          {GROOVES.map((g, i) => (
            <button
              key={g.label}
              type="button"
              class={`sheet-row${i === idx ? ' is-on' : ''}`}
              onClick={() => {
                applyGroove(g);
                setOpen(false);
              }}
            >
              <span class="sheet-name">{g.label}</span>
            </button>
          ))}
          <button type="button" class={`sheet-row sheet-toggle${s.ghosts ? ' is-set' : ''}`} role="switch" aria-checked={s.ghosts} onClick={() => setGhosts(!s.ghosts)}>
            <span class="sheet-name">Ghost notes</span>
            <span class="sheet-switch" aria-hidden="true" />
          </button>
        </Sheet>
      )}
    </>
  );
}

// ---- hats ---------------------------------------------------------------------------------------


function dotClass(sound: string, accent: boolean): string {
  const kind = sound === 'hatOpen' ? 'open' : sound === 'ride' ? 'ride' : sound === 'rideBell' ? 'bell' : sound === 'hatPedal' ? 'pedal' : sound === 'tambourine' || sound === 'cowbell' ? 'perc' : 'closed';
  return `sheet-dot sheet-dot-${kind}${accent ? ' is-acc' : ''}`;
}

function Preview({ choice }: { choice: HatChoice }) {
  const meter = song.value.meter;
  const slots = meter * STEPS_PER_BEAT;
  const hits = hatHits(hatPattern(choice), meter);
  const by = new Map(hits.map((h) => [h.step, h]));
  return (
    <span class="sheet-prev" style={{ gridTemplateColumns: `repeat(${slots}, 1fr)` }} aria-hidden="true">
      {Array.from({ length: slots }, (_, i) => {
        const h = by.get(i);
        return (
          <span key={i} class={`sheet-slot${i % STEPS_PER_BEAT === 0 ? ' is-beat' : ''}`}>
            {h && <i class={dotClass(h.sound, h.vel >= 100)} />}
          </span>
        );
      })}
    </span>
  );
}

function HatGroup({ title, bank, cur, onPick }: { title: string; bank: 'hats' | 'ride'; cur: HatChoice | null; onPick: (c: HatChoice) => void }) {
  const list = bank === 'ride' ? RIDE_PATTERNS : HAT_PATTERNS;
  return (
    <>
      <div class="sheet-group">{title}</div>
      {list.map((p, i) => (
        <button key={p.name} type="button" class={`sheet-row${cur?.bank === bank && cur.index === i ? ' is-on' : ''}`} onClick={() => onPick({ bank, index: i })}>
          <span class="sheet-num">{i + 1}</span>
          <span class="sheet-name">{p.name}</span>
          <Preview choice={{ bank, index: i }} />
        </button>
      ))}
    </>
  );
}

const BANKS: readonly { bank: HatBank; label: string }[] = [
  { bank: 'none', label: 'OFF' },
  { bank: 'hats', label: 'HATS' },
  { bank: 'ride', label: 'RIDE' },
];

/** Hi-hat / ride panel: bank tabs, current pattern (tap → list), and 12 numbered slots. */
function HatsPanel() {
  const [open, setOpen] = useState(false);
  const s = song.value;
  const part = editPart.value;
  const auto = part !== 'verse' && s.parts[part].hats === null;
  const choice = resolveHats(s, part);
  const off = choice.bank === 'none';
  const pick = (c: HatChoice | null) => setHats(part, c);
  const pickBank = (bank: HatBank) => pick(bank === 'none' ? { bank, index: choice.index } : { bank, index: off ? 0 : choice.index });
  const name = off ? 'No hats / ride' : hatPattern(choice).name;
  return (
    <div class={`hats${off ? ' is-off' : ''}${auto ? ' is-auto' : ''}`}>
      <div class="hats-banks" role="radiogroup" aria-label={`Hats for ${PART_LABEL[part]}`}>
        <i class="sel-partdot" style={{ background: `var(--${part})` }} title={PART_LABEL[part]} />
        {BANKS.map(({ bank, label }) => (
          <button
            key={bank}
            type="button"
            role="radio"
            aria-checked={!auto && choice.bank === bank}
            class={`hats-bank${choice.bank === bank ? ' is-on' : ''}`}
            onClick={() => pickBank(bank)}
          >
            {label}
          </button>
        ))}
        {part !== 'verse' && (
          <button type="button" role="radio" aria-checked={auto} class={`hats-bank hats-autobtn${auto ? ' is-on' : ''}`} onClick={() => pick(null)} title="Follow the Verse">
            AUTO
          </button>
        )}
      </div>
      <button type="button" class="hats-name" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span class="hats-label">{name}</span>
        {!off && <Preview choice={choice} />}
        <span class="hats-more" aria-hidden="true">▾</span>
      </button>
      <div class="hats-nums">
        {Array.from({ length: 12 }, (_, i) => (
          <button
            key={i}
            type="button"
            class={`hats-num${!off && choice.index === i ? ' is-on' : ''}`}
            aria-label={`${choice.bank === 'ride' ? 'Ride' : 'Hats'} pattern ${i + 1}`}
            onClick={() => pick({ bank: off ? 'hats' : choice.bank, index: i })}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {open && (
        <Sheet title={`Hats · ${PART_LABEL[part]}`} onClose={() => setOpen(false)}>
          <button type="button" class={`sheet-row${!auto && off ? ' is-on' : ''}`} onClick={() => { pick({ bank: 'none', index: 0 }); setOpen(false); }}>
            <span class="sheet-num">–</span>
            <span class="sheet-name">None</span>
          </button>
          {part !== 'verse' && (
            <button type="button" class={`sheet-row${auto ? ' is-on' : ''}`} onClick={() => { pick(null); setOpen(false); }}>
              <span class="sheet-num">A</span>
              <span class="sheet-name">Auto (from verse)</span>
            </button>
          )}
          <HatGroup title="Hi-hat" bank="hats" cur={auto ? null : choice} onPick={(c) => { pick(c); setOpen(false); }} />
          <HatGroup title="Ride" bank="ride" cur={auto ? null : choice} onPick={(c) => { pick(c); setOpen(false); }} />
        </Sheet>
      )}
    </div>
  );
}

// ---- row ----------------------------------------------------------------------------------------

export function Selectors() {
  return (
    <div class="sel-row">
      <div class="sel-stack">
        <KitSelector />
        <GrooveSelector />
      </div>
      <HatsPanel />
    </div>
  );
}
