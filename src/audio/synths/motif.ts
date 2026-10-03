/**
 * The recurring tune (v2.2, docs/CHANGES-v2.2.md §B): heard **only at the peak of each world's main
 * Revelation**, six times in the whole journey (forest chime, lake settle, mountain summit, valley
 * realization, sky constellation, clearing awakening). Scenes never call it directly: they call
 * `r.peak()` inside `WorldScene.revelation.run({ unfold })` (core/Revelation.ts).
 *
 *   tune     G4 → D5 → B4 (392, 587.33, 493.88 Hz): v3's G–D–B an octave lower, **whistled**
 *            (owner, 3 Oct: the flute didn't work; "make it a whistling kind of sound"). A pure voice
 *            that scoops up ~a semitone into the first note and slides between the notes, a lip
 *            vibrato blooming on each held note, a thin hiss of air at the pitch, an open-air echo.
 *            The clearing variant closes the phrase on a held G4.
 *   swell    a low, slow G–D–G–B pad (G2 · D3 · G3 · B3) under the tune at the peak (music volume)
 *   pad      revelationPad(): the low swell rising under a Revelation's Unfold (music volume, never
 *            ducked or hushed); the Revelation drives it (to(level, s), stop(s))
 *
 * Levels: faint 0.6, soft 0.8, full 1.0 (the peaks use 'soft'; the clearing 'full').
 * AudioDirector ducks the beds under it and keeps it from stacking (one per 6 s).
 * Everything else in the game is in G major / E minor so nothing clashes with G–D–B, and nothing
 * else sits high and bright in this register for long enough to be mistaken for the tune.
 */
import type { NoiseBank } from './noise';

export type MotifLevel = 'faint' | 'soft' | 'full';
export type TuneVariant = 'default' | 'clearing';

/** G4 · D5 · B4 (v3's MOTIF, an octave lower). */
export const TUNE = [392.0, 587.33, 493.88];
const G4 = TUNE[0];
/** seconds from one note to the next (slid) */
const STEP = 0.75;
/**
 * Peak gain of the tune (before level and mix; set for the old flute, kept for the whistle, whose
 * pure tone carries at about the same loudness). Offline render at 'soft': loudest-3 s RMS ≈ 0.028,
 * peak ≈ 0.05 (v3's bell at 'soft': RMS 0.030, peak 0.14, with 3× the energy above 2 kHz), so it
 * sits at about the old tune's level but without the bright strike: soft, low, clear.
 */
const GAIN = 0.032;
export const MOTIF_LEVEL: Record<MotifLevel, number> = { faint: 0.6, soft: 0.8, full: 1 };
/**
 * Mix compensation: v3's cues bus was 0.9 (linear, master 1); v2's is 0.8² × 0.9 (perceptual
 * curve, master 0.9) at the default settings. The swell likewise matches v3's music bus (0.7 × 0.55)
 * over v2's (0.8² × 0.9).
 */
const CUE_MIX = 0.9 / (0.8 * 0.8 * 0.9);
const MUSIC_MIX = (0.7 * 0.55) / (0.8 * 0.8 * 0.9);

interface Note {
  f: number;
  /** seconds from the phrase start */
  at: number;
  dur: number;
}

function phrase(variant: TuneVariant): Note[] {
  const n: Note[] = [
    { f: TUNE[0], at: 0, dur: STEP },
    { f: TUNE[1], at: STEP, dur: STEP },
    { f: TUNE[2], at: STEP * 2, dur: variant === 'clearing' ? STEP * 1.25 : 2.1 },
  ];
  if (variant === 'clearing') n.push({ f: G4, at: STEP * 3.25, dur: 3.2 });
  return n;
}

/** How long the tune sounds (last note + its release + the room), seconds. */
export function tuneSeconds(variant: TuneVariant = 'default'): number {
  const p = phrase(variant);
  const last = p[p.length - 1];
  return last.at + last.dur + 1.8;
}
export const TUNE_SECONDS = tuneSeconds();

