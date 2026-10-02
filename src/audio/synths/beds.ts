/**
 * Continuous ambient beds: wind, leaf rustle, water lapping, pad drones.
 * Each returns a controller; `stop(fade)` releases and disconnects.
 */
import { loopSource, rand, type NoiseBank } from './noise';

export interface Bed {
  out: GainNode;
  stop(fade?: number): void;
  tick?(now: number): void;
  setLevel?(v: number): void;
}

function release(ctx: AudioContext, out: GainNode, nodes: AudioScheduledSourceNode[], fade: number): void {
  const t = ctx.currentTime;
  out.gain.cancelScheduledValues(t);
  out.gain.setValueAtTime(out.gain.value, t);
  out.gain.linearRampToValueAtTime(0, t + fade);
  window.setTimeout(() => {
    nodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    });
    out.disconnect();
  }, (fade + 0.2) * 1000);
}

/** Wind: band-passed pink noise with slow random gusts. */
export function wind(ctx: AudioContext, dest: AudioNode, noise: NoiseBank, level = 0.08, center = 420): Bed {
  const src = loopSource(ctx, noise.pink, 0.9);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = center;
  bp.Q.value = 0.5;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  const gust = ctx.createGain();
  gust.gain.value = level * 0.6;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
  src.connect(bp).connect(lp).connect(gust).connect(out).connect(dest);
  src.start();
  let next = 0;
  return {
    out,
    tick(now) {
      if (now < next) return;
      const dur = rand(3, 8);
      next = now + dur;
      gust.gain.setTargetAtTime(level * rand(0.35, 1.1), now, dur / 3);
      bp.frequency.setTargetAtTime(center * rand(0.65, 1.5), now, dur / 3);
    },
    setLevel(v) {
      level = v;
    },
    stop(fade = 3) {
      release(ctx, out, [src], fade);
    },
  };
}

/** Leaf rustle that follows player movement (setLevel 0..1). */
export function rustle(ctx: AudioContext, dest: AudioNode, noise: NoiseBank): Bed {
  const src = loopSource(ctx, noise.white, 1);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2400;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6500;
  const amt = ctx.createGain();
  amt.gain.value = 0;
  const out = ctx.createGain();
  out.gain.value = 1;
  src.connect(hp).connect(lp).connect(amt).connect(out).connect(dest);
  src.start();
  return {
    out,
    setLevel(v) {
      amt.gain.setTargetAtTime(v * 0.018, ctx.currentTime, 0.25);
    },
    stop(fade = 2) {
      release(ctx, out, [src], fade);
    },
  };
}

/** Water lapping: low-passed brown noise with slow swells, plus occasional plips. */
export function water(ctx: AudioContext, dest: AudioNode, noise: NoiseBank, level = 0.12): Bed {
  const src = loopSource(ctx, noise.brown, 1);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const swell = ctx.createGain();
  swell.gain.value = level * 0.5;
  const fizzSrc = loopSource(ctx, noise.white, 1);
  const fizzBp = ctx.createBiquadFilter();
  fizzBp.type = 'bandpass';
  fizzBp.frequency.value = 1800;
  fizzBp.Q.value = 0.8;
  const fizz = ctx.createGain();
  fizz.gain.value = 0.004;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
  src.connect(lp).connect(swell).connect(out);
  fizzSrc.connect(fizzBp).connect(fizz).connect(out);
  out.connect(dest);
  src.start();
  fizzSrc.start();
  let next = 0;
  let nextPlip = 0;
  let agitation = 0.5;
  return {
    out,
    tick(now) {
      if (now >= next) {
        const dur = rand(1.8, 4.2);
        next = now + dur;
        swell.gain.setTargetAtTime(level * rand(0.3, 1) * (0.5 + agitation), now, dur / 2.5);
        lp.frequency.setTargetAtTime(rand(300, 520) + agitation * 300, now, dur / 2);
        fizz.gain.setTargetAtTime(0.002 + agitation * 0.01 * Math.random(), now, dur / 2);
      }
      if (now >= nextPlip) {
        nextPlip = now + rand(2.5, 7) / (0.5 + agitation);
        plip(ctx, out, 0.02 + agitation * 0.02);
      }
    },
    setLevel(v) {
      agitation = v;
    },
    stop(fade = 3) {
      release(ctx, out, [src, fizzSrc], fade);
    },
  };
}

export function plip(ctx: AudioContext, dest: AudioNode, gain = 0.03): void {
  const t = ctx.currentTime + 0.01;
  const o = ctx.createOscillator();
  o.type = 'sine';
  const f = rand(700, 1200);
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  const p = ctx.createStereoPanner();
  p.pan.value = rand(-0.6, 0.6);
  o.connect(g).connect(p).connect(dest);
  o.start(t);
  o.stop(t + 0.2);
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * Sparse pad: soft detuned voices through a low-pass, slow attack/release.
 * `chords` are MIDI note lists; one chord every `period` seconds.
 */
export function pad(ctx: AudioContext, dest: AudioNode, chords: number[][], period = 20, level = 0.03, cutoff = 900): Bed {
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 6);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.Q.value = 0.3;
  lp.connect(out).connect(dest);
  const live: OscillatorNode[] = [];
  let idx = 0;
  let next = 0;
  const playChord = (now: number) => {
    const notes = chords[idx % chords.length];
    idx++;
    const attack = period * 0.35;
    const hold = period * 0.45;
    const rel = period * 0.55;
    notes.forEach((n, i) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(level / notes.length, now + attack);
      g.gain.setValueAtTime(level / notes.length, now + attack + hold);
      g.gain.linearRampToValueAtTime(0, now + attack + hold + rel);
      const pan = ctx.createStereoPanner();
      pan.pan.value = (i / Math.max(1, notes.length - 1) - 0.5) * 0.6;
      g.connect(pan).connect(lp);
      for (const [type, det] of [
        ['triangle', -5],
        ['sine', 6],
      ] as [OscillatorType, number][]) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = midi(n);
        o.detune.value = det;
        o.connect(g);
        o.start(now);
        o.stop(now + attack + hold + rel + 0.5);
        live.push(o);
        o.onended = () => {
          const k = live.indexOf(o);
          if (k >= 0) live.splice(k, 1);
          g.disconnect();
        };
      }
    });
  };
  return {
    out,
    tick(now) {
      if (now >= next) {
        playChord(now + 0.05);
        next = now + period * 0.8;
      }
    },
    setLevel(v) {
      level = v;
    },
    stop(fade = 5) {
      release(ctx, out, [...live], fade);
    },
  };
}
