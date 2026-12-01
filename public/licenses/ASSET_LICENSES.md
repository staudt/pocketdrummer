# Asset licenses

All bundled audio is either **CC0-1.0** (public domain dedication) recordings or synthesized by this repository's own code. No attribution is required for the CC0 material; credit is given here anyway.

## Sources

- Virtuosity Drums by Versilian Studios: https://github.com/sfzinstruments/virtuosity_drums (commit `9f04cf9a734527edfbb0a4eee1f674e45bbf71bc`), CC0-1.0.
- Phazite Sounds by august-byrne: https://github.com/august-byrne/phazite-sounds (commit `bd71faf5035e8aa278ebfe3f4dc68804ae7bc5ca`), CC0-1.0; used only for the clap (upstream provenance per its pack/sources.json: VCSL `Claps/Clap_rr1.wav`, CC0-1.0).
- Versilian Community Sample Library (VCSL) by Versilian Studios and contributors: https://github.com/sgossner/VCSL (commit `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e`), CC0-1.0.
- Electro kit: generated procedurally by the `SYNTH` functions in `scripts/build-kits.mjs` (sine sweeps, filtered noise, square-wave metal cluster; seeded PRNG, so the output is reproducible). No third-party audio is involved.

Everything is rebuilt with `node scripts/build-kits.mjs` (needs ffmpeg; downloads are cached in `.kit-cache/`).

## Common processing

1. Stereo mixed down to mono; when several sources are listed they are summed with the weights shown (same take, time-aligned mics).
2. Leading silence trimmed (threshold -50 dB, 1 ms kept before the transient), truncated to the length shown.
3. Normalised to -4 dBFS, optional per-sound filter chain ("fx", below), then a quarter-sine (`qsin`) fade-out over the last 35% of the length (kit-specific fraction noted).
4. Peak-normalised to -1.5 dBFS, 44.1 kHz mono 16-bit.
5. Concatenated with 0.08 s of silence before each sound and encoded as a single mono MP3 (libmp3lame, 96 kbps CBR); `kit.json` holds the offsets.

## Kit `virtuosity` — Studio

Natural studio kit: overhead + spot mics balanced as recorded.

Files: `public/kits/virtuosity/kit.mp3` + `kit.json`. Sources: Virtuosity Drums, Phazite Sounds.

