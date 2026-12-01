#!/usr/bin/env node
// Rebuilds ALL Pocket Drummer kits (audio sprites) from pinned CC0 sources or our own synthesis.
//   node scripts/build-kits.mjs                build everything + verify
//   node scripts/build-kits.mjs power perc     build only the named kits (index/licenses still cover all)
//   node scripts/build-kits.mjs --verify       only verify the existing public/kits/*
// Needs /usr/bin/ffmpeg + ffprobe, Node 18+. Downloads are cached in .kit-cache/.
//
// Sources (all CC0-1.0), pinned to commit SHAs:
//   vd  Virtuosity Drums (Versilian Studios)  - recorded drum kit, several mics
//   ph  Phazite Sounds (august-byrne)         - clap only (Studio/Power/Tight)
//   vc  VCSL, Versilian Community Sample Lib  - hand percussion for the `perc` kit
//   synth: our own offline synthesis below    - `electro` kit
// Sprite format: 44.1 kHz mono MP3, each sound preceded by 0.08 s of silence, offsets in kit.json.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.kit-cache');
const KITS_DIR = path.join(ROOT, 'public/kits');
const SR = 44100;
const LEAD_IN = 0.08;
const PEAK_DB = -1.5; // headroom for MP3 inter-sample overshoot
const MP3_KBPS = 96;
const FFMPEG = '/usr/bin/ffmpeg';
const FFPROBE = '/usr/bin/ffprobe';

const REPOS = {
  vd: { owner: 'sfzinstruments', repo: 'virtuosity_drums', sha: '9f04cf9a734527edfbb0a4eee1f674e45bbf71bc',
    name: 'Virtuosity Drums', author: 'Versilian Studios' },
  ph: { owner: 'august-byrne', repo: 'phazite-sounds', sha: 'bd71faf5035e8aa278ebfe3f4dc68804ae7bc5ca',
    name: 'Phazite Sounds', author: 'august-byrne' },
  vc: { owner: 'sgossner', repo: 'VCSL', sha: 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e',
    name: 'Versilian Community Sample Library (VCSL)', author: 'Versilian Studios and contributors' },
};

const REQUIRED = ['kick', 'snare', 'hatClosed', 'hatOpen', 'hatPedal', 'ride', 'rideBell', 'crash', 'tomHigh', 'tomMid', 'tomFloor', 'sidestick'];
const ALL_SLOTS = [...REQUIRED, 'clap', 'crash2', 'tambourine', 'cowbell'];

// ---- source helpers ---------------------------------------------------------------------
const vd = (mic, group, name, w = 1) => ['vd', `Samples/${mic}/${group}/${mic}_${group}_${name}.flac`, w];
const vdPerc = (inst, file) => ['vd', `Samples/perc/oh/${inst}/${file}`, 1];
const vcs = (p, w = 1) => ['vc', `${p}`, w];
const ID = 'Idiophones/Struck Idiophones/', ME = 'Membranophones/Struck Membranophones/';
const syn = (name, w = 1) => ['synth', name, w];
const PH_CLAP = ['ph', 'pack/Drums/Claps/Clap Studio.flac', 1];

// A sound: id, len (s kept), gain (runtime balance), src [[repo,path,weight]...], pitch (semitones),
// fx (ffmpeg audio filter chain applied to a -4 dB-normalised signal), fade (fraction of len, default .35).

// ---- Kit: Studio (virtuosity) - unchanged recipe -----------------------------------------
const TOM_H = (mics) => mics;
const studio = [
  { id: 'kick', len: 0.75, gain: 0.85, src: [vd('kickmic', 'kick', 'snoff_vl3_rr1', 0.7), vd('oh', 'kick', 'snoff_vl3_rr1', 0.3)] },
  { id: 'snare', len: 0.75, gain: 1.0, src: [vd('snaremic', 'snare', 'center_vl27', 0.6), vd('oh', 'snare', 'center_vl27', 0.4)] },
  { id: 'sidestick', len: 0.6, gain: 0.7, src: [vd('snaremic', 'snare', 'crossstick_vl12', 0.5), vd('oh', 'snare', 'crossstick_vl12', 0.5)] },
  { id: 'clap', len: 0.6, gain: 0.75, src: [PH_CLAP] },
  { id: 'hatClosed', len: 0.4, gain: 0.6, src: [vd('oh', 'hh', 'closed_vl3_rr1')] },
  { id: 'hatPedal', len: 0.4, gain: 0.3, src: [vd('oh', 'hh', 'pedal_vl2_rr1')] },
  { id: 'hatOpen', len: 1.0, gain: 0.5, src: [vd('oh', 'hh', 'open_vl3_rr1')] },
  { id: 'ride', len: 1.8, gain: 0.6, src: [vd('oh', 'ride', 'ride_vl2_rr1')] },
  { id: 'rideBell', len: 1.8, gain: 0.5, src: [vd('oh', 'ride', 'bell_vl2_rr1')] },
  { id: 'crash', len: 2.2, gain: 0.55, src: [vd('oh', 'crash', 'crash_vl2_rr1')] },
  { id: 'crash2', len: 2.2, gain: 0.55, src: [vd('oh', 'flatride', 'crash_vl3')] },
  { id: 'tomHigh', len: 1.1, gain: 0.6, src: [vd('oh', 'htom', 'center_vl12', 0.7), vd('mid', 'htom', 'center_vl12', 0.3)] },
  // No mid tom in the library: high tom pitched down 3 semitones.
  { id: 'tomMid', len: 1.2, gain: 0.6, pitch: -3, src: [vd('oh', 'htom', 'center_vl12', 0.7), vd('mid', 'htom', 'center_vl12', 0.3)] },
  // No floor tom in the library: low tom (ltom) center.
  { id: 'tomFloor', len: 1.2, gain: 0.55, src: [vd('oh', 'ltom', 'center_vl12', 0.7), vd('mid', 'ltom', 'center_vl12', 0.3)] },
  { id: 'tambourine', len: 0.6, gain: 0.4, src: [vdPerc('tambourine', 'Tamb1_Shake_rr1_Overhead.wav')] },
  { id: 'cowbell', len: 0.6, gain: 0.4, src: [vdPerc('cowbell', 'Cowbell1_Normal_v2_rr1_Overhead.wav')] },
];

