/**
 * Mountain of Echoes: the gust bed (a thin, high wind the scene swells now and
 * then; it moves ribbons and grass, never the traveller), the small tone of the
 * light appearing beside the shadow, and the soft flutter of the ribbon that turns
 * toward the valley. Everything is kept quiet and rounded: the wind should feel
 * like breath, not noise.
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

/** The ribbon turning toward the valley: a soft cloth flutter and one low, warm partial. */
export function ribbonTurn(ctx: AudioContext, dest: AudioNode, noise: NoiseBank): void {
  const t = ctx.currentTime + 0.03;
  const src = ctx.createBufferSource();
  src.buffer = noise.pink;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  // a few soft flaps that slow down
  let at = t;
  for (let i = 0; i < 6; i++) {
    const k = 1 - i / 6;
    g.gain.linearRampToValueAtTime(0.05 * k, at + 0.05);
    g.gain.linearRampToValueAtTime(0.008 * k, at + 0.16 + i * 0.04);
    at += 0.2 + i * 0.07;
  }
  g.gain.linearRampToValueAtTime(0, at + 0.3);
  const pan = ctx.createStereoPanner();
  pan.pan.value = 0.2;
  src.connect(bp).connect(g).connect(pan).connect(dest);
  src.start(t, Math.random() * 2);
  src.stop(at + 0.5);
  bell(ctx, dest, 659.3, 0.014, 0.25, 4, 2200, 0.4); // E5: in the motif's key
}
