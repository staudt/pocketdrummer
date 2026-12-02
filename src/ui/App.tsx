import { useEffect } from 'preact/hooks';
import { installKeyboard } from '../input/footswitch';
import { editPart, stage, transport } from '../state/store';
import { BeatCue, CountInOverlay, PartBanner } from './Cues';
import { Pads } from './Pads';
import { PatternGrid, Sections } from './PatternGrid';
import { Selectors } from './Selectors';
import { SongMenu, songMenuOpen } from './SongMenu';
import { TempoPill } from './TempoPill';
import { TransportBar } from './Transport';
import { song } from '../state/store';

function Header() {
  return (
    <header class="hdr">
      <button class="hdr-song" onClick={() => (songMenuOpen.value = true)} aria-label="Songs">
        <span class="hdr-burger" aria-hidden="true">☰</span>
        <span class="hdr-name">{song.value.name}</span>
      </button>
      <TempoPill />
      <button class="hdr-stage" onClick={() => (stage.value = true)} aria-label="Stage mode">
        STAGE
      </button>
    </header>
  );
}

function Stage() {
  return (
    <>
      <div class="stage-top">
        <TempoPill big />
        <button class="stage-exit" onClick={() => (stage.value = false)}>
          Edit
        </button>
      </div>
      <PartBanner big />
      <BeatCue big />
      <Sections live />
      <TransportBar big />
    </>
  );
}

/**
 * One screen, no scrolling. Priority (most → least space): transport buttons, pads, grid,
 * cues, selectors, header. Pads and transport absorb the leftover height.
 */
export function App() {
  useEffect(() => installKeyboard(), []);
  const part = transport.value?.part ?? editPart.value;
  return (
    <div class={`app${stage.value ? ' is-stage' : ''}`} style={{ '--part': `var(--${part})` }}>
      {stage.value ? (
        <Stage />
      ) : (
        <>
          <Header />
          <div class="cues">
            <PartBanner />
            <BeatCue />
          </div>
          <Selectors />
          <PatternGrid />
          <Pads />
          <TransportBar />
        </>
      )}
      <CountInOverlay />
      <SongMenu />
    </div>
  );
}
