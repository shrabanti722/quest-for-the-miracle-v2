/**
 * The Clearing's own sounds: leaves settling and a glint for each star in the pool. Used via
 * audio.play(bus, shot). The awakening's music (from the sit to the invitation) is synths/finale.ts
 * (audio.finale()); all in G major / E minor.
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
