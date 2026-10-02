/**
 * Mountain of Effort: the gust bed (a thin, high wind the scene swells before
 * and during each gust) and the two soft tones of the summit light.
 * Everything is kept quiet and rounded: the wind should feel like breath, not noise.
 */
import type { Bed } from './beds';
import { loopSource, rand, type NoiseBank } from './noise';
import { bell } from './oneshots';

/** Gust bed: setLevel(0..1) swells a band of high wind with a faint whistle on top. */
export function gustBed(ctx: AudioContext, dest: AudioNode, noise: NoiseBank): Bed {
  const src = loopSource(ctx, noise.pink, 1);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 260;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 650;
  bp.Q.value = 0.6;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;
  const body = ctx.createGain();
  body.gain.value = 0;
  // the whistle: a narrow band riding a little higher
  const wsrc = loopSource(ctx, noise.white, 1);
  const wbp = ctx.createBiquadFilter();
  wbp.type = 'bandpass';
  wbp.frequency.value = 1500;
  wbp.Q.value = 14;
  const whistle = ctx.createGain();
  whistle.gain.value = 0;
  const pan = ctx.createStereoPanner();
  pan.pan.value = 0.25; // the wind comes down from the right (the summit side)
  const out = ctx.createGain();
  out.gain.value = 1;
  src.connect(hp).connect(bp).connect(lp).connect(body).connect(pan);
  wsrc.connect(wbp).connect(whistle).connect(pan);
  pan.connect(out).connect(dest);
  src.start();
  wsrc.start();
  let level = 0;
  return {
    out,
    tick(now) {
      // a slow drift so even a held gust breathes
      const v = level * (0.85 + 0.15 * Math.sin(now * 1.7));
      wbp.frequency.setTargetAtTime(1300 + 600 * v + rand(-60, 60), now, 0.6);
    },
    setLevel(v) {
      level = Math.max(0, Math.min(1, v));
      const t = ctx.currentTime;
      body.gain.setTargetAtTime(level * 0.17, t, 0.35);
      bp.frequency.setTargetAtTime(520 + 900 * level, t, 0.5);
      whistle.gain.setTargetAtTime(level * level * 0.012, t, 0.6);
      pan.pan.setTargetAtTime(0.25 - 0.45 * level, t, 0.8); // sweeps past the listener toward the left
    },
    stop(fade = 3) {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + fade);
      window.setTimeout(() => {
        for (const n of [src, wsrc]) {
          try {
            n.stop();
          } catch {
            /* already stopped */
          }
        }
        out.disconnect();
      }, (fade + 0.2) * 1000);
    },
  };
}

/** The light appearing right beside the traveller: one small, high, clear tone. */
export function lightAppears(ctx: AudioContext, dest: AudioNode): void {
  bell(ctx, dest, 1318.5, 0.03, 0.1, 6, 3200);
  bell(ctx, dest, 1975.5, 0.012, 0.15, 5, 3200, 0.9);
}

/** The light touching the chest: a low, warm, slowly blooming chord. */
export function lightTouches(ctx: AudioContext, dest: AudioNode): void {
  const t = ctx.currentTime + 0.05;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  lp.connect(dest);
  for (const [f, g] of [
    [220, 0.024],
    [329.6, 0.018],
    [440, 0.012],
    [659.3, 0.006],
  ] as [number, number][]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0, t);
    gn.gain.linearRampToValueAtTime(g, t + 1.2);
    gn.gain.setTargetAtTime(0, t + 1.6, 1.4);
    o.connect(gn).connect(lp);
    o.start(t);
    o.stop(t + 9);
  }
  window.setTimeout(() => lp.disconnect(), 9500);
}
