# Pocket Drummer

A drum companion for guitarists that runs in the browser on your phone. Tap a kick/snare idea and pick a kit and a hats/ride pattern. Then drive the song with three big buttons, which map one-to-one to a Bluetooth pedal:

- **PLAY / STOP**: count-in and start the selected section. While playing, a tap plays an ending; a double tap or hold stops now.
- **FILL**: a fill, staying in the section.
- **NEXT**: a fill, then switch to the section you selected (or Verse ⇄ Chorus).

**Play it:** https://staudt.github.io/pocketdrummer/

- Tempo pill: drag sideways to change, tap repeatedly for tap tempo, long-press for presets.
- REC records the selected section from the KICK / SNARE pads; hits snap to the grid (swing-aware). Replace (the default) records one fresh pass; Add overdubs until you tap REC again.
- Chorus and Bridge are generated from the Verse until you edit them.
- Stage mode: big beat counter, part banner and change countdowns.
- Keyboard and Bluetooth page-turner pedals: Space = PLAY, ← / PageUp = FILL, → / PageDown = NEXT, `1` `2` `3` = select section, Esc = stop now.

## Commands

```sh
pnpm install
pnpm dev          # local dev server
pnpm dev:lan      # https on the LAN for testing on a phone
pnpm test         # unit tests (Vitest)
pnpm build        # typecheck + production build in dist/
node scripts/build-kits.mjs   # rebuild the drum kits from pinned CC0 sources
```

Pushes to `main` deploy to GitHub Pages (`.github/workflows/deploy.yml`).

Drum samples are CC0 recordings (Virtuosity Drums, VCSL) or are synthesized by this repo; see `public/licenses/ASSET_LICENSES.md`.