// ---- Kit: Power (rock) -------------------------------------------------------------------
// More overhead + room mic, low-shelf on the kick, compression + gentle tanh saturation, long cymbals.
const SAT = 'asoftclip=type=tanh';
const powerKick = 'equalizer=f=60:t=q:w=0.9:g=5,equalizer=f=350:t=q:w=1:g=-3,acompressor=threshold=-26dB:ratio=4:attack=4:release=90:makeup=4,' + SAT;
const powerSnare = 'equalizer=f=200:t=q:w=1:g=3,equalizer=f=5000:t=q:w=1:g=2,acompressor=threshold=-24dB:ratio=4:attack=3:release=110:makeup=4,' + SAT;
const powerTom = 'equalizer=f=100:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=5:release=150:makeup=3,' + SAT;
const power = [
  { id: 'kick', len: 0.9, gain: 0.9, fx: powerKick,
    src: [vd('kickmic', 'kick', 'snoff_vl4_rr1', 0.5), vd('oh', 'kick', 'snoff_vl4_rr1', 0.25), vd('room', 'kick', 'snoff_vl4_rr1', 0.6)] },
  { id: 'snare', len: 1.0, gain: 1.0, fx: powerSnare,
    src: [vd('snaremic', 'snare', 'center_vl30', 0.5), vd('oh', 'snare', 'center_vl30', 0.4), vd('room', 'snare', 'center_vl30', 0.8)] },
  { id: 'sidestick', len: 0.7, gain: 0.7, fx: 'acompressor=threshold=-24dB:ratio=3:attack=2:release=80:makeup=2',
    src: [vd('snaremic', 'snare', 'crossstick_vl14', 0.5), vd('oh', 'snare', 'crossstick_vl14', 0.4), vd('room', 'snare', 'crossstick_vl14', 0.6)] },
  { id: 'clap', len: 0.7, gain: 0.75, src: [PH_CLAP] },
  { id: 'hatClosed', len: 0.45, gain: 0.55, src: [vd('oh', 'hh', 'closed_vl4_rr1', 0.8), vd('room', 'hh', 'closed_vl4_rr1', 0.4)] },
  { id: 'hatPedal', len: 0.45, gain: 0.3, src: [vd('oh', 'hh', 'pedal_vl3_rr1', 0.8), vd('room', 'hh', 'pedal_vl3_rr1', 0.4)] },
  { id: 'hatOpen', len: 1.5, gain: 0.5, src: [vd('oh', 'hh', 'open_vl4_rr1', 0.8), vd('room', 'hh', 'open_vl4_rr1', 0.5)] },
  { id: 'ride', len: 2.8, gain: 0.55, src: [vd('oh', 'ride', 'ride_vl3_rr1', 0.8), vd('room', 'ride', 'ride_vl3_rr1', 0.5)] },
  { id: 'rideBell', len: 2.8, gain: 0.5, src: [vd('oh', 'ride', 'bell_vl3_rr1', 0.8), vd('room', 'ride', 'bell_vl3_rr1', 0.5)] },
  { id: 'crash', len: 3.4, gain: 0.55, src: [vd('oh', 'crash', 'crash_vl3_rr1', 0.8), vd('room', 'crash', 'crash_vl3_rr1', 0.6)] },
  { id: 'crash2', len: 3.4, gain: 0.55, src: [vd('oh', 'crash', 'sizzle_vl3_rr1', 0.8), vd('room', 'crash', 'sizzle_vl3_rr1', 0.6)] },
  { id: 'tomHigh', len: 1.3, gain: 0.65, fx: powerTom,
    src: [vd('oh', 'htom', 'center_vl14', 0.6), vd('mid', 'htom', 'center_vl14', 0.4), vd('room', 'htom', 'center_vl14', 0.5)] },
  { id: 'tomMid', len: 1.4, gain: 0.65, pitch: -3, fx: powerTom,
    src: [vd('oh', 'htom', 'center_vl14', 0.6), vd('mid', 'htom', 'center_vl14', 0.4), vd('room', 'htom', 'center_vl14', 0.5)] },
  { id: 'tomFloor', len: 1.5, gain: 0.6, fx: powerTom,
    src: [vd('oh', 'ltom', 'center_vl14', 0.6), vd('mid', 'ltom', 'center_vl14', 0.4), vd('room', 'ltom', 'center_vl14', 0.5)] },
  { id: 'tambourine', len: 0.6, gain: 0.4, src: [vdPerc('tambourine', 'Tamb1_Shake_rr1_Overhead.wav')] },
  { id: 'cowbell', len: 0.6, gain: 0.4, src: [vdPerc('cowbell', 'Cowbell1_Normal_v2_rr1_Overhead.wav')] },
];

