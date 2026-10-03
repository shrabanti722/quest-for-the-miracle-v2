/**
 * Mountain of Echoes: the gust bed (a thin, high wind the scene swells for each of the two
 * gusts of the climb; v2.2: a gust pushes a traveller who walks into it back a little), the
 * small tone of the light appearing beside the shadow, a pebble tumbling over the summit's
 * lip into the cloud (the dead end), and the warm low chord as the light touches the
 * traveller's chest. Everything is kept quiet and rounded: the wind should feel like breath,
 * not noise.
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

/** The light appearing right beside the traveller: one small, high, clear tone (E6, then B6: in the tune's key). */
export function lightAppears(ctx: AudioContext, dest: AudioNode): void {
  bell(ctx, dest, 1318.51, 0.03, 0.1, 6, 3200);
  bell(ctx, dest, 1975.53, 0.012, 0.15, 5, 3200, 0.9);
}

/**
 * A pebble tumbling over the lip into the cloud: four small dry clicks, each softer, duller and a
 * little later than the last (it falls away), then nothing. `pan` toward the lip.
 */
export function pebbleFall(pan = 0.2): (ctx: AudioContext, dest: AudioNode, noise: NoiseBank) => void {
  return (ctx, dest, noise) => {
    const t0 = ctx.currentTime + 0.02;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    const hits = [0, 0.19, 0.46, 0.86];
    hits.forEach((dt, i) => {
      const t = t0 + dt + rand(-0.02, 0.02);
      const src = ctx.createBufferSource();
      src.buffer = noise.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600 / (1 + i * 0.55);
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      const peak = 0.05 / (1 + i * 1.1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07 + i * 0.02);
      src.connect(bp).connect(g).connect(p);
      src.start(t, Math.random() * 1.5);
      src.stop(t + 0.14 + i * 0.03);
    });
    window.setTimeout(() => p.disconnect(), 1600);
  };
}

/** The light touches the traveller's chest: a warm, low chord that swells and fades (A3 E4 A4 E5). */
export function lightTouches(ctx: AudioContext, dest: AudioNode): void {
  const t = ctx.currentTime + 0.05;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  lp.connect(dest);
  for (const [f, g] of [
    [220, 0.022],
    [329.6, 0.016],
    [440, 0.011],
    [659.3, 0.005],
  ] as [number, number][]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0, t);
    gn.gain.linearRampToValueAtTime(g, t + 1.1);
    gn.gain.setTargetAtTime(0, t + 1.5, 1.3);
    o.connect(gn).connect(lp);
    o.start(t);
    o.stop(t + 8);
  }
  window.setTimeout(() => lp.disconnect(), 8500);
}
