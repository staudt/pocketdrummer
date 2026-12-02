import { signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { Song } from '../domain/model';
import { engine } from '../audio/engine';
import type { Mix } from '../domain/model';
import { addSong, countIn, currentId, deleteSong, duplicateSong, migrateHats, mix, renameSong, selectSong, setMix, song, songs } from '../state/store';

export const songMenuOpen = signal(false);

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function exportSongs(): void {
  const blob = new Blob([JSON.stringify({ hatsOrder: 2, songs: songs.value }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pocketdrummer-songs.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function validSong(x: unknown): x is Song {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  const parts = o.parts as Record<string, unknown> | undefined;
  return typeof o.id === 'string' && !!parts && typeof parts === 'object' && !!parts.verse;
}

async function importFile(file: File): Promise<void> {
  try {
    const data: unknown = JSON.parse(await file.text());
    const arr = Array.isArray(data) ? data : (data as { songs?: unknown })?.songs;
    // Plain arrays are older exports (hat lists in the v1 order).
    const migrate = Array.isArray(data) || ((data as { hatsOrder?: number }).hatsOrder ?? 1) < 2;
    if (!Array.isArray(arr)) throw new Error('bad');
    const good = arr.filter(validSong);
    if (!good.length) throw new Error('none');
    const ids = new Set(songs.value.map((s) => s.id));
    const added = good.map((s) => {
      const c = migrate ? migrateHats(structuredClone(s)) : structuredClone(s);
      if (ids.has(c.id)) c.id = uid();
      ids.add(c.id);
      return c;
    });
    songs.value = [...songs.value, ...added];
    selectSong(added[0]!.id);
  } catch {
    alert('Could not import: not a valid Pocket Drummer songs file.');
  }
}

const FADERS: readonly { group: keyof Mix; label: string; sound: 'kick' | 'snare' | 'hatClosed' }[] = [
  { group: 'kick', label: 'Kick', sound: 'kick' },
  { group: 'snare', label: 'Snare & toms', sound: 'snare' },
  { group: 'hats', label: 'Hats, ride & cymbals', sound: 'hatClosed' },
];

/** Instrument levels; releasing a fader plays that sound at the new level. */
function MixPanel() {
  const m = mix.value;
  return (
    <section class="mix" aria-label="Mix">
      <h3 class="mix-title">Mix</h3>
      {FADERS.map((f) => (
        <label class="mix-row" key={f.group}>
          <span class="mix-label">{f.label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(m[f.group] * 100)}
            onInput={(e) => setMix(f.group, Number(e.currentTarget.value) / 100)}
            onChange={() => engine.audition(f.sound)}
          />
          <span class="mix-val">{Math.round(m[f.group] * 100)}%</span>
        </label>
      ))}
    </section>
  );
}

export function SongMenu() {
  const fileRef = useRef<HTMLInputElement>(null);
  if (!songMenuOpen.value) return null;
  const close = () => (songMenuOpen.value = false);
  const cur = song.value;
  const list = songs.value;

  return (
    <div class="songmenu-backdrop" onClick={close}>
      <div class="songmenu-sheet" role="dialog" aria-modal="true" aria-label="Songs" onClick={(e) => e.stopPropagation()}>
        <div class="songmenu-head">
          <h2 class="songmenu-title">Songs</h2>
          <button type="button" class="songmenu-btn" onClick={close}>
            Close
          </button>
        </div>
        <ul class="songmenu-list">
          {list.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                class={`songmenu-item${s.id === currentId.value ? ' is-on' : ''}`}
                onClick={() => {
                  selectSong(s.id);
                  close();
                }}
              >
                <span class="songmenu-name">{s.name}</span>
                <span class="songmenu-meta">{s.bpm} bpm · {s.meter}/4</span>
              </button>
            </li>
          ))}
        </ul>
        <label class="songmenu-rename">
          <span>Rename</span>
          <input
            key={cur.id}
            class="songmenu-input"
            type="text"
            defaultValue={cur.name}
            onBlur={(e) => renameSong(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        </label>
        <div class="songmenu-actions">
          <button type="button" class="songmenu-btn" onClick={addSong}>New</button>
          <button type="button" class="songmenu-btn" onClick={duplicateSong}>Duplicate</button>
          <button
            type="button"
            class="songmenu-btn is-danger"
            disabled={list.length <= 1}
            onClick={() => {
              if (confirm(`Delete "${cur.name}"?`)) deleteSong();
            }}
          >
            Delete
          </button>
        </div>
        <button
          type="button"
          class={`songmenu-btn songmenu-toggle${countIn.value ? ' is-on' : ''}`}
          aria-pressed={countIn.value}
          onClick={() => (countIn.value = !countIn.value)}
        >
          Count-in: {countIn.value ? 'On' : 'Off'}
        </button>
        <MixPanel />
        <div class="songmenu-actions">
          <button type="button" class="songmenu-btn" onClick={exportSongs}>Export</button>
          <button type="button" class="songmenu-btn" onClick={() => fileRef.current?.click()}>Import</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (f) void importFile(f);
            }}
          />
        </div>
      </div>
    </div>
  );
}
