/**
 * The Silent Sky's own sounds (v2). Almost nothing: a slow open night pad, a glint as
 * each star of the journey constellation appears, a thin drone while it is drawn, the
 * hush of a shooting star (small overlooks), and a warm swell when the final tree
 * appears on the horizon. Used via audio.play(bus, shot) / audio.addBed(bus, make).
 */

/** The plateau's pad (music bus): open voicings in E minor / G major (Em add9 · C add9 · G · D), very slow, very quiet. */
export const skyPad: BedFactory = (ctx, dest) =>
  pad(
    ctx,
    dest,
    [
      [52, 59, 66, 71],
      [48, 55, 62, 67],
      [43, 50, 59, 62],
      [50, 57, 62, 66],
    ],
    30,
    0.02,
    720,
  );
import type { BedFactory, OneShot } from '../AudioDirector';
import { pad, type Bed } from './beds';
import { loopSource, rand } from './noise';

/** G major pentatonic (the tune's key), high and glassy: D6 E6 G6 A6 B6 D7. */
const GLINT = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53, 2349.32];

function panTo(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/** A barely-there glass tone for a star appearing. */
export function starGlint(pan: number, gain = 0.006, idx = -1): OneShot {
  return (ctx, dest) => {
    const t = ctx.currentTime + 0.02;
    const p = panTo(ctx, pan, dest);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.connect(p);
    const f = idx >= 0 ? GLINT[idx % GLINT.length] : GLINT[Math.floor(Math.random() * GLINT.length)];
    for (const [ratio, amp, dec] of [
      [1, 1, 2.8],
      [1.003, 0.5, 3.4],
      [2.0, 0.12, 1.2],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + dec + 0.1);
    }
    window.setTimeout(() => p.disconnect(), 4000);
  };
}

/** A shooting star: a soft airy hush sweeping across the stereo field. */
export function shootingHush(panFrom: number, panTo_: number, gain = 0.012): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.02;
    const dur = 1.1;
    const s = loopSource(ctx, noise.pink, 1);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(3600, t);
    bp.frequency.exponentialRampToValueAtTime(900, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, panFrom)), t);
    p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, panTo_)), t + dur);
    s.connect(bp).connect(g).connect(p).connect(dest);
    s.start(t);
    s.stop(t + dur + 0.1);
    window.setTimeout(() => p.disconnect(), (dur + 0.5) * 1000);
  };
}

/**
 * A thin high drone (E-B-E-F♯-B: E minor add9, under the tune's G–D–B) that breathes very slowly. Silent until setLevel();
 * it is created when the stars begin to gather and stopped with the soundscape.
 */
export const skyDrone: BedFactory = (ctx, dest): Bed => {
  const out = ctx.createGain();
  out.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.connect(out).connect(dest);
  const oscs: OscillatorNode[] = [];
  for (const [f, a] of [
    [329.63, 0.5],
    [493.88, 0.32],
    [659.25, 0.26],
    [739.99, 0.12],
    [987.77, 0.08],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * (1 + rand(-0.0015, 0.0015));
    const g = ctx.createGain();
    g.gain.value = a;
    // each partial breathes on its own slow cycle
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rand(0.04, 0.09);
    const lg = ctx.createGain();
    lg.gain.value = a * 0.45;
    lfo.connect(lg).connect(g.gain);
    o.connect(g).connect(lp);
    o.start();
    lfo.start();
    oscs.push(o, lfo);
  }
  return {
    out,
    setLevel(v: number) {
      out.gain.setTargetAtTime(v, ctx.currentTime, 2.5);
    },
    stop(fade = 3) {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + fade);
      window.setTimeout(
        () => {
          oscs.forEach((o) => {
            try {
              o.stop();
            } catch {
              /* already stopped */
            }
          });
          out.disconnect();
        },
        (fade + 0.2) * 1000,
      );
    },
  };
};

/** A warm, slow chord that opens like light (G, B, D, G, A, D: G major add9): the tree on the horizon. */
export const dawnSwell: OneShot = (ctx, dest) => {
  const t = ctx.currentTime + 0.05;
  const attack = 7;
  const hold = 5;
  const rel = 9;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(2200, t + attack + hold);
  const m = ctx.createGain();
  m.gain.setValueAtTime(0, t);
  m.gain.linearRampToValueAtTime(0.045, t + attack);
  m.gain.setValueAtTime(0.045, t + attack + hold);
  m.gain.linearRampToValueAtTime(0, t + attack + hold + rel);
  lp.connect(m).connect(dest);
  const end = t + attack + hold + rel + 0.2;
  for (const [f, a, type] of [
    [196.0, 0.5, 'sine'],
    [246.94, 0.3, 'sine'],
    [293.66, 0.32, 'triangle'],
    [392.0, 0.28, 'sine'],
    [440.0, 0.14, 'sine'],
    [587.33, 0.1, 'sine'],
  ] as const) {
    for (const det of [-0.002, 0.002]) {
      const o = ctx.createOscillator();
      o.type = type;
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
