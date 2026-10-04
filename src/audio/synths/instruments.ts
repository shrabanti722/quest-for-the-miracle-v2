/**
 * Shared voices for the music (v2.3, owner 4 October 2026): a felt piano, a harp, a celesta and a
 * glass tone (struck / plucked, `strike`), soft pad voices (warm, glass, air: `padNote`), a formant
 * "aah" / "ooh" choir (`choirNote`) and a long open-air hall (`space`). Everything takes a
 * BaseAudioContext so it renders offline too, and frees its nodes when its sources end.
 *
 * Every note is checked against G major / E minor (G A B C D E F♯) and logged (`noteLog`, for
 * checks: `__quest.audio.musicLog`). `guardNext` keeps the tune special: a run of struck notes never
 * steps from G straight to D, so the tune's G → D → B can never appear in the music.
 */
import type { NoiseBank } from './noise';

export const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
/** pitch class (0 = C) */
export const pc = (m: number): number => ((Math.round(m) % 12) + 12) % 12;
/** G major / E minor: G A B C D E F♯ */
const KEY = new Set([7, 9, 11, 0, 2, 4, 6]);
export const inKey = (m: number): boolean => KEY.has(pc(m));
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export function pick<T>(xs: readonly T[]): T {
  return xs[Math.floor(Math.random() * xs.length)];
}

export interface NoteEvent {
  /** context time */
  t: number;
  /** MIDI note */
  m: number;
  by: string;
}
/** The last few hundred notes the music played (checks: key, register, no G → D). */
export const noteLog: NoteEvent[] = [];
function logNote(t: number, m: number, by: string): void {
  noteLog.push({ t: +t.toFixed(2), m, by });
  if (noteLog.length > 800) noteLog.shift();
}

/** The tune opens G → D: a struck D straight after a G becomes an E (in key, fits every chord used). */
export function guardNext(prev: number | null, m: number): number {
  return prev !== null && pc(prev) === 7 && pc(m) === 2 ? m + 2 : m;
}

// ------------------------------------------------------------------ the hall
const halls = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
/**
 * A long open-air hall (stereo, decorrelated): a soft diffuse onset, −60 dB at `seconds`, darker as
 * it decays (`dark` 0..1). Cached per context.
 */
export function hall(ctx: BaseAudioContext, seconds = 5, dark = 0.5): AudioBuffer {
  const key = `${seconds}:${dark}`;
  let m = halls.get(ctx);
  if (!m) halls.set(ctx, (m = new Map()));
  const hit = m.get(key);
  if (hit) return hit;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const b = ctx.createBuffer(2, len, sr);
  let seed = 29;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const k = 6.9 / seconds;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    const pre = Math.floor(sr * (0.028 + c * 0.009));
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const a = Math.max(0.025, (0.6 - 0.45 * dark) * (1 - 0.75 * Math.min(1, t / (seconds * 0.55))));
      lp += (rnd() * 2 - 1 - lp) * a;
      d[i] = lp * Math.exp(-k * t) * Math.min(1, t / 0.08);
    }
  }
  m.set(key, b);
  return b;
}

export interface SpaceSpec {
  seconds: number;
  dark: number;
  wet: number;
  dry: number;
}
/** A dry + hall send into `dest`; returns the input to play into. */
export function space(ctx: BaseAudioContext, dest: AudioNode, s: SpaceSpec): GainNode {
  const input = ctx.createGain();
  const dry = ctx.createGain();
  dry.gain.value = s.dry;
  input.connect(dry).connect(dest);
  const conv = ctx.createConvolver();
  conv.buffer = hall(ctx, s.seconds, s.dark);
  const wet = ctx.createGain();
  wet.gain.value = s.wet;
  input.connect(conv).connect(wet).connect(dest);
  return input;
}