// ---- Kit: Tight (dry funk/pop) -------------------------------------------------------------
// Close mics (kick / snare spot mics, mid-tom mic), no room; short decays; crisp hats via HF lift.
const tightHat = 'highpass=f=500,treble=g=4:f=7000';
const tight = [
  { id: 'kick', len: 0.4, gain: 0.85, fade: 0.55, fx: 'highpass=f=35,equalizer=f=3500:t=q:w=1:g=3,acompressor=threshold=-24dB:ratio=3:attack=3:release=60:makeup=2',
    src: [vd('kickmic', 'kick', 'snoff_vl3_rr1')] },
  { id: 'snare', len: 0.38, gain: 1.0, fade: 0.55, fx: 'highpass=f=90,equalizer=f=5500:t=q:w=1:g=3',
    src: [vd('snaremic', 'snare', 'center_vl27', 0.9), vd('oh', 'snare', 'center_vl27', 0.1)] },
  { id: 'sidestick', len: 0.3, gain: 0.8, fade: 0.5, fx: 'highpass=f=150,equalizer=f=2500:t=q:w=1:g=3',
    src: [vd('snaremic', 'snare', 'crossstick_vl13')] },
  { id: 'clap', len: 0.4, gain: 0.75, fade: 0.5, src: [PH_CLAP] },
  { id: 'hatClosed', len: 0.18, gain: 0.6, fade: 0.5, fx: tightHat, src: [vd('oh', 'hh', 'closed_vl4_rr1')] },
  { id: 'hatPedal', len: 0.15, gain: 0.35, fade: 0.5, fx: tightHat, src: [vd('oh', 'hh', 'pedal_vl2_rr1')] },
  { id: 'hatOpen', len: 0.55, gain: 0.5, fade: 0.6, fx: tightHat, src: [vd('oh', 'hh', 'open_vl3_rr1')] },
  { id: 'ride', len: 0.95, gain: 0.55, fade: 0.6, fx: 'highpass=f=300', src: [vd('oh', 'ride', 'ride_vl2_rr1')] },
  { id: 'rideBell', len: 0.9, gain: 0.5, fade: 0.6, fx: 'highpass=f=300', src: [vd('oh', 'ride', 'bell_vl2_rr1')] },
  { id: 'crash', len: 1.1, gain: 0.55, fade: 0.65, fx: 'highpass=f=300', src: [vd('oh', 'crash', 'crash_vl2_rr1')] },
  { id: 'crash2', len: 0.9, gain: 0.55, fade: 0.65, fx: 'highpass=f=300', src: [vd('oh', 'flatride', 'crash_vl3')] },
  { id: 'tomHigh', len: 0.55, gain: 0.65, fade: 0.55, fx: 'equalizer=f=4000:t=q:w=1:g=2', src: [vd('mid', 'htom', 'center_vl12')] },
  { id: 'tomMid', len: 0.6, gain: 0.65, fade: 0.55, pitch: -3, fx: 'equalizer=f=4000:t=q:w=1:g=2', src: [vd('mid', 'htom', 'center_vl12')] },
  { id: 'tomFloor', len: 0.7, gain: 0.6, fade: 0.55, fx: 'equalizer=f=4000:t=q:w=1:g=2', src: [vd('mid', 'ltom', 'center_vl12')] },
  { id: 'tambourine', len: 0.4, gain: 0.4, fade: 0.5, src: [vdPerc('tambourine', 'Tamb1_Shake_rr1_Overhead.wav')] },
  { id: 'cowbell', len: 0.4, gain: 0.4, fade: 0.5, src: [vdPerc('cowbell', 'Cowbell1_Normal_v2_rr1_Overhead.wav')] },
];