// ---------------------------------------------------------------- shared pieces (cached per context)
const waves = new WeakMap<BaseAudioContext, PeriodicWave>();
/** A whistle: an almost pure tone (a trace of the 2nd partial keeps it from sounding electronic). */
function whistleWave(ctx: BaseAudioContext): PeriodicWave {
  let w = waves.get(ctx);
  if (!w) {
    const amps = [0, 1, 0.035, 0.008];
    w = ctx.createPeriodicWave(new Float32Array(amps.length), new Float32Array(amps), { disableNormalization: false });
    waves.set(ctx, w);
  }
  return w;
}

const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
/** A soft open-air impulse (2.2 s, darkening as it decays), stereo: a whistle carried across a valley. */
function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  let b = rooms.get(ctx);
  if (b) return b;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.2);
  b = ctx.createBuffer(2, len, sr);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    const pre = Math.floor(sr * (0.024 + c * 0.006));
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const k = 0.5 - 0.38 * Math.min(1, t / 1.6);
      lp += ((rnd() * 2 - 1) - lp) * k;
      d[i] = lp * Math.exp(-t * 2.6) * 0.6;
    }
  }
  rooms.set(ctx, b);
  return b;
}

function panner(ctx: BaseAudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/**
 * One whistled phrase starting at context time `t0`: a single pure voice that scoops up into the
 * first note, slides between the notes (whistles glide, they don't step), a light lip vibrato
 * that blooms on each held note, a thin hiss of air at the pitch, and an open-air echo.
 */
export function whistlePhrase(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank | null, notes: Note[], gain: number, pan = 0, t0 = ctx.currentTime + 0.05): number {
  const last = notes[notes.length - 1];
  const end = t0 + last.at + last.dur;
  const tail = 0.5;
  const stopAt = end + tail * 4;

  // output: low-pass → pan → dry + echo
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  lp.Q.value = 0.4;
  const p = panner(ctx, pan, dest);
  lp.connect(p);
  const room = ctx.createConvolver();
  room.buffer = roomImpulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.38;
  lp.connect(room).connect(wet).connect(dest);

  // the lips' envelope: a quick soft onset, a light lift into each new note, a held last note
  const env = ctx.createGain();
  const tremNode = ctx.createGain();
  tremNode.gain.value = 1;
  env.connect(tremNode).connect(lp);
  const g = env.gain;
  g.setValueAtTime(0, t0);
  g.linearRampToValueAtTime(gain * 0.9, t0 + 0.07);
  g.linearRampToValueAtTime(gain, t0 + 0.3);
  notes.forEach((n, i) => {
    if (i === 0) return;
    const at = t0 + n.at;
    g.linearRampToValueAtTime(gain * 0.92, at - 0.04);
    g.linearRampToValueAtTime(gain * 0.84, at + 0.03);
    g.linearRampToValueAtTime(gain * (i === notes.length - 1 ? 1.04 : 1), at + 0.22);
  });
  g.linearRampToValueAtTime(gain * 0.86, end - 0.05);
  g.setTargetAtTime(0, end, tail / 3);

  // the tone: one voice; a scoop of ~a semitone up into the first note, then slides between notes
  const o = ctx.createOscillator();
  o.setPeriodicWave(whistleWave(ctx));
  o.frequency.setValueAtTime(notes[0].f, t0);
  o.detune.setValueAtTime(-95, t0);
  o.detune.exponentialRampToValueAtTime(-1, t0 + 0.13);
  o.detune.linearRampToValueAtTime(0, t0 + 0.16);
  // the air: a thin band of hiss that follows the pitch
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 14;
  bp.frequency.setValueAtTime(notes[0].f, t0);
  notes.forEach((n, i) => {
    if (i === 0) return;
    const at = t0 + n.at;
    const prev = notes[i - 1].f;
    o.frequency.setValueAtTime(prev, at - 0.09);
    o.frequency.exponentialRampToValueAtTime(n.f, at + 0.05);
    bp.frequency.setValueAtTime(prev, at - 0.09);
    bp.frequency.exponentialRampToValueAtTime(n.f, at + 0.05);
  });
  o.connect(env);

  // lip vibrato: blooms ~0.25 s into each note (≈ ±16 cents at ~5.6 Hz) with a touch of tremolo
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.4 + Math.random() * 0.4;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t0);
  notes.forEach((n) => {
    const at = t0 + n.at;
    depth.gain.setValueAtTime(0, at);
    depth.gain.setValueAtTime(0, at + 0.25);
    depth.gain.linearRampToValueAtTime(16, at + Math.min(0.8, n.dur));
  });
  lfo.connect(depth).connect(o.detune);
  const trem = ctx.createGain();
  trem.gain.value = 0.04;
  lfo.connect(trem).connect(tremNode.gain);

  const sources: AudioScheduledSourceNode[] = [o, lfo];
  if (noise) {
    const n1 = ctx.createBufferSource();
    n1.buffer = noise.white;
    n1.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.9;
    n1.connect(bp).connect(ng).connect(env);
    n1.start(t0, Math.random() * 2);
    sources.push(n1);
  }
  o.start(t0);
  lfo.start(t0);
  for (const s of sources) s.stop(stopAt);
  o.onended = () => {
    window.setTimeout(() => {
      p.disconnect();
      wet.disconnect();
    }, 2600);
  };
  return stopAt;
}