// ------------------------------------------------------------------ struck / plucked voices
export interface Pluck {
  /** partial weights for harmonics 1, 2, 3 … */
  w: number[];
  /** attack, seconds */
  attack: number;
  /** decay time constant of the fundamental at middle C (lower notes ring longer) */
  tau: number;
  /** upper partials die faster: τn = τ / (1 + k (n − 1)) */
  k: number;
  /** low-pass: starts at × f, glides to × f with this time constant */
  lp: [number, number, number];
  /** a slightly detuned twin of the fundamental (warmth), weight */
  twin: number;
  /** inharmonic stretch (piano strings) */
  stretch: number;
}
/** a soft felt piano: round, a little hammer brightness that closes quickly */
export const FELT: Pluck = { w: [1, 0.34, 0.12, 0.05, 0.02], attack: 0.01, tau: 1.2, k: 0.55, lp: [5.5, 2.1, 0.3], twin: 0.22, stretch: 0.00035 };
/** a harp: a clean pluck, brighter at first */
export const HARP: Pluck = { w: [1, 0.46, 0.2, 0.08, 0.035], attack: 0.004, tau: 0.95, k: 0.8, lp: [7, 2.8, 0.2], twin: 0.1, stretch: 0.0001 };
/** a celesta: a sweet ting (the 4th partial) over a pure tone */
export const CELESTA: Pluck = { w: [1, 0.05, 0, 0.2], attack: 0.003, tau: 0.7, k: 1.3, lp: [9, 4, 0.3], twin: 0.08, stretch: 0 };
/** a glass tone: a slow bloom, almost pure */
export const GLASS: Pluck = { w: [1, 0.09, 0.03], attack: 0.14, tau: 1.5, k: 0.6, lp: [6, 5, 1], twin: 0.32, stretch: 0 };

/** One struck / plucked note at context time `t` (MIDI `m`, peak `vel`). Returns when it has died away. */
export function strike(ctx: BaseAudioContext, dest: AudioNode, t: number, m: number, vel: number, pan = 0, p: Pluck = FELT, by = 'music'): number {
  if (!inKey(m) || vel <= 0) return t;
  logNote(t, m, by);
  const f = midiHz(m);
  const tau = clamp(p.tau * Math.pow(261.63 / f, 0.5), 0.35, 4.5);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.setValueAtTime(clamp(f * p.lp[0], 500, 7000), t);
  lp.frequency.setTargetAtTime(clamp(f * p.lp[1], 300, 6000), t + p.attack, p.lp[2]);
  const pn = ctx.createStereoPanner();
  pn.pan.value = clamp(pan, -1, 1);
  lp.connect(pn).connect(dest);
  let end = t;
  let longest: OscillatorNode | null = null;
  const voice = (freq: number, w: number, tn: number) => {
    if (w <= 0 || freq > 14000) return;
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * w, t + p.attack);
    g.gain.setTargetAtTime(0, t + p.attack, tn);
    o.connect(g).connect(lp);
    const stop = t + p.attack + tn * 7 + 0.05;
    o.start(t);
    o.stop(stop);
    if (stop > end) {
      end = stop;
      longest = o;
    }
  };
  p.w.forEach((w, i) => {
    const n = i + 1;
    voice(f * n * Math.sqrt(1 + p.stretch * n * n), w, tau / (1 + p.k * (n - 1)));
  });
  if (p.twin) voice(f * 1.0013, p.twin, tau * 1.08);
  if (longest) (longest as OscillatorNode).onended = () => pn.disconnect();
  return end;
}

// ------------------------------------------------------------------ pads
export type PadKind = 'warm' | 'glass' | 'air';

function noiseSource(ctx: BaseAudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.loopStart = Math.random() * (buf.duration - 0.5);
  return s;
}

/**
 * One sustained pad tone: attack `a`, hold `h`, release `r` (seconds) at `level`.
 *   warm   a triangle and a sine, a few cents apart (felt, round)
 *   glass  pure sines (still water)
 *   air    a soft sine and a breath of noise tuned to the note (mist, high air)
 */
