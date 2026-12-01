import { useEffect } from 'preact/hooks';
import { installKeyboard } from '../input/footswitch';
import { editPart, song, stage, transport } from '../state/store';
import { BeatCue, CountInOverlay, PartBanner } from './Cues';
import { FootswitchBar } from './Footswitch';
import { GrooveChips } from './GrooveChips';
import { HatsPicker } from './HatsPicker';
import { KitPicker } from './KitPicker';
import { Pads } from './Pads';
import { PatternGrid } from './PatternGrid';
import { SongMenu, songMenuOpen } from './SongMenu';
import { TempoPill } from './TempoPill';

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
    <div class="stage">
      <div class="stage-top">
        <TempoPill big />
        <button class="stage-exit" onClick={() => (stage.value = false)}>
          Edit
        </button>
      </div>
      <PartBanner big />
      <BeatCue big />
      <FootswitchBar big />
    </div>
  );
}

export function App() {
  useEffect(() => installKeyboard(), []);
  const part = transport.value?.part ?? editPart.value;
  return (
    <div class="app" style={{ '--part': `var(--${part})` }}>
      {stage.value ? (
        <Stage />
      ) : (
        <>
          <Header />
          <div class="cues">
            <BeatCue />
            <PartBanner />
          </div>
          <main class="editor">
            <GrooveChips />
            <KitPicker />
            <HatsPicker />
            <PatternGrid />
            <Pads />
          </main>
          <FootswitchBar />
        </>
      )}
      <CountInOverlay />
      <SongMenu />
    </div>
  );
}
