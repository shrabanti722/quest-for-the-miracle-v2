/**
 * The recurring tune (v2.2, docs/CHANGES-v2.2.md §B): heard **only at the peak of each world's main
 * Revelation**, six times in the whole journey (forest chime, lake settle, mountain summit, valley
 * realization, sky constellation, clearing awakening). Scenes never call it directly: they call
 * `r.peak()` inside `WorldScene.revelation.run({ unfold })` (core/Revelation.ts).
 *
 *   tune     G4 → D5 → B4 (392, 587.33, 493.88 Hz): v3's G–D–B an octave lower, on a **warm low
 *            bell** (owner, 4 Oct: neither the flute nor the whistle; "make it a bell-like sound", and
 *            earlier: v3's bell was too high). Soft-mallet strikes, a hum an octave below, a slow
 *            beat between twin partials, upper partials that die quickly, low-passed, open-air echo.
 *            Heard only three times: the forest chime, the valley, the Silent Sky (Revelation).
 *            The clearing variant closes the phrase on a held G4; the 'finale' variant (the clearing's
 *            awakening, v2.3) plays it slowly, an octave doubled below, closing on a long G.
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
/**
 * 'clearing' closes on a held G4; 'finale' (v2.3, the clearing's awakening, the journey's last and
 * grandest statement): slower (≈1.1 s a note, entering ~0.9 s after the bloom's chord), doubled an
 * octave below, closing on a long held G, a little louder.
 */
export type TuneVariant = 'default' | 'clearing' | 'finale';

/** G4 · D5 · B4 (v3's MOTIF, an octave lower). */
export const TUNE = [392.0, 587.33, 493.88];
const G4 = TUNE[0];
/** seconds from one strike to the next */
const STEP = 0.62;
/**
 * Peak gain of each bell strike's main partial (before level and mix). Offline render at 'soft': loudest-3 s RMS ≈ 0.028,
 * peak ≈ 0.05 (v3's bell at 'soft': RMS 0.030, peak 0.14, with 3× the energy above 2 kHz), so it
 * sits at about the old tune's level but without the bright strike: soft, low, clear.
 */
const GAIN = 0.05;
export const MOTIF_LEVEL: Record<MotifLevel, number> = { faint: 0.6, soft: 0.8, full: 1 };
/**
 * Mix compensation: v3's cues bus was 0.9 (linear, master 1); v2's is 0.8² × 0.9 (perceptual
 * curve, master 0.9) at the default settings. The swell likewise matches v3's music bus (0.7 × 0.55)
 * over v2's (0.8² × 0.9).
 */
const CUE_MIX = 0.9 / (0.8 * 0.8 * 0.9);
const MUSIC_MIX = (0.7 * 0.55) / (0.8 * 0.8 * 0.9);

export interface Note {
  f: number;
  /** seconds from the phrase start */
  at: number;
  dur: number;
  /** gain multiplier (default 1) */
  g?: number;
}

/** the finale's slow statement: [seconds from the bloom, note, length] */
const FINALE: [number, number, number][] = [
  [0.9, TUNE[0], 1.15],
  [2.05, TUNE[1], 1.15],
  [3.2, TUNE[2], 1.6],
  [4.85, G4, 5],
];

function phrase(variant: TuneVariant): Note[] {
  if (variant === 'finale') {
    const n: Note[] = [];
    for (const [at, f, dur] of FINALE) {
      n.push({ f, at, dur });
      // the octave below, softer: the fuller form
      n.push({ f: f / 2, at: at + 0.012, dur, g: 0.5 });
    }
    return n;
  }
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
  return Math.max(...phrase(variant).map((n) => n.at + n.dur)) + 1.8;
}
export const TUNE_SECONDS = tuneSeconds();

// ---------------------------------------------------------------- shared pieces (cached per context)
const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
/** A soft open-air impulse (2.4 s, darkening as it decays), stereo: a bell heard across a valley. */
function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  let b = rooms.get(ctx);
  if (b) return b;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.4);
  b = ctx.createBuffer(2, len, sr);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    const pre = Math.floor(sr * (0.024 + c * 0.006));
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const k = 0.48 - 0.36 * Math.min(1, t / 1.6);
      lp += ((rnd() * 2 - 1) - lp) * k;
      d[i] = lp * Math.exp(-t * 2.4) * 0.6;
    }
  }
  rooms.set(ctx, b);
  return b;
}

/**
 * A warm, low bell (a hand bell / small temple bell struck with a soft mallet), not the bright
 * glassy bell the owner found too high: partials [ratio, weight, decay factor], the hum an octave
 * below, the strike tone, and the shimmer of upper partials that die away quickly.
 */
const PARTIALS: [number, number, number][] = [
  [0.5, 0.16, 1.15], // hum
  [1.0, 1.0, 1.0], // strike tone
  [1.0035, 0.32, 0.9], // a slightly detuned twin: the slow beat of a real bell
  [2.0, 0.16, 0.55],
  [2.76, 0.07, 0.38],
  [4.07, 0.025, 0.25],
];

/**
 * One struck phrase starting at context time `t0`: each note a soft-mallet bell strike with a long,
 * warm decay, low-passed, into an open-air echo. Returns the stop time.
 */
export function bellPhrase(ctx: BaseAudioContext, dest: AudioNode, notes: Note[], gain: number, pan = 0, t0 = ctx.currentTime + 0.05): number {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  lp.Q.value = 0.4;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  lp.connect(p);
  const room = ctx.createConvolver();
  room.buffer = roomImpulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.36;
  lp.connect(room).connect(wet).connect(dest);

  let stopAt = t0;
  for (const n of notes) {
    const at = t0 + n.at;
    const decay = Math.max(3.2, n.dur + 2.6);
    for (const [r, w, k] of PARTIALS) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = n.f * r;
      const g = ctx.createGain();
      const d = decay * k;
      g.gain.setValueAtTime(0, at);
      // a soft mallet: a 14 ms rise, no click
      g.gain.linearRampToValueAtTime(gain * w * (n.g ?? 1), at + 0.014);
      g.gain.setTargetAtTime(0, at + 0.014, d / 4.6);
      o.connect(g).connect(lp);
      o.start(at);
      o.stop(at + d + 0.1);
      stopAt = Math.max(stopAt, at + d + 0.1);
    }
  }
  window.setTimeout(() => {
    p.disconnect();
    wet.disconnect();
  }, (stopAt - ctx.currentTime + 2.6) * 1000);
  return stopAt;
}

/** The tune: G4 → D5 → B4 on a warm low bell (cues bus); the clearing variant closes on a held G4. */
export function motif(ctx: BaseAudioContext, dest: AudioNode, _noise: NoiseBank | null, level: MotifLevel, pan = 0, variant: TuneVariant = 'default'): void {
  bellPhrase(ctx, dest, phrase(variant), GAIN * MOTIF_LEVEL[level] * CUE_MIX * (variant === 'finale' ? 1.3 : 1), pan);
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
