/**
 * Valley of Doubt sounds: muffled, intimate, never scary.
 *   ghostStep   faint, low-passed footsteps of the doubles (panned, out of step with the traveller)
 *   peelBreath  a barely-there airy breath when a double steps out of the traveller
 *   fogWhoosh   the soft rush of the fog closing in (the loop)
 *   mergeShimmer  a slow rising shimmer as the still one dissolves into the traveller
 *   resolveBloom  the unresolved valley pad finally resolving into a warm consonant chord
 *   resolvedBeds  quiet wind + a consonant pad for the cleared valley
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import { pad, wind } from './beds';
import { rand } from './noise';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function panner(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

export function ghostStep(pan: number, gain: number): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.005;
    const s = ctx.createBufferSource();
    s.buffer = noise.white;
    s.playbackRate.value = rand(0.7, 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = rand(650, 900);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = rand(380, 520);
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    const p = panner(ctx, pan, dest);
    s.connect(lp).connect(bp).connect(g).connect(p);
    s.start(t, Math.random() * 3);
    s.stop(t + 0.2);
    window.setTimeout(() => p.disconnect(), 400);
  };
}

export function peelBreath(pan: number): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.01;
    const s = ctx.createBufferSource();
    s.buffer = noise.pink;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.012, t + 0.35);
    g.gain.linearRampToValueAtTime(0, t + 1.1);
    const p = panner(ctx, pan, dest);
    s.connect(bp).connect(g).connect(p);
    s.start(t, Math.random() * 2);
    s.stop(t + 1.2);
    window.setTimeout(() => p.disconnect(), 1500);
  };
}

export const fogWhoosh: OneShot = (ctx, dest, noise) => {
  const t = ctx.currentTime + 0.02;
  const dur = 3.2;
  const s = ctx.createBufferSource();
  s.buffer = noise.pink;
  s.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.7;
  bp.frequency.setValueAtTime(260, t);
  bp.frequency.exponentialRampToValueAtTime(900, t + dur * 0.45);
  bp.frequency.exponentialRampToValueAtTime(220, t + dur);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.07, t + dur * 0.45);
  g.gain.linearRampToValueAtTime(0, t + dur);
  // a slow stereo sweep, as if the fog passes through
  const p = ctx.createStereoPanner();
  p.pan.setValueAtTime(-0.5, t);
  p.pan.linearRampToValueAtTime(0.5, t + dur);
  s.connect(bp).connect(lp).connect(g).connect(p).connect(dest);
  s.start(t);
  s.stop(t + dur + 0.1);
  // a low, soft tone under it (consonant with the valley pad's F)
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = midi(41);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(0.02, t + dur * 0.5);
  og.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(og).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.1);
  window.setTimeout(() => p.disconnect(), (dur + 0.5) * 1000);
};

export const mergeShimmer: OneShot = (ctx, dest) => {
  const t = ctx.currentTime + 0.02;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  lp.connect(dest);
  [69, 72, 76, 81].forEach((n, i) => {
    const at = t + i * 0.42;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(midi(n) * 0.985, at);
    o.frequency.linearRampToValueAtTime(midi(n), at + 1.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.011, at + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 4.2);
    const p = ctx.createStereoPanner();
    p.pan.value = (i - 1.5) * 0.25;
    o.connect(g).connect(p).connect(lp);
    o.start(at);
    o.stop(at + 4.4);
  });
  window.setTimeout(() => lp.disconnect(), 7000);
};

/** F major add9 swelling in: the valley's question answered. */
export const resolveBloom: OneShot = (ctx, dest) => {
  const t = ctx.currentTime + 0.05;
  const attack = 3;
  const hold = 4;
  const rel = 9;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(1500, t + attack + hold * 0.5);
  lp.frequency.linearRampToValueAtTime(700, t + attack + hold + rel);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.07, t + attack);
  master.gain.setValueAtTime(0.07, t + attack + hold);
  master.gain.linearRampToValueAtTime(0, t + attack + hold + rel);
  lp.connect(master).connect(dest);
  const notes = [41, 48, 57, 60, 67, 72];
  const end = t + attack + hold + rel + 0.2;
  notes.forEach((n, i) => {
    for (const [type, det] of [
      ['triangle', -4],
      ['sine', 5],
    ] as [OscillatorType, number][]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = midi(n);
      o.detune.value = det;
      const g = ctx.createGain();
      g.gain.value = (i === 0 ? 1.2 : 1) / notes.length / 2;
      const p = ctx.createStereoPanner();
      p.pan.value = (i / (notes.length - 1) - 0.5) * 0.7;
      o.connect(g).connect(p).connect(lp);
      o.start(t + i * 0.25);
      o.stop(end);
    }
  });
  window.setTimeout(() => master.disconnect(), (end - ctx.currentTime + 0.5) * 1000);
};

/** The cleared valley: a softer wind and a consonant pad (F add9 ↔ B♭ maj9). */
export const resolvedWind: BedFactory = (ctx, dest, noise) => wind(ctx, dest, noise, 0.022, 260);
export const resolvedPad: BedFactory = (ctx, dest) =>
  pad(
    ctx,
    dest,
    [
      [41, 48, 57, 60, 67],
      [46, 53, 57, 62, 65],
    ],
    22,
    0.028,
    760,
  );