- **kick**: [`Samples/kickmic/kick/kickmic_kick_snoff_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snoff_vl3_rr1.flac) x0.7 + [`Samples/oh/kick/oh_kick_snoff_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/kick/oh_kick_snoff_vl3_rr1.flac) x0.3 (vd); length 0.75 s.
- **snare**: [`Samples/snaremic/snare/snaremic_snare_center_vl27.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl27.flac) x0.6 + [`Samples/oh/snare/oh_snare_center_vl27.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl27.flac) x0.4 (vd); length 0.75 s.
- **sidestick**: [`Samples/snaremic/snare/snaremic_snare_crossstick_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_crossstick_vl12.flac) x0.5 + [`Samples/oh/snare/oh_snare_crossstick_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_crossstick_vl12.flac) x0.5 (vd); length 0.6 s.
- **clap**: [`pack/Drums/Claps/Clap Studio.flac`](https://github.com/august-byrne/phazite-sounds/blob/bd71faf5035e8aa278ebfe3f4dc68804ae7bc5ca/pack/Drums/Claps/Clap%20Studio.flac) (ph); length 0.6 s.
- **hatClosed**: [`Samples/oh/hh/oh_hh_closed_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl3_rr1.flac) (vd); length 0.4 s.
- **hatPedal**: [`Samples/oh/hh/oh_hh_pedal_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_pedal_vl2_rr1.flac) (vd); length 0.4 s.
- **hatOpen**: [`Samples/oh/hh/oh_hh_open_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_open_vl3_rr1.flac) (vd); length 1 s.
- **ride**: [`Samples/oh/ride/oh_ride_ride_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_ride_vl2_rr1.flac) (vd); length 1.8 s.
- **rideBell**: [`Samples/oh/ride/oh_ride_bell_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_bell_vl2_rr1.flac) (vd); length 1.8 s.
- **crash**: [`Samples/oh/crash/oh_crash_crash_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_crash_vl2_rr1.flac) (vd); length 2.2 s.
- **crash2**: [`Samples/oh/flatride/oh_flatride_crash_vl3.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/flatride/oh_flatride_crash_vl3.flac) (vd); length 2.2 s.
- **tomHigh**: [`Samples/oh/htom/oh_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl12.flac) x0.7 + [`Samples/mid/htom/mid_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl12.flac) x0.3 (vd); length 1.1 s.
- **tomMid**: [`Samples/oh/htom/oh_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl12.flac) x0.7 + [`Samples/mid/htom/mid_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl12.flac) x0.3 (vd); length 1.2 s; pitched -3 semitones by resampling.
- **tomFloor**: [`Samples/oh/ltom/oh_ltom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ltom/oh_ltom_center_vl12.flac) x0.7 + [`Samples/mid/ltom/mid_ltom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/ltom/mid_ltom_center_vl12.flac) x0.3 (vd); length 1.2 s.
- **tambourine**: [`Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav) (vd); length 0.6 s.
- **cowbell**: [`Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav) (vd); length 0.6 s.

Notes: `tomMid` is the high-tom sample pitched down 3 semitones (the library has no mid tom); `tomFloor` uses the low tom (`ltom`); `crash2` is the flat-ride crash articulation.

## Kit `power` — Power

Rock kit: more overhead/room mic, compression + tanh saturation, low-shelf kick, long cymbals.

Files: `public/kits/power/kit.mp3` + `kit.json`. Sources: Virtuosity Drums, Phazite Sounds.

- **kick**: [`Samples/kickmic/kick/kickmic_kick_snoff_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snoff_vl4_rr1.flac) x0.5 + [`Samples/oh/kick/oh_kick_snoff_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/kick/oh_kick_snoff_vl4_rr1.flac) x0.25 + [`Samples/room/kick/room_kick_snoff_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/kick/room_kick_snoff_vl4_rr1.flac) x0.6 (vd); length 0.9 s; fx `equalizer=f=60:t=q:w=0.9:g=5,equalizer=f=350:t=q:w=1:g=-3,acompressor=threshold=-26dB:ratio=4:attack=4:release=90:makeup=4,asoftclip=type=tanh`.
- **snare**: [`Samples/snaremic/snare/snaremic_snare_center_vl30.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl30.flac) x0.5 + [`Samples/oh/snare/oh_snare_center_vl30.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl30.flac) x0.4 + [`Samples/room/snare/room_snare_center_vl30.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/snare/room_snare_center_vl30.flac) x0.8 (vd); length 1 s; fx `equalizer=f=200:t=q:w=1:g=3,equalizer=f=5000:t=q:w=1:g=2,acompressor=threshold=-24dB:ratio=4:attack=3:release=110:makeup=4,asoftclip=type=tanh`.
- **sidestick**: [`Samples/snaremic/snare/snaremic_snare_crossstick_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_crossstick_vl14.flac) x0.5 + [`Samples/oh/snare/oh_snare_crossstick_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_crossstick_vl14.flac) x0.4 + [`Samples/room/snare/room_snare_crossstick_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/snare/room_snare_crossstick_vl14.flac) x0.6 (vd); length 0.7 s; fx `acompressor=threshold=-24dB:ratio=3:attack=2:release=80:makeup=2`.
- **clap**: [`pack/Drums/Claps/Clap Studio.flac`](https://github.com/august-byrne/phazite-sounds/blob/bd71faf5035e8aa278ebfe3f4dc68804ae7bc5ca/pack/Drums/Claps/Clap%20Studio.flac) (ph); length 0.7 s.
- **hatClosed**: [`Samples/oh/hh/oh_hh_closed_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl4_rr1.flac) x0.8 + [`Samples/room/hh/room_hh_closed_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/hh/room_hh_closed_vl4_rr1.flac) x0.4 (vd); length 0.45 s.
- **hatPedal**: [`Samples/oh/hh/oh_hh_pedal_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_pedal_vl3_rr1.flac) x0.8 + [`Samples/room/hh/room_hh_pedal_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/hh/room_hh_pedal_vl3_rr1.flac) x0.4 (vd); length 0.45 s.
- **hatOpen**: [`Samples/oh/hh/oh_hh_open_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_open_vl4_rr1.flac) x0.8 + [`Samples/room/hh/room_hh_open_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/hh/room_hh_open_vl4_rr1.flac) x0.5 (vd); length 1.5 s.
- **ride**: [`Samples/oh/ride/oh_ride_ride_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_ride_vl3_rr1.flac) x0.8 + [`Samples/room/ride/room_ride_ride_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/ride/room_ride_ride_vl3_rr1.flac) x0.5 (vd); length 2.8 s.
- **rideBell**: [`Samples/oh/ride/oh_ride_bell_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_bell_vl3_rr1.flac) x0.8 + [`Samples/room/ride/room_ride_bell_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/ride/room_ride_bell_vl3_rr1.flac) x0.5 (vd); length 2.8 s.
- **crash**: [`Samples/oh/crash/oh_crash_crash_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_crash_vl3_rr1.flac) x0.8 + [`Samples/room/crash/room_crash_crash_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/crash/room_crash_crash_vl3_rr1.flac) x0.6 (vd); length 3.4 s.
- **crash2**: [`Samples/oh/crash/oh_crash_sizzle_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_sizzle_vl3_rr1.flac) x0.8 + [`Samples/room/crash/room_crash_sizzle_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/crash/room_crash_sizzle_vl3_rr1.flac) x0.6 (vd); length 3.4 s.
- **tomHigh**: [`Samples/oh/htom/oh_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl14.flac) x0.6 + [`Samples/mid/htom/mid_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl14.flac) x0.4 + [`Samples/room/htom/room_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/htom/room_htom_center_vl14.flac) x0.5 (vd); length 1.3 s; fx `equalizer=f=100:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=5:release=150:makeup=3,asoftclip=type=tanh`.
- **tomMid**: [`Samples/oh/htom/oh_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl14.flac) x0.6 + [`Samples/mid/htom/mid_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl14.flac) x0.4 + [`Samples/room/htom/room_htom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/htom/room_htom_center_vl14.flac) x0.5 (vd); length 1.4 s; pitched -3 semitones by resampling; fx `equalizer=f=100:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=5:release=150:makeup=3,asoftclip=type=tanh`.
- **tomFloor**: [`Samples/oh/ltom/oh_ltom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ltom/oh_ltom_center_vl14.flac) x0.6 + [`Samples/mid/ltom/mid_ltom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/ltom/mid_ltom_center_vl14.flac) x0.4 + [`Samples/room/ltom/room_ltom_center_vl14.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/room/ltom/room_ltom_center_vl14.flac) x0.5 (vd); length 1.5 s; fx `equalizer=f=100:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=5:release=150:makeup=3,asoftclip=type=tanh`.
- **tambourine**: [`Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav) (vd); length 0.6 s.
- **cowbell**: [`Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav) (vd); length 0.6 s.

Notes: `tomMid` is the high tom pitched down 3 semitones; `crash2` is the crash "sizzle" articulation. The library has no spot mic for hats/cymbals, so those use the overhead + room mics.

## Kit `tight` — Tight

Dry funk/pop kit: close mics, short fade tails, crisp hats.

Files: `public/kits/tight/kit.mp3` + `kit.json`. Sources: Virtuosity Drums, Phazite Sounds.

- **kick**: [`Samples/kickmic/kick/kickmic_kick_snoff_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snoff_vl3_rr1.flac) (vd); length 0.4 s, fade 55.00000000000001%; fx `highpass=f=35,equalizer=f=3500:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=3:release=60:makeup=2`.
- **snare**: [`Samples/snaremic/snare/snaremic_snare_center_vl27.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_center_vl27.flac) x0.9 + [`Samples/oh/snare/oh_snare_center_vl27.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl27.flac) x0.1 (vd); length 0.38 s, fade 55.00000000000001%; fx `highpass=f=90,equalizer=f=5500:t=q:w=1:g=3`.
- **sidestick**: [`Samples/snaremic/snare/snaremic_snare_crossstick_vl13.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_crossstick_vl13.flac) (vd); length 0.3 s, fade 50%; fx `highpass=f=150,equalizer=f=2500:t=q:w=1:g=3`.
- **clap**: [`pack/Drums/Claps/Clap Studio.flac`](https://github.com/august-byrne/phazite-sounds/blob/bd71faf5035e8aa278ebfe3f4dc68804ae7bc5ca/pack/Drums/Claps/Clap%20Studio.flac) (ph); length 0.4 s, fade 50%.
- **hatClosed**: [`Samples/oh/hh/oh_hh_closed_vl4_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl4_rr1.flac) (vd); length 0.18 s, fade 50%; fx `highpass=f=500,treble=g=4:f=7000`.
- **hatPedal**: [`Samples/oh/hh/oh_hh_pedal_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_pedal_vl2_rr1.flac) (vd); length 0.15 s, fade 50%; fx `highpass=f=500,treble=g=4:f=7000`.
- **hatOpen**: [`Samples/oh/hh/oh_hh_open_vl3_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_open_vl3_rr1.flac) (vd); length 0.55 s, fade 60%; fx `highpass=f=500,treble=g=4:f=7000`.
- **ride**: [`Samples/oh/ride/oh_ride_ride_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_ride_vl2_rr1.flac) (vd); length 0.95 s, fade 60%; fx `highpass=f=300`.
- **rideBell**: [`Samples/oh/ride/oh_ride_bell_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ride/oh_ride_bell_vl2_rr1.flac) (vd); length 0.9 s, fade 60%; fx `highpass=f=300`.
- **crash**: [`Samples/oh/crash/oh_crash_crash_vl2_rr1.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_crash_vl2_rr1.flac) (vd); length 1.1 s, fade 65%; fx `highpass=f=300`.
- **crash2**: [`Samples/oh/flatride/oh_flatride_crash_vl3.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/flatride/oh_flatride_crash_vl3.flac) (vd); length 0.9 s, fade 65%; fx `highpass=f=300`.
- **tomHigh**: [`Samples/mid/htom/mid_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl12.flac) (vd); length 0.55 s, fade 55.00000000000001%; fx `equalizer=f=4000:t=q:w=1:g=2`.
- **tomMid**: [`Samples/mid/htom/mid_htom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/htom/mid_htom_center_vl12.flac) (vd); length 0.6 s, fade 55.00000000000001%; pitched -3 semitones by resampling; fx `equalizer=f=4000:t=q:w=1:g=2`.
- **tomFloor**: [`Samples/mid/ltom/mid_ltom_center_vl12.flac`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/mid/ltom/mid_ltom_center_vl12.flac) (vd); length 0.7 s, fade 55.00000000000001%; fx `equalizer=f=4000:t=q:w=1:g=2`.
- **tambourine**: [`Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/tambourine/Tamb1_Shake_rr1_Overhead.wav) (vd); length 0.4 s, fade 50%.
- **cowbell**: [`Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav`](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/perc/oh/cowbell/Cowbell1_Normal_v2_rr1_Overhead.wav) (vd); length 0.4 s, fade 50%.

Notes: `tomMid` is the high tom pitched down 3 semitones; `crash2` is the flat-ride crash. The library has no spot mic for hats/cymbals, so those use the overhead mics.

## Kit `perc` — Percussion

Hand percussion for acoustic/folk strumming (cajon, congas, bongo, shakers, tambourine).

Files: `public/kits/perc/kit.mp3` + `kit.json`. Sources: Versilian Community Sample Library (VCSL).

- **kick**: [`Idiophones/Struck Idiophones/Cajon/Cajon_hit2_f_rr1.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Cajon/Cajon_hit2_f_rr1.wav) (vc); length 0.6 s; fx `equalizer=f=70:t=q:w=1:g=3`.
- **snare**: [`Idiophones/Struck Idiophones/Cajon/Cajon_hit1_fff_rr1.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Cajon/Cajon_hit1_fff_rr1.wav) (vc); length 0.5 s.
- **sidestick**: [`Idiophones/Struck Idiophones/Claves/Claves2_Hit_v2_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Claves/Claves2_Hit_v2_rr1_Mid.wav) (vc); length 0.3 s.
- **clap**: [`Idiophones/Struck Idiophones/Claps/Clap_rr1.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Claps/Clap_rr1.wav) (vc); length 0.5 s.
- **hatClosed**: [`Idiophones/Struck Idiophones/Shaker, Small/Mid_ShakerDouble_Down_rr1.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Shaker%2C%20Small/Mid_ShakerDouble_Down_rr1.wav) (vc); length 0.22 s, fade 50%.
- **hatPedal**: [`Idiophones/Struck Idiophones/Cabasa/Cabasa1_Hit_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Cabasa/Cabasa1_Hit_rr1_Mid.wav) (vc); length 0.2 s, fade 50%.
- **hatOpen**: [`Idiophones/Struck Idiophones/Shaker, Large/LShaker_Shake1D_rr2_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Shaker%2C%20Large/LShaker_Shake1D_rr2_Mid.wav) (vc); length 0.8 s.
- **ride**: [`Idiophones/Struck Idiophones/Shaker, Small/Mid_Shaker_Roll_Fast_rr1.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Shaker%2C%20Small/Mid_Shaker_Roll_Fast_rr1.wav) (vc); length 1.4 s.
- **rideBell**: [`Idiophones/Struck Idiophones/Triangles/Triangle1_Hit_v2_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Triangles/Triangle1_Hit_v2_rr1_Mid.wav) (vc); length 1.8 s.
- **crash**: [`Idiophones/Struck Idiophones/Tambourine 1/Tamb1_Shake_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tambourine%201/Tamb1_Shake_rr1_Mid.wav) (vc); length 1.6 s.
- **crash2**: [`Idiophones/Struck Idiophones/Tambourine 1/Tamb1_Roll_v3_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tambourine%201/Tamb1_Roll_v3_rr1_Mid.wav) (vc); length 1.8 s.
- **tomHigh**: [`Membranophones/Struck Membranophones/Bongos/BongoH_Hit1_v2_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Bongos/BongoH_Hit1_v2_rr1_Mid.wav) (vc); length 0.6 s.
- **tomMid**: [`Membranophones/Struck Membranophones/Conga/Quinto_HitN_v2_rr1_Sum.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Conga/Quinto_HitN_v2_rr1_Sum.wav) (vc); length 0.8 s.
- **tomFloor**: [`Membranophones/Struck Membranophones/Conga/Tumba_HitN_v3_rr1_Sum.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Conga/Tumba_HitN_v3_rr1_Sum.wav) (vc); length 0.9 s.
- **tambourine**: [`Idiophones/Struck Idiophones/Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tambourine%201/Tamb1_Hit_v2_rr1_Mid.wav) (vc); length 0.5 s.
- **cowbell**: [`Idiophones/Struck Idiophones/Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav`](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav) (vc); length 0.6 s.

Notes: VCSL has no kick/snare drums; cajon (`hit2` bass tone as kick, `hit1` slap as snare) stands in. Hat slots are shakers/cabasa, ride is a shaker roll, rideBell is a triangle, crash/crash2 are tambourine shake/roll, toms are bongo/quinto/tumba.

## Kit `electro` — Electro

808-style drum machine, synthesized offline by scripts/build-kits.mjs.

Files: `public/kits/electro/kit.mp3` + `kit.json`. Sources: own synthesis.

- **kick**: synthesized (`SYNTH.kick`); length 0.9 s, fade 30%.
- **snare**: synthesized (`SYNTH.snare`); length 0.5 s, fade 30%.
- **sidestick**: synthesized (`SYNTH.sidestick`); length 0.2 s, fade 30%.
- **clap**: synthesized (`SYNTH.clap`); length 0.45 s, fade 30%.
- **hatClosed**: synthesized (`SYNTH.hatClosed`); length 0.12 s, fade 30%.
- **hatPedal**: synthesized (`SYNTH.hatPedal`); length 0.08 s, fade 30%.
- **hatOpen**: synthesized (`SYNTH.hatOpen`); length 0.45 s, fade 30%.
- **ride**: synthesized (`SYNTH.ride`); length 1.4 s, fade 30%.
- **rideBell**: synthesized (`SYNTH.rideBell`); length 1.2 s, fade 30%.
- **crash**: synthesized (`SYNTH.crash`); length 1.6 s, fade 30%.
- **crash2**: synthesized (`SYNTH.crash2`); length 1 s, fade 30%.
- **tomHigh**: synthesized (`SYNTH.tomHigh`); length 0.6 s, fade 30%.
- **tomMid**: synthesized (`SYNTH.tomMid`); length 0.7 s, fade 30%.
- **tomFloor**: synthesized (`SYNTH.tomFloor`); length 0.85 s, fade 30%.
- **tambourine**: synthesized (`SYNTH.tambourine`); length 0.3 s, fade 30%.
- **cowbell**: synthesized (`SYNTH.cowbell`); length 0.35 s, fade 30%.
