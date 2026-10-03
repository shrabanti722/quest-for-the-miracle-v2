/** Short procedural sounds: birds, bells, chimes, footsteps (v1's signature tone is unused). */
import { rand, type NoiseBank } from './noise';

export type Material = 'grass' | 'dirt' | 'stone' | 'water' | 'sand';

function panner(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/** A small bird phrase: 2-5 quick sine sweeps. */
export function birdPhrase(ctx: AudioContext, dest: AudioNode, gain = 0.02, pan = rand(-0.9, 0.9)): void {
  const p = panner(ctx, pan, dest);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6000;
  lp.connect(p);
  const kind = Math.floor(Math.random() * 3);
  const base = rand(2200, 3600);
  const n = 2 + Math.floor(Math.random() * 4);
  let t = ctx.currentTime + 0.02;
  for (let i = 0; i < n; i++) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f0 = base * (kind === 0 ? 1 : kind === 1 ? 1.15 - i * 0.05 : 0.9 + (i % 2) * 0.2);
    const f1 = f0 * (kind === 2 ? 0.8 : 1.35);
    const d = kind === 1 ? 0.06 : 0.09;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.02);
    o.connect(g).connect(lp);
    o.start(t);
    o.stop(t + d + 0.05);
    t += d + rand(0.03, 0.09);
  }
  window.setTimeout(() => p.disconnect(), (t - ctx.currentTime + 0.3) * 1000);
}

/** Inharmonic struck-metal tone (bell / chime rod). */
export function bell(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  gain: number,
  pan = 0,
  decay = 3.5,
  cutoff = 5000,
  when = 0,
): void {
  const t = ctx.currentTime + 0.02 + when;
  const p = panner(ctx, pan, dest);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.connect(p);
  const partials: [number, number, number][] = [
    [1, 1, 1],
    [2.0, 0.45, 0.7],
    [2.76, 0.3, 0.5],
    [5.4, 0.12, 0.3],
    [8.93, 0.05, 0.2],
  ];
  for (const [ratio, amp, dk] of partials) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * ratio * (1 + rand(-0.002, 0.002));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain * amp, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay * dk);
    o.connect(g).connect(lp);
    o.start(t);
    o.stop(t + decay * dk + 0.1);
  }
  window.setTimeout(() => p.disconnect(), (decay + when + 0.6) * 1000);
}

/** The chime's rods: G major pentatonic, high (D6 E6 G6 A6 B6 D7), in key with the tune's G–D–B. */
const PENTA = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53, 2349.32];

/** Wind chime: a cascade of rods. */
export function windChime(ctx: AudioContext, dest: AudioNode, gain = 0.06, pan = 0, strikes = 7): void {
  let when = 0;
  for (let i = 0; i < strikes; i++) {
    const f = PENTA[Math.floor(Math.random() * PENTA.length)];
    bell(ctx, dest, f, gain * rand(0.5, 1), pan + rand(-0.15, 0.15), rand(2.5, 4.5), 7000, when);
    when += rand(0.08, 0.32);
  }
}

/** Distant single rod of the chime (the "faint bell" of the sound trail): G6. */
export function distantBell(ctx: AudioContext, dest: AudioNode, gain: number, pan: number): void {
  bell(ctx, dest, PENTA[2], gain, pan, 4, 2600);
}

/** Footstep: filtered noise burst coloured by material. */
export function footstep(ctx: AudioContext, dest: AudioNode, noise: NoiseBank, mat: Material, intensity = 1): void {
  const t = ctx.currentTime + 0.005;
  const s = ctx.createBufferSource();
  s.buffer = noise.white;
  s.playbackRate.value = rand(0.85, 1.15);
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  let peak = 0.05;
  let dur = 0.08;
  switch (mat) {
    case 'grass':
      f.type = 'bandpass';
      f.frequency.value = rand(2600, 3600);
      f.Q.value = 0.7;
      peak = 0.035;
      dur = 0.11;
      break;
    case 'dirt':
      f.type = 'bandpass';
      f.frequency.value = rand(700, 1000);
      f.Q.value = 1.1;
      peak = 0.06;
      dur = 0.07;
      break;
    case 'sand':
      f.type = 'bandpass';
      f.frequency.value = rand(1400, 2000);
      f.Q.value = 0.6;
      peak = 0.04;
      dur = 0.12;
      break;
    case 'stone': {
      f.type = 'bandpass';
      f.frequency.value = rand(1600, 2100);
      f.Q.value = 2.5;
      peak = 0.05;
      dur = 0.05;
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(rand(170, 210), t);
      o.frequency.exponentialRampToValueAtTime(120, t + 0.06);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.04 * intensity, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(og).connect(dest);
      o.start(t);
      o.stop(t + 0.1);
      break;
    }
    case 'water':
      f.type = 'lowpass';
      f.frequency.value = rand(900, 1300);
      peak = 0.05;
      dur = 0.18;
      break;
  }
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak * intensity, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 3);
  s.stop(t + dur + 0.02);
}

/**
 * The signature tone: a warm, singing-bowl-like D with slow beating.
 * 'faint' is a whisper in the forest; 'full' is the finale.
 */
export function signatureTone(ctx: AudioContext, dest: AudioNode, mode: 'faint' | 'full'): void {
  const t = ctx.currentTime + 0.05;
  const full = mode === 'full';
  const attack = full ? 5 : 2.5;
  const hold = full ? 14 : 2;
  const rel = full ? 10 : 5;
  const level = full ? 0.14 : 0.022;
  const f = 146.83; // D3
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(full ? 900 : 700, t);
  if (full) lp.frequency.linearRampToValueAtTime(2400, t + attack + hold * 0.5);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(level, t + attack);
  master.gain.setValueAtTime(level, t + attack + hold);
  master.gain.linearRampToValueAtTime(0, t + attack + hold + rel);
  lp.connect(master).connect(dest);
  const voices: [number, number, number][] = full
    ? [
        [1, 1, 0],
        [1.002, 0.6, 0.3],
        [2, 0.45, -0.2],
        [3.01, 0.18, 0.4],
        [1.5, 0.32, -0.4],
        [4.02, 0.07, 0.1],
      ]
    : [
        [1, 1, 0],
        [2, 0.35, 0.2],
        [3.01, 0.1, -0.2],
      ];
  const end = t + attack + hold + rel + 0.2;
  for (const [ratio, amp, pan] of voices) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * ratio;
    const vib = ctx.createOscillator();
    vib.frequency.value = rand(0.15, 0.35);
    const vibG = ctx.createGain();
    vibG.gain.value = f * ratio * 0.0025;
    vib.connect(vibG).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.value = amp / voices.length;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(lp);
    o.start(t);
    vib.start(t);
    o.stop(end);
    vib.stop(end);
  }
  window.setTimeout(() => master.disconnect(), (end - ctx.currentTime + 0.5) * 1000);
}

/** Soft low "tok" of a stone surfacing, with a rising shimmer. */
export function stoneRise(ctx: AudioContext, dest: AudioNode, i: number, pan: number): void {
  const t = ctx.currentTime + 0.02;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(110, t + 0.25);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  const p = panner(ctx, pan, dest);
  o.connect(g).connect(p);
  o.start(t);
  o.stop(t + 0.5);
  bell(ctx, dest, PENTA[i % PENTA.length] / 2, 0.025, pan, 3, 3000, 0.05);
}

/** Tiny UI tick for the interact prompt (A5, dark and short: never mistaken for the tune). */
export function softTick(ctx: AudioContext, dest: AudioNode): void {
  bell(ctx, dest, 880, 0.008, 0, 0.6, 1800);
}
