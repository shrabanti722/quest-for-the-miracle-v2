/**
 * Lake of Reflections sounds (lake-owned). Soft, watery, never sharp.
 *   droplet(pan, gain)   Touch the water: a round drop and a short ring of the surface
 *   starGlint(i, pan)    one reflected star of the line sharpening (high glass bell, pentatonic)
 *   settleSwell()        the water going still: a slow airy swell that fades (muted cue: caption)
 *   lakePad              a very quiet open-fifth pad under the water bed (added on entry)
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import { pad } from './beds';
import { rand } from './noise';
import { bell } from './oneshots';

function panner(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

// E major pentatonic, high (the key of the shared motif: E · B · G♯ · E)
const GLINT = [1318.5, 1480.0, 1661.2, 1975.5, 2217.5, 2637.0, 2960.0];

export function droplet(pan: number, gain = 0.05): OneShot {
  return (ctx, dest) => {
    const t = ctx.currentTime + 0.01;
    const p = panner(ctx, pan, dest);
    // the drop: a fast downward sine chirp
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f = rand(900, 1150);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(p);
    o.start(t);
    o.stop(t + 0.2);
    // a soft upward "bloop" after it
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(380, t + 0.07);
    o2.frequency.exponentialRampToValueAtTime(720, t + 0.2);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0, t + 0.07);
    g2.gain.linearRampToValueAtTime(gain * 0.45, t + 0.09);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o2.connect(g2).connect(p);
    o2.start(t + 0.07);
    o2.stop(t + 0.32);
    // the surface ringing out
    bell(ctx, dest, GLINT[Math.floor(rand(0, 3))] / 2, gain * 0.25, pan, 2.4, 2400, 0.12);
    window.setTimeout(() => p.disconnect(), 800);
  };
}

export function starGlint(i: number, pan: number, gain = 0.018): OneShot {
  return (ctx, dest) => bell(ctx, dest, GLINT[i % GLINT.length], gain, pan, 2.6, 6000);
}

export function settleSwell(gain = 0.03): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.02;
    const s = ctx.createBufferSource();
    s.buffer = noise.white;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(1800, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    s.connect(bp).connect(g).connect(dest);
    s.start(t);
    s.stop(t + 3.6);
    // a low consonant fifth underneath
    for (const fr of [164.8, 246.9]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = fr;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(gain * 0.5, t + 1.2);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      o.connect(og).connect(dest);
      o.start(t);
      o.stop(t + 4.4);
    }
  };
}

/** Very quiet lake pad (open fifths on E / A, under the motif), slow. */
export const lakePad: BedFactory = (ctx, dest) =>
  pad(
    ctx,
    dest,
    [
      [52, 59, 64, 71],
      [45, 52, 61, 68],
      [52, 59, 66, 71],
      [47, 54, 61, 66],
    ],
    18,
    0.016,
    700,
  );