// ---- Kit: Percussion (VCSL hand percussion) ---------------------------------------------
const perc = [
  { id: 'kick', len: 0.6, gain: 0.9, fx: 'equalizer=f=70:t=q:w=1:g=3', src: [vcs(ID + 'Cajon/Cajon_hit2_f_rr1.wav')] },
  { id: 'snare', len: 0.5, gain: 0.9, src: [vcs(ID + 'Cajon/Cajon_hit1_fff_rr1.wav')] },
  { id: 'sidestick', len: 0.3, gain: 0.8, src: [vcs(ID + 'Claves/Claves2_Hit_v2_rr1_Mid.wav')] },
  { id: 'clap', len: 0.5, gain: 0.75, src: [vcs(ID + 'Claps/Clap_rr1.wav')] },
  { id: 'hatClosed', len: 0.22, gain: 0.55, fade: 0.5, src: [vcs(ID + 'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav')] },
  { id: 'hatPedal', len: 0.2, gain: 0.35, fade: 0.5, src: [vcs(ID + 'Cabasa/Cabasa1_Hit_rr1_Mid.wav')] },
  { id: 'hatOpen', len: 0.8, gain: 0.5, src: [vcs(ID + 'Shaker, Large/LShaker_Shake1D_rr2_Mid.wav')] },
  { id: 'ride', len: 1.4, gain: 0.5, src: [vcs(ID + 'Shaker, Small/Mid_Shaker_Roll_Fast_rr1.wav')] },
  { id: 'rideBell', len: 1.8, gain: 0.45, src: [vcs(ID + 'Triangles/Triangle1_Hit_v2_rr1_Mid.wav')] },
  { id: 'crash', len: 1.6, gain: 0.55, src: [vcs(ID + 'Tambourine 1/Tamb1_Shake_rr1_Mid.wav')] },
  { id: 'crash2', len: 1.8, gain: 0.5, src: [vcs(ID + 'Tambourine 1/Tamb1_Roll_v3_rr1_Mid.wav')] },
  { id: 'tomHigh', len: 0.6, gain: 0.7, src: [vcs(ME + 'Bongos/BongoH_Hit1_v2_rr1_Mid.wav')] },
  { id: 'tomMid', len: 0.8, gain: 0.7, src: [vcs(ME + 'Conga/Quinto_HitN_v2_rr1_Sum.wav')] },
  { id: 'tomFloor', len: 0.9, gain: 0.7, src: [vcs(ME + 'Conga/Tumba_HitN_v3_rr1_Sum.wav')] },
  { id: 'tambourine', len: 0.5, gain: 0.45, src: [vcs(ID + 'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav')] },
  { id: 'cowbell', len: 0.6, gain: 0.4, src: [vcs(ID + 'Cowbells/Cowbell1_Normal_v3_rr1_Mid.wav')] },
];

// ---- Kit: Electro (own synthesis, see SYNTH below) -----------------------------------------
const electro = [
  ['kick', 0.9, 0.9], ['snare', 0.5, 0.95], ['sidestick', 0.2, 0.7], ['clap', 0.45, 0.8],
  ['hatClosed', 0.12, 0.55], ['hatPedal', 0.08, 0.35], ['hatOpen', 0.45, 0.5],
  ['ride', 1.4, 0.45], ['rideBell', 1.2, 0.45], ['crash', 1.6, 0.5], ['crash2', 1.0, 0.5],
  ['tomHigh', 0.6, 0.7], ['tomMid', 0.7, 0.7], ['tomFloor', 0.85, 0.7],
  ['tambourine', 0.3, 0.4], ['cowbell', 0.35, 0.45],
].map(([id, len, gain]) => ({ id, len, gain, src: [syn(id)], fade: 0.3 }));

const KITS = [
  { id: 'virtuosity', name: 'Studio', sounds: studio, repos: ['vd', 'ph'], notes: 'Natural studio kit: overhead + spot mics balanced as recorded.' },
  { id: 'power', name: 'Power', sounds: power, repos: ['vd', 'ph'], notes: 'Rock kit: more overhead/room mic, compression + tanh saturation, low-shelf kick, long cymbals.' },
  { id: 'tight', name: 'Tight', sounds: tight, repos: ['vd', 'ph'], notes: 'Dry funk/pop kit: close mics, short fade tails, crisp hats.' },
  { id: 'perc', name: 'Percussion', sounds: perc, repos: ['vc'], notes: 'Hand percussion for acoustic/folk strumming (cajon, congas, bongo, shakers, tambourine).' },
  { id: 'electro', name: 'Electro', sounds: electro, repos: [], synth: true, notes: '808-style drum machine, synthesized offline by scripts/build-kits.mjs.' },
];

