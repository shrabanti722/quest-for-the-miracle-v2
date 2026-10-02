/**
 * Village sounds (dusk): a quiet bed of soft wind and distant crickets.
 * Owned by the village world; AudioDirector builds the 'village' soundscape from
 * `villageBed`. A far bell or dog can be added here later; keep it quiet.
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import { wind, type Bed } from './beds';
import { loopSource, rand } from './noise';

/** Distant crickets: groups of short, high, band-limited sine chirps, sparse and soft. */
export const crickets: BedFactory = (ctx, dest): Bed => {
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 5);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5200;
  lp.connect(out).connect(dest);
  let next = 0;
  let stopped = false;
  const chirp = (t: number, f: number, gain: number, pan: number) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(lp);
    o.start(t);
    o.stop(t + 0.06);
  };
  return {
    out,
    tick(now) {
      if (stopped || now < next) return;
      next = now + rand(0.6, 2.2);
      const f = rand(4200, 4700);
      const pan = rand(-0.8, 0.8);
      const gain = rand(0.003, 0.007);
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) chirp(now + 0.03 + i * 0.07, f, gain, pan);
    },
    stop(fade = 3) {
      stopped = true;
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + fade);
      window.setTimeout(() => out.disconnect(), (fade + 0.3) * 1000);
    },
  };
};

/** The village bed: soft low wind + crickets. */
export const villageBed: BedFactory = (ctx, dest, noise): Bed => {
  const w = wind(ctx, dest, noise, 0.028, 300);
  const c = crickets(ctx, dest, noise);
  return {
    out: w.out,
    tick(now) {
      w.tick?.(now);
      c.tick?.(now);
    },
    stop(fade) {
      w.stop(fade);
      c.stop(fade);
    },
  };
};

/** The cloud bank parting overhead (village): a slow airy swell. */
export const skySwell: OneShot = (ctx, dest, noise) => {
  const s = loopSource(ctx, noise.pink, 1);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.7;
  const t = ctx.currentTime + 0.02;
  bp.frequency.setValueAtTime(380, t);
  bp.frequency.exponentialRampToValueAtTime(900, t + 3.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03, t + 1.6);
  g.gain.linearRampToValueAtTime(0, t + 4.2);
  s.connect(bp).connect(g).connect(dest);
  s.start(t);
  s.stop(t + 4.4);
  window.setTimeout(() => g.disconnect(), 5000);
};
