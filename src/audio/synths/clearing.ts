/**
 * The Clearing's own sounds: leaves settling, a glint for each star in the pool,
 * and a warm, restrained swell when the light becomes visible within the traveller.
 * Used via audio.play(bus, shot). The tune itself is shared (WorldScene.motif); all in G major / E minor.
 */
import type { OneShot } from '../AudioDirector';
import { loopSource } from './noise';

export { starGlint as poolGlint } from './sky';

/** A few leaves settling: soft, papery, very quiet noise touches. */
export function leafSettle(pan = 0, gain = 0.01): OneShot {
  return (ctx, dest, noise) => {
    const t0 = ctx.currentTime + 0.02;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * (0.35 + Math.random() * 0.5);
      const s = loopSource(ctx, noise.pink, 0.8 + Math.random() * 0.6);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400 + Math.random() * 1800;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * (0.6 + Math.random() * 0.4), t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      s.connect(bp).connect(g).connect(p);
      s.start(t);
      s.stop(t + 0.32);
    }
    window.setTimeout(() => p.disconnect(), 4000);
  };
}

/** The light within: a G-major chord (G D G B D) that opens slowly under the awakening (the tune's key). */
export const warmBloom: OneShot = (ctx, dest) => {
  const t = ctx.currentTime + 0.05;
  const attack = 3.5;
  const hold = 4;
  const rel = 7;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(420, t);
  lp.frequency.linearRampToValueAtTime(1800, t + attack + hold);
  const m = ctx.createGain();
  m.gain.setValueAtTime(0, t);
  m.gain.linearRampToValueAtTime(0.04, t + attack);
  m.gain.setValueAtTime(0.04, t + attack + hold);
  m.gain.linearRampToValueAtTime(0, t + attack + hold + rel);
  lp.connect(m).connect(dest);
  const end = t + attack + hold + rel + 0.2;
  for (const [f, a] of [
    [196.0, 0.5],
    [293.66, 0.32],
    [392.0, 0.3],
    [493.88, 0.16],
    [587.33, 0.12],
  ] as const) {
    for (const det of [-0.0025, 0.0025]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * (1 + det);
      const g = ctx.createGain();
      g.gain.value = a * 0.5;
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(end);
    }
  }
  window.setTimeout(() => m.disconnect(), (end - ctx.currentTime + 0.5) * 1000);
};