// ---- Synthesis (electro) -----------------------------------------------------------------------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;
const buf = (sec) => new Float32Array(Math.round(sec * SR));
const noiseSrc = (seed) => { const r = mulberry32(seed); return () => r() * 2 - 1; };
/** One-pole filters (in place). */
function hp1(x, fc) { const a = Math.exp(-TAU * fc / SR); let y = 0, px = 0; for (let i = 0; i < x.length; i++) { y = a * (y + x[i] - px); px = x[i]; x[i] = y; } return x; }
function lp1(x, fc) { const a = Math.exp(-TAU * fc / SR); let y = 0; for (let i = 0; i < x.length; i++) { y = (1 - a) * x[i] + a * y; x[i] = y; } return x; }
/** RBJ band-pass (constant 0 dB peak). */
function bp(x, f0, q) { const w = TAU * f0 / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const y = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y; } return x; }
const env = (i, tau) => Math.exp(-i / SR / tau);
const sq = (ph) => (ph % 1 < 0.5 ? 1 : -1);
function sweep(x, f0, f1, tauP, tauA, drive = 1, amp = 1) { let ph = 0; for (let i = 0; i < x.length; i++) { const f = f1 + (f0 - f1) * env(i, tauP); ph += f / SR; x[i] += amp * Math.tanh(drive * Math.sin(TAU * ph)) * env(i, tauA); } return x; }
function metal(x, freqs, tau, amp = 1) { const ph = freqs.map(() => 0); for (let i = 0; i < x.length; i++) { let s = 0; for (let k = 0; k < freqs.length; k++) { ph[k] += freqs[k] / SR; s += sq(ph[k]); } x[i] += amp * s / freqs.length * env(i, tau); } return x; }
const HAT = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0].map((f) => f * 2.4);
const mix = (a, b, g = 1) => { for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i] * g; return a; };

const SYNTH = {
  kick: () => { const x = buf(0.9); sweep(x, 170, 44, 0.035, 0.38, 1.6); const n = noiseSrc(1); for (let i = 0; i < 300; i++) x[i] += n() * 0.25 * env(i, 0.002); return x; },
  snare: () => { const x = buf(0.5); sweep(x, 260, 175, 0.03, 0.09, 1, 0.7); sweep(x, 390, 330, 0.03, 0.06, 1, 0.35); const n = noiseSrc(2); const z = buf(0.5); for (let i = 0; i < z.length; i++) z[i] = n() * env(i, 0.11); hp1(z, 1200); bp(z, 4500, 0.5); return mix(x, z, 1.4); },
  sidestick: () => { const x = buf(0.2); sweep(x, 520, 480, 1, 0.02, 1, 0.6); sweep(x, 1130, 1100, 1, 0.012, 1, 0.4); const n = noiseSrc(3); const z = buf(0.2); for (let i = 0; i < z.length; i++) z[i] = n() * env(i, 0.006); bp(z, 2500, 1.2); return mix(x, z, 1.0); },
  clap: () => { const n = noiseSrc(4); const x = buf(0.45); const hits = [0, 0.011, 0.023, 0.036]; for (const h of hits) { const o = Math.round(h * SR); for (let i = o; i < x.length; i++) x[i] += n() * env(i - o, h === 0.036 ? 0.09 : 0.006); } bp(x, 1300, 0.9); return x; },
  hatClosed: () => { const x = buf(0.12); metal(x, HAT, 0.022); hp1(x, 7000); return x; },
  hatPedal: () => { const x = buf(0.08); metal(x, HAT, 0.012); hp1(x, 5500); lp1(x, 9000); return x; },
  hatOpen: () => { const x = buf(0.45); metal(x, HAT, 0.14); hp1(x, 6500); return x; },
  ride: () => { const x = buf(1.4); metal(x, HAT.map((f) => f * 0.62), 0.45); hp1(x, 3000); return x; },
  rideBell: () => { const x = buf(1.2); for (const [f, a, t] of [[1020, 1, 0.5], [1580, 0.6, 0.35], [2350, 0.4, 0.25], [3130, 0.3, 0.15]]) sweep(x, f, f, 1, t, 1, a); const n = noiseSrc(5); for (let i = 0; i < 400; i++) x[i] += n() * 0.3 * env(i, 0.003); return x; },
  crash: () => { const x = buf(1.6); metal(x, HAT.map((f) => f * 0.85), 0.55, 0.7); const n = noiseSrc(6); const z = buf(1.6); for (let i = 0; i < z.length; i++) z[i] = n() * env(i, 0.5); hp1(z, 4000); mix(x, z, 0.8); hp1(x, 2500); return x; },
  crash2: () => { const x = buf(1.0); metal(x, HAT.map((f) => f * 1.1), 0.28, 0.7); const n = noiseSrc(7); const z = buf(1.0); for (let i = 0; i < z.length; i++) z[i] = n() * env(i, 0.25); hp1(z, 5500); mix(x, z, 0.8); hp1(x, 4000); return x; },
  tomHigh: () => { const x = buf(0.6); sweep(x, 330, 200, 0.05, 0.22, 1.2); return x; },
  tomMid: () => { const x = buf(0.7); sweep(x, 240, 140, 0.06, 0.28, 1.2); return x; },
  tomFloor: () => { const x = buf(0.85); sweep(x, 170, 95, 0.07, 0.35, 1.3); return x; },
  tambourine: () => { const n = noiseSrc(8); const x = buf(0.3); for (let i = 0; i < x.length; i++) x[i] = n() * env(i, 0.07) * (0.6 + 0.4 * Math.sin(TAU * 38 * i / SR)); hp1(x, 6000); bp(x, 9000, 0.5); return x; },
  cowbell: () => { const x = buf(0.35); let p1 = 0, p2 = 0; for (let i = 0; i < x.length; i++) { p1 += 540 / SR; p2 += 800 / SR; x[i] = (sq(p1) + sq(p2)) * (env(i, 0.015) * 0.6 + env(i, 0.09) * 0.4); } bp(x, 760, 1.4); return x; },
};