export function padNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noise: NoiseBank | null,
  t: number,
  m: number,
  level: number,
  a: number,
  h: number,
  r: number,
  kind: PadKind = 'warm',
  pan = 0,
  by = 'pad',
): number {
  if (!inKey(m) || level <= 0) return t;
  logNote(t, m, by);
  const f = midiHz(m);
  const end = t + a + h + r + 0.05;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + a);
  g.gain.setValueAtTime(level, t + a + h);
  g.gain.linearRampToValueAtTime(0, t + a + h + r);
  const pn = ctx.createStereoPanner();
  pn.pan.value = clamp(pan, -1, 1);
  g.connect(pn).connect(dest);
  const srcs: AudioScheduledSourceNode[] = [];
  const osc = (type: OscillatorType, cents: number, w: number, mul = 1) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f * mul;
    o.detune.value = cents;
    const og = ctx.createGain();
    og.gain.value = w;
    o.connect(og).connect(g);
    srcs.push(o);
  };
  if (kind === 'warm') {
    osc('triangle', -5, 0.6);
    osc('sine', 6, 0.5);
  } else if (kind === 'glass') {
    osc('sine', 0, 0.62);
    osc('sine', 4, 0.38);
    osc('sine', 0, 0.06, 2);
  } else {
    osc('sine', 0, 0.5);
    if (noise) {
      const s = noiseSource(ctx, noise.pink);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 30;
      const ng = ctx.createGain();
      ng.gain.value = 16;
      s.connect(bp).connect(ng).connect(g);
      srcs.push(s);
    }
  }
  srcs.forEach((s) => {
    s.start(t);
    s.stop(end);
  });
  srcs[0].onended = () => pn.disconnect();
  return end;
}

// ------------------------------------------------------------------ choir
/** vowel formants [Hz, Q, gain] */
const VOWELS = {
  aah: [
    [780, 7, 1],
    [1150, 9, 0.5],
    [2800, 12, 0.16],
  ],
  ooh: [
    [380, 6, 1],
    [780, 8, 0.32],
    [2500, 12, 0.06],
  ],
} as const;

/**
 * A soft choir voice: three detuned saws (a small section), a gentle vibrato that fades in, a breath
 * of noise, through the vowel's formants. Attack `a`, hold `h`, release `r` (seconds) at `level`.
 */
export function choirNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noise: NoiseBank | null,
  t: number,
  m: number,
  level: number,
  a: number,
  h: number,
  r: number,
  vowel: keyof typeof VOWELS = 'aah',
  pan = 0,
  by = 'choir',
): number {
  if (!inKey(m) || level <= 0) return t;
  logNote(t, m, by);
  const f = midiHz(m);
  const end = t + a + h + r + 0.05;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + a);
  env.gain.setValueAtTime(level, t + a + h);
  env.gain.linearRampToValueAtTime(0, t + a + h + r);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  const pn = ctx.createStereoPanner();
  pn.pan.value = clamp(pan, -1, 1);
  env.connect(lp).connect(pn).connect(dest);
  const mix = ctx.createGain();
  for (const [F, Q, G] of VOWELS[vowel]) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = F;
    bp.Q.value = Q;
    const gg = ctx.createGain();
    gg.gain.value = G;
    mix.connect(bp).connect(gg).connect(env);
  }
  // the vibrato: ~5 Hz, fading in after the attack begins
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rand(4.6, 5.4);
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(7, t + Math.min(1.6, a + 0.4));
  lfo.connect(depth);
  const srcs: AudioScheduledSourceNode[] = [lfo];
  for (const cents of [-9, 1, 8]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = cents + rand(-2, 2);
    depth.connect(o.detune);
    const og = ctx.createGain();
    og.gain.value = 0.33;
    o.connect(og).connect(mix);
    srcs.push(o);
  }
  if (noise) {
    const s = noiseSource(ctx, noise.pink);
    const ng = ctx.createGain();
    ng.gain.value = 0.05;
    s.connect(ng).connect(mix);
    srcs.push(s);
  }
  srcs.forEach((s) => {
    s.start(t);
    s.stop(end);
  });
  srcs[1].onended = () => pn.disconnect();
  return end;
}