/** The tune: G4 → D5 → B4, whistled (cues bus); the clearing closes on a held G4. */
export function motif(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank | null, level: MotifLevel, pan = 0, variant: TuneVariant = 'default'): void {
  whistlePhrase(ctx, dest, noise, phrase(variant), GAIN * MOTIF_LEVEL[level] * CUE_MIX, pan);
}

/** A slow low pad under the tune at the peak (G2 · D3 · G3 · B3), ~7 s (music volume). */
export function swell(ctx: BaseAudioContext, dest: AudioNode, level = 1): void {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05 * level * MUSIC_MIX, t + 2.2);
  g.gain.setValueAtTime(0.05 * level * MUSIC_MIX, t + 3.2);
  g.gain.linearRampToValueAtTime(0, t + 7);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 760;
  g.connect(f).connect(dest);
  for (const [fr, a] of [
    [98.0, 0.5],
    [146.83, 0.36],
    [196.0, 0.3],
    [246.94, 0.16],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = fr;
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + 7.2);
  }
  window.setTimeout(() => f.disconnect(), 8000);
}

export interface RevelationPad {
  /** move toward `level` (0..1) over `seconds` */
  to(level: number, seconds: number): void;
  /** fade out over `seconds` and free the voices */
  stop(seconds: number): void;
}

/**
 * The low swell that rises underneath a Revelation's Unfold (G2 · D3 · G3, soft triangles,
 * low-passed at ~520 Hz, breathing very slowly). Music volume; never ducked or hushed.
 */
export function revelationPad(ctx: BaseAudioContext, dest: AudioNode): RevelationPad {
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  lp.Q.value = 0.5;
  lp.connect(out).connect(dest);
  // a very slow breath in the level
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.09;
  const bg = ctx.createGain();
  bg.gain.value = 0.18;
  const body = ctx.createGain();
  body.gain.value = 1;
  breath.connect(bg).connect(body.gain);
  body.connect(lp);
  const oscs: OscillatorNode[] = [breath];
  for (const [fr, a, type] of [
    [98.0, 0.5, 'triangle'],
    [98.0 * 1.003, 0.25, 'sine'],
    [146.83, 0.32, 'triangle'],
    [196.0, 0.2, 'sine'],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = fr;
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og).connect(body);
    oscs.push(o);
  }
  oscs.forEach((o) => o.start(t));
  const peak = 0.045 * MUSIC_MIX;
  let stopped = false;
  return {
    to(level, seconds) {
      if (stopped) return;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(Math.max(0, level) * peak, now + Math.max(0.05, seconds));
    },
    stop(seconds) {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + Math.max(0.05, seconds));
      oscs.forEach((o) => o.stop(now + seconds + 0.2));
      window.setTimeout(() => out.disconnect(), (seconds + 0.6) * 1000);
    },
  };
}