function writeWavF32(file, x) {
  const h = Buffer.alloc(44), n = x.length * 4;
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  fs.writeFileSync(file, Buffer.concat([h, Buffer.from(x.buffer, x.byteOffset, n)]));
}

// ---- helpers ---------------------------------------------------------------------------
const log = (...a) => console.log(...a);
const mkdir = (d) => fs.mkdirSync(d, { recursive: true });
const ff = (args) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
const rawUrl = (key, p) => `https://raw.githubusercontent.com/${REPOS[key].owner}/${REPOS[key].repo}/${REPOS[key].sha}/${enc(p)}`;
const blobUrl = (key, p) => `https://github.com/${REPOS[key].owner}/${REPOS[key].repo}/blob/${REPOS[key].sha}/${enc(p)}`;

async function download(url, dest) {
  if (fs.existsSync(dest)) return;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  mkdir(path.dirname(dest));
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}

function readWav(file) {
  const b = fs.readFileSync(file);
  let pos = 12, fmt = null;
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4);
    let size = b.readUInt32LE(pos + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(pos + 10), sampleRate: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) };
    if (id === 'data') { size = Math.min(size, b.length - pos - 8); return { ...fmt, data: b.subarray(pos + 8, pos + 8 + size) }; }
    pos += 8 + size + (size & 1);
  }
  throw new Error(`no data chunk in ${file}`);
}

function writeWav(file, pcm16Mono) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm16Mono.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm16Mono.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm16Mono]));
}

function peakDb(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr);
  if (!m) throw new Error('volumedetect failed for ' + file);
  return parseFloat(m[1]);
}

const srcFile = (key, p) => key === 'synth' ? path.join(CACHE, 'synth', `${p}.wav`) : path.join(CACHE, 'src', key, p);

async function fetchSources(kit) {
  for (const s of kit.sounds) for (const [key, p] of s.src) {
    if (key === 'synth') {
      mkdir(path.join(CACHE, 'synth'));
      writeWavF32(srcFile(key, p), SYNTH[p]());
    } else await download(rawUrl(key, p), srcFile(key, p));
  }
}

