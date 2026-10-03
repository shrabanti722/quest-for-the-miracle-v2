/**
 * Valley of Thoughts sounds: muffled, intimate, never scary, never triumphant.
 * Everything pitched sits in G major / E minor (the recurring tune moves on G · D · B); no G♯.
 *   valleyPad     a slow, open pad under the recurring tune (Em7 · Cmaj7 · G add9 · Am7)
 *   valleyWind    low misty air
 *   streamBed     the small stream by the stepping stones (level follows distance)
 *   echoStep      the subtle echo of the traveller's own footsteps (GDD §10: "the valley adds subtle footstep echoes")
 *   ghostStep     faint, low-passed footsteps of the doubles (out of step with the traveller)
 *   peelBreath    a barely-there airy breath when a double steps out of the traveller (v1)
 *   beckonAir     a barely-there airy shimmer when the hurried one beckons
 *   fogWhoosh     the soft rush of the fog closing in (a loop, v1) with a low E under it
 *   mergeAir      a slow rising swell of air as the quiet one dissolves into the traveller
 *   resolveBloom  a soft G add9 chord blooming under the light (quiet, not triumphant)
 *   fogBreath     a soft exhale of air as the fog lifts
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import { pad, wind, type Bed } from './beds';
import { loopSource, rand } from './noise';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function panner(ctx: AudioContext, pan: number, dest: AudioNode): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

/** E minor / G major colours (Em7 · Cmaj7 · G add9 · Am7): consonant with the tune's G · D · B, still open. */
export const valleyPad: BedFactory = (ctx, dest) =>
  pad(
    ctx,
    dest,
    [
      [40, 47, 55, 62],
      [36, 43, 52, 59],
      [43, 50, 57, 59],
      [45, 52, 55, 60],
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

/** A double stepping out of the traveller: a soft rising breath (v1). */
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
    g.gain.linearRampToValueAtTime(0.014, t + 0.35);
    g.gain.linearRampToValueAtTime(0, t + 1.1);
    const p = panner(ctx, pan, dest);
    s.connect(bp).connect(g).connect(p);
    s.start(t, Math.random() * 2);
    s.stop(t + 1.2);
    window.setTimeout(() => p.disconnect(), 1500);
  };
}

/** The fog closing in (a loop): a soft rush of air sweeping across, a low E under it (v1). */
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
  // a low, soft E under it (the pad's tonic colour)
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = midi(40);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(0.02, t + dur * 0.5);
  og.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(og).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.1);
  window.setTimeout(() => p.disconnect(), (dur + 0.5) * 1000);
};

/** The quiet one dissolving into the traveller: a slow swell of bright air (unpitched; the tune carries the melody). */
export const mergeAir: OneShot = (ctx, dest, noise) => {
  const t = ctx.currentTime + 0.02;
  const dur = 3.6;
  const s = ctx.createBufferSource();
  s.buffer = noise.pink;
  s.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.8);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.022, t + dur * 0.75);
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(bp).connect(g).connect(dest);
  s.start(t, Math.random() * 2);
  s.stop(t + dur + 0.1);
};

/** G add9 blooming in as the light spreads: soft, low-passed, slow (not a fanfare). */
export const resolveBloom: OneShot = (ctx, dest) => {
  const t = ctx.currentTime + 0.05;
  const attack = 2.6;
  const hold = 3.5;
  const rel = 8;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(1400, t + attack + hold * 0.5);
  lp.frequency.linearRampToValueAtTime(700, t + attack + hold + rel);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.05, t + attack);
  master.gain.setValueAtTime(0.05, t + attack + hold);
  master.gain.linearRampToValueAtTime(0, t + attack + hold + rel);
  lp.connect(master).connect(dest);
  // G2 · D3 · B3 · D4 · A4 · B4
  const notes = [43, 50, 59, 62, 69, 71];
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
