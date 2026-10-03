/**
 * Valley of Thoughts sounds: muffled, intimate, never scary, never triumphant.
 *   valleyPad     a slow, open pad that sits under the shared chime motif (E / A colours)
 *   valleyWind    low misty air
 *   streamBed     the small stream by the stepping stones (level follows distance)
 *   echoStep      the subtle echo of the traveller's own footsteps (GDD §10: "the valley adds subtle footstep echoes")
 *   ghostStep     faint, low-passed footsteps of the doubles (out of step with the traveller)
 *   beckonAir     a barely-there airy shimmer when the hurried one beckons
 *   fogBreath     a soft exhale of air as the fog thins (no reward sound: the motif carries recognition)
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import { pad, wind, type Bed } from './beds';
import { loopSource, rand } from './noise';

function panner(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/** E6 / A add9 colours: consonant with the motif (E · B · G♯ · E), still open and unresolved. */
export const valleyPad: BedFactory = (ctx, dest) =>
  pad(
    ctx,
    dest,
    [
      [40, 47, 56, 61],
      [45, 52, 56, 59],
      [37, 49, 56, 59],
      [45, 52, 59, 64],
    ],
    24,
    0.026,
    620,
  );

export const valleyWind: BedFactory = (ctx, dest, noise) => wind(ctx, dest, noise, 0.03, 240);

/** The small stream: band-passed brown + white noise with a slow burble. setLevel(0..1). */
export const streamBed: BedFactory = (ctx, dest, noise): Bed => {
  const src = loopSource(ctx, noise.brown, 1);
  const hi = loopSource(ctx, noise.white, 0.8);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 520;
  bp.Q.value = 0.6;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 2600;
  hp.Q.value = 1.2;
  const hg = ctx.createGain();
  hg.gain.value = 0.12;
  const level = ctx.createGain();
  level.gain.value = 0;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
  src.connect(bp).connect(level);
  hi.connect(hp).connect(hg).connect(level);
  level.connect(out).connect(dest);
  src.start();
  hi.start();
  let next = 0;
  return {
    out,
    tick(now) {
      if (now < next) return;
      next = now + rand(0.6, 1.6);
      bp.frequency.setTargetAtTime(rand(380, 700), now, 0.4);
      hg.gain.setTargetAtTime(rand(0.06, 0.16), now, 0.3);
    },
    setLevel(v) {
      level.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * 0.09, ctx.currentTime, 0.5);
    },
    stop(fade = 3) {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + fade);
      window.setTimeout(() => {
        try {
          src.stop();
          hi.stop();
        } catch {
          /* stopped */
        }
        out.disconnect();
      }, (fade + 0.2) * 1000);
    },
  };
};

/** A soft, delayed, darker copy of a footstep: the valley answering. */
export function echoStep(pan: number, gain: number, delay: number): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noise.white;
    s.playbackRate.value = rand(0.8, 0.95);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = rand(520, 700);
    bp.Q.value = 1.0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    const p = panner(ctx, pan, dest);
    s.connect(bp).connect(lp).connect(g).connect(p);
    s.start(t, Math.random() * 3);
    s.stop(t + 0.26);
    window.setTimeout(() => p.disconnect(), (delay + 0.6) * 1000);
  };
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

/** Airy, high and very quiet: the hurried one turning to beckon. */
export function beckonAir(pan: number): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.01;
    const s = ctx.createBufferSource();
    s.buffer = noise.pink;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(4200, t + 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.01, t + 0.15);
    g.gain.linearRampToValueAtTime(0, t + 0.8);
    const p = panner(ctx, pan, dest);
    s.connect(bp).connect(g).connect(p);
    s.start(t, Math.random() * 2);
    s.stop(t + 0.9);
    window.setTimeout(() => p.disconnect(), 1300);
  };
}

/** The fog thinning: a long, soft exhale of air (falling band of pink noise). */
export const fogBreath: OneShot = (ctx, dest, noise) => {
  const t = ctx.currentTime + 0.02;
  const dur = 5.5;
  const s = ctx.createBufferSource();
  s.buffer = noise.pink;
  s.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.6;
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.exponentialRampToValueAtTime(260, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03, t + 1.6);
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(bp).connect(g).connect(dest);
  s.start(t);
  s.stop(t + dur + 0.1);
};