function processSound(kitId, s) {
  const dir = path.join(CACHE, 'processed', kitId); mkdir(dir);
  const inputs = s.src.flatMap(([key, p]) => ['-i', srcFile(key, p)]);
  const n = s.src.length;
  const chains = s.src.map(([, , w], i) => `[${i}:a]aformat=channel_layouts=mono,aresample=${SR},volume=${w}[a${i}]`);
  const mixer = n > 1 ? `${s.src.map((_, i) => `[a${i}]`).join('')}amix=inputs=${n}:normalize=0:duration=longest[m]` : '[a0]anull[m]';
  const pitch = s.pitch ? `asetrate=${Math.round(SR * 2 ** (s.pitch / 12))},aresample=${SR}` : 'anull';
  // Pass 1: mix, pitch, trim leading silence and cut to length (float).
  const t1 = path.join(dir, `${s.id}.p1.wav`);
  ff([...inputs, '-filter_complex', [...chains, mixer, `[m]${pitch},silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.001,atrim=end=${s.len}[o]`].join(';'),
    '-map', '[o]', '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_f32le', t1]);
  // Pass 2: normalise to -4 dBFS so dynamics fx behave identically across sources, fx, then fade.
  const g1 = -4 - peakDb(t1);
  const len = Math.min(s.len, parseFloat(spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', t1], { encoding: 'utf8' }).stdout));
  const fadeLen = len * (s.fade ?? 0.35);
  const t2 = path.join(dir, `${s.id}.p2.wav`);
  ff(['-i', t1, '-af', [`volume=${g1.toFixed(3)}dB`, s.fx, `afade=t=out:st=${(len - fadeLen).toFixed(4)}:d=${fadeLen.toFixed(4)}:curve=qsin`].filter(Boolean).join(','),
    '-ac', '1', '-c:a', 'pcm_f32le', t2]);
  // Final: peak-normalise to PEAK_DB, 16-bit.
  const gain = PEAK_DB - peakDb(t2);
  const out = path.join(dir, `${s.id}.wav`);
  ff(['-i', t2, '-af', `volume=${gain.toFixed(3)}dB,aresample=${SR}`, '-ac', '1', '-c:a', 'pcm_s16le', out]);
  fs.rmSync(t1); fs.rmSync(t2);
  const w = readWav(out);
  if (w.sampleRate !== SR || w.channels !== 1 || w.bits !== 16) throw new Error(`${kitId}/${s.id}: bad format`);
  return { s, pcm: w.data, samples: w.data.length / 2 };
}

function creditFor(key, kit) {
  const r = REPOS[key];
  const c = { name: r.name, author: r.author, license: 'CC0-1.0', url: `https://github.com/${r.owner}/${r.repo}`, commit: r.sha };
  if (key === 'ph') c.note = 'clap only';
  return c;
}

async function buildKit(kit) {
  for (const id of REQUIRED) if (!kit.sounds.some((s) => s.id === id)) throw new Error(`${kit.id}: missing required slot ${id}`);
  const outDir = path.join(KITS_DIR, kit.id); mkdir(outDir);
  await fetchSources(kit);
  log(`\n== ${kit.id} (${kit.name})`);
  const processed = kit.sounds.map((s) => processSound(kit.id, s));
  const lead = Math.round(LEAD_IN * SR);
  const parts = []; const sounds = {}; let pos = 0;
  for (const { s, pcm, samples } of processed) {
    parts.push(Buffer.alloc(lead * 2)); pos += lead;
    sounds[s.id] = { start: +(pos / SR).toFixed(4), duration: +(samples / SR).toFixed(4), gain: s.gain };
    parts.push(pcm); pos += samples;
  }
  parts.push(Buffer.alloc(lead * 2)); // tail padding so the encoder delay never clips the last sound
  const all = path.join(CACHE, `${kit.id}.kit.wav`);
  writeWav(all, Buffer.concat(parts));
  ff(['-i', all, '-c:a', 'libmp3lame', '-b:a', `${MP3_KBPS}k`, '-ac', '1', '-ar', String(SR), path.join(outDir, 'kit.mp3')]);
  const credits = kit.repos.map((k) => creditFor(k, kit));
  if (kit.synth) credits.push({ name: 'Pocket Drummer electro synth', author: 'Pocket Drummer project (scripts/build-kits.mjs)', license: 'Original work, synthesized by this repository\'s code', url: 'scripts/build-kits.mjs' });
  const manifest = { id: kit.id, name: kit.name, version: 1, file: 'kit.mp3', sampleRate: SR, sounds, credits };
  fs.writeFileSync(path.join(outDir, 'kit.json'), JSON.stringify(manifest, null, 2) + '\n');
  log(`kit.mp3 ${fs.statSync(path.join(outDir, 'kit.mp3')).size} bytes, ${(pos / SR).toFixed(2)} s`);
}

// ---- licenses -------------------------------------------------------------------------------
function writeLicenses() {
  const L = ['# Asset licenses', '',
    'All bundled audio is either **CC0-1.0** (public domain dedication) recordings or synthesized by this repository\'s own code. No attribution is required for the CC0 material; credit is given here anyway.', '',
    '## Sources', ''];
  for (const k of ['vd', 'ph', 'vc']) {
    const r = REPOS[k];
    L.push(`- ${r.name} by ${r.author}: https://github.com/${r.owner}/${r.repo} (commit \`${r.sha}\`), CC0-1.0${k === 'ph' ? '; used only for the clap (upstream provenance per its pack/sources.json: VCSL `Claps/Clap_rr1.wav`, CC0-1.0)' : ''}.`);
  }
  L.push('- Electro kit: generated procedurally by the `SYNTH` functions in `scripts/build-kits.mjs` (sine sweeps, filtered noise, square-wave metal cluster; seeded PRNG, so the output is reproducible). No third-party audio is involved.', '',
    'Everything is rebuilt with `node scripts/build-kits.mjs` (needs ffmpeg; downloads are cached in `.kit-cache/`).', '',
    '## Common processing', '',
    '1. Stereo mixed down to mono; when several sources are listed they are summed with the weights shown (same take, time-aligned mics).',
    '2. Leading silence trimmed (threshold -50 dB, 1 ms kept before the transient), truncated to the length shown.',
    '3. Normalised to -4 dBFS, optional per-sound filter chain ("fx", below), then a quarter-sine (`qsin`) fade-out over the last 35% of the length (kit-specific fraction noted).',
    `4. Peak-normalised to ${PEAK_DB} dBFS, 44.1 kHz mono 16-bit.`,
    `5. Concatenated with ${LEAD_IN} s of silence before each sound and encoded as a single mono MP3 (libmp3lame, ${MP3_KBPS} kbps CBR); \`kit.json\` holds the offsets.`, '');
  for (const kit of KITS) {
    L.push(`## Kit \`${kit.id}\` — ${kit.name}`, '', kit.notes, '',
      `Files: \`public/kits/${kit.id}/kit.mp3\` + \`kit.json\`. Sources: ${kit.synth ? 'own synthesis' : kit.repos.map((k) => REPOS[k].name).join(', ')}.`, '');
    for (const s of kit.sounds) {
      const files = kit.synth ? `synthesized (\`SYNTH.${s.src[0][1]}\`)` :
        s.src.map(([key, p, w]) => `[\`${p}\`](${blobUrl(key, p)})${s.src.length > 1 ? ` x${w}` : ''}`).join(' + ') + ` (${s.src[0][0]})`;
      L.push(`- **${s.id}**: ${files}; length ${s.len} s${s.fade ? `, fade ${s.fade * 100}%` : ''}${s.pitch ? `; pitched ${s.pitch} semitones by resampling` : ''}${s.fx ? `; fx \`${s.fx}\`` : ''}.`);
    }
    L.push('');
    if (kit.id === 'virtuosity') L.push('Notes: `tomMid` is the high-tom sample pitched down 3 semitones (the library has no mid tom); `tomFloor` uses the low tom (`ltom`); `crash2` is the flat-ride crash articulation.', '');
    if (kit.id === 'power' || kit.id === 'tight') L.push('Notes: `tomMid` is the high tom pitched down 3 semitones; `crash2` is ' + (kit.id === 'power' ? 'the crash "sizzle" articulation' : 'the flat-ride crash') + '. The library has no spot mic for hats/cymbals, so those use the overhead' + (kit.id === 'power' ? ' + room' : '') + ' mics.', '');
    if (kit.id === 'perc') L.push('Notes: VCSL has no kick/snare drums; cajon (`hit2` bass tone as kick, `hit1` slap as snare) stands in. Hat slots are shakers/cabasa, ride is a shaker roll, rideBell is a triangle, crash/crash2 are tambourine shake/roll, toms are bongo/quinto/tumba.', '');
  }
  fs.mkdirSync(path.join(ROOT, 'public/licenses'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'public/licenses/ASSET_LICENSES.md'), L.join('\n'));
}

// ---- verification ---------------------------------------------------------------------------
function probeDuration(file) {
  return parseFloat(spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout);
}
function verify() {
  let bad = 0;
  const rows = [];
  for (const kit of KITS) {
    const dir = path.join(KITS_DIR, kit.id);
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'kit.json'), 'utf8'));
    const mp3 = path.join(dir, m.file);
    const dur = probeDuration(mp3);
    log(`\n[${kit.id}] ${fs.statSync(mp3).size} bytes, ${dur.toFixed(3)} s`);
    // Decode the whole MP3 once (ffmpeg honours the LAME gapless header like decodeAudioData) and slice the PCM:
    // seeking inside the MP3 itself is not sample accurate.
    const dec = path.join(CACHE, `${kit.id}.decoded.wav`);
    ff(['-i', mp3, '-ac', '1', '-c:a', 'pcm_f32le', dec]);
    for (const id of REQUIRED) if (!m.sounds[id]) { log(`  MISSING required slot ${id}`); bad++; }
    for (const [id, s] of Object.entries(m.sounds)) {
      const inside = s.start + s.duration <= dur + 1e-6;
      const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-ss', String(s.start), '-t', String(s.duration), '-i', dec, '-af', 'astats', '-f', 'null', '-'], { encoding: 'utf8' });
      const peaks = [...r.stderr.matchAll(/Peak level dB:\s*(-?[\d.]+|-inf)/g)].map((x) => parseFloat(x[1]));
      const rmss = [...r.stderr.matchAll(/RMS level dB:\s*(-?[\d.]+|-inf)/g)].map((x) => parseFloat(x[1]));
      const peak = peaks.at(-1), rms = rmss.at(-1);
      const flags = [];
      if (!inside) flags.push('OUT-OF-RANGE');
      if (!(peak > -20)) flags.push('SILENT');
      if (peak > -0.05) flags.push('CLIPPED');
      if (flags.length) bad++;
      rows.push({ kit: kit.id, id, peak, rms });
      log(`  ${id.padEnd(11)} start ${s.start.toFixed(3).padStart(7)} dur ${s.duration.toFixed(3)}  peak ${String(peak).padStart(6)} dB  rms ${String(rms).padStart(6)} dB  ${flags.join(' ')}`);
    }
  }
  log(bad ? `\nVERIFY: ${bad} problem(s)` : '\nVERIFY: all kits OK');
  const total = KITS.reduce((a, k) => a + fs.statSync(path.join(KITS_DIR, k.id, 'kit.mp3')).size, 0);
  log(`total kit.mp3 size: ${total} bytes`);
  return bad === 0;
}

async function main() {
  const args = process.argv.slice(2);
  mkdir(CACHE); mkdir(KITS_DIR);
  if (!args.includes('--verify')) {
    const names = args.filter((a) => !a.startsWith('-'));
    for (const k of KITS) if (!names.length || names.includes(k.id)) await buildKit(k);
    fs.writeFileSync(path.join(KITS_DIR, 'index.json'),
      JSON.stringify({ kits: KITS.map((k) => ({ id: k.id, name: k.name, path: `kits/${k.id}/kit.json` })) }, null, 2) + '\n');
    writeLicenses();
  }
  if (!verify()) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
