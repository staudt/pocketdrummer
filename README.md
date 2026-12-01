# Pocket Drummer

A drum companion for guitarists that runs in the browser on your phone. Tap a kick/snare idea and pick a kit and a hats/ride pattern. Then drive Verse / Chorus / Bridge with big footswitch buttons: tap to switch with a fill, tap the playing part for a fill, hold for an ending, double-tap to stop.

**Play it:** https://staudt.github.io/pocketdrummer/

- Tempo pill: drag sideways to change, tap repeatedly for tap tempo, long-press for presets.
- LEARN: tap the KICK / SNARE pads while it plays and hits snap to the grid (swing-aware).
- Chorus and Bridge are generated from the Verse until you edit them.
- Stage mode: big beat counter, part banner and change countdowns.
- Keyboard and Bluetooth page-turner pedals: `1` `2` `3` choose parts; → / PageDown go to the next part; ← / PageUp play a fill. Space starts the song or plays the ending; Esc stops.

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
