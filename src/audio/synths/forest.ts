/**
 * Forest of Whispers sounds (owned by the forest world).
 *
 *   brook()        a small babbling stream; setLevel(0..1) = how close the traveller is
 *   glimmerRise    a soft rising shimmer (fireflies lifting from the flowers)
 *   waterGlint     one tiny high glint (the warm light flickering in the stream)
 *   chimeStir      a few very soft rods (the chime stirring before it rings)
 *   slowChime      the chime ringing slowly (the revelation's Unfold): a few rods, unhurried
 *   chimeStrike    one turn of the swinging chime: one or two rods (each strike sends a ring of light)
 *   mistRoll       a soft whoosh: a ring of the chime's sound reaches the exit mist and rolls it back
 *
 * The recurring tune itself is shared (the Revelation's r.peak()); everything here is in G major /
 * E minor with it, and stays a chime (struck rods), never a melody.
 */
import type { BedFactory, OneShot } from '../AudioDirector';
import type { Bed } from './beds';
import { loopSource, rand } from './noise';
import { bell } from './oneshots';

/** Babbling brook: two band-passed noise layers whose bands wander, plus sparse droplets. */
export function brook(maxLevel = 0.05): BedFactory {
  return (ctx, dest, noise): Bed => {
    const out = ctx.createGain();
    out.gain.value = 0;
    const prox = ctx.createGain();
    prox.gain.value = 0;
    prox.connect(out).connect(dest);
    const mk = (buf: AudioBuffer, f: number, q: number, g: number) => {
      const s = loopSource(ctx, buf, 1);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g;
      s.connect(bp).connect(gg).connect(prox);
      s.start();
      return { s, bp, gg };
    };
    const a = mk(noise.pink, 700, 1.4, 0.9);
    const b = mk(noise.white, 2400, 2.2, 0.25);
    const c = mk(noise.brown, 260, 0.8, 0.7);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);
    let next = 0;
    let nextDrop = 0;
    let level = 0;
    const drop = (t: number) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = rand(900, 1700);
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.012 * (0.4 + level), t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g).connect(prox);
      o.start(t);
      o.stop(t + 0.12);
    };
    return {
      out,
      tick(now) {
        if (now >= next) {
          const dur = rand(0.25, 0.7);
          next = now + dur;
          a.bp.frequency.setTargetAtTime(rand(520, 980), now, dur / 2);
          b.bp.frequency.setTargetAtTime(rand(1800, 3200), now, dur / 2);
          a.gg.gain.setTargetAtTime(rand(0.6, 1.1), now, dur / 2);
        }
        if (now >= nextDrop && level > 0.05) {
          nextDrop = now + rand(0.15, 0.9);
          drop(now + 0.02);
        }
      },
      setLevel(v) {
        level = Math.max(0, Math.min(1, v));
        prox.gain.setTargetAtTime(maxLevel * level, ctx.currentTime, 0.4);
      },
      stop(fade = 3) {
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(out.gain.value, t);
        out.gain.linearRampToValueAtTime(0, t + fade);
        window.setTimeout(() => {
          for (const n of [a.s, b.s, c.s]) {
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
  };
}

/** Fireflies lifting from the flowers: a soft rising five-note shimmer. */
export function glimmerRise(pan = 0): OneShot {
  return (ctx, dest) => {
    const notes = [1318.51, 1567.98, 1760.0, 1975.53, 2349.32]; // E6 G6 A6 B6 D7: G major pentatonic (the tune's key)
    notes.forEach((f, i) => bell(ctx, dest, f, 0.008 * (1 - i * 0.12), pan + rand(-0.2, 0.2), 2.2, 5200, i * 0.14 + rand(0, 0.04)));
  };
}

/** The warm light flickering in the stream: one tiny glint and its echo (B6: the tune's B). */
export function waterGlint(pan = 0): OneShot {
  return (ctx, dest) => {
    bell(ctx, dest, 1975.53, 0.012, pan, 2.6, 4200, 0);
    bell(ctx, dest, 1975.53, 0.005, pan, 2.2, 3000, 0.42);
  };
}

/**
 * The chime ringing slowly (the revelation): `strikes` rods, 0.45–0.8 s apart, softening as the
 * swing settles; low-passed so it stays a wooden-bamboo chime, not a bright melody.
 */
export function slowChime(pan = 0, strikes = 6, gain = 0.05): OneShot {
  return (ctx, dest) => {
    const rods = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53]; // D6 E6 G6 A6 B6
    let when = 0;
    let last = -1;
    for (let i = 0; i < strikes; i++) {
      let k = Math.floor(rand(0, rods.length));
      if (k === last) k = (k + 2) % rods.length;
      last = k;
      const g = gain * (1 - i * 0.11) * rand(0.75, 1);
      bell(ctx, dest, rods[k], g, pan + rand(-0.15, 0.15), rand(3.6, 5), 4200, when);
      when += rand(0.45, 0.8);
    }
  };
}

/** The chime stirring before it rings (stillness building in the clearing). */
export function chimeStir(pan = 0, gain = 0.01): OneShot {
  return (ctx, dest) => {
    const f = [1174.66, 1318.51, 1567.98][Math.floor(Math.random() * 3)]; // D6 E6 G6
    bell(ctx, dest, f, gain, pan, 2.4, 3200, 0);
  };
}

/** One turn of the swinging chime (the revelation): one or two rods, softening strike by strike. */
export function chimeStrike(pan = 0, n = 0, gain = 0.04): OneShot {
  return (ctx, dest) => {
    const rods = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53]; // D6 E6 G6 A6 B6
    const g = gain * Math.max(0.45, 1 - n * 0.09);
    const a = (n * 2 + Math.floor(rand(0, 2))) % rods.length;
    bell(ctx, dest, rods[a], g * rand(0.8, 1), pan + rand(-0.12, 0.12), rand(3.4, 4.6), 4200, 0);
    if (Math.random() < 0.6) bell(ctx, dest, rods[(a + 2) % rods.length], g * 0.55, pan + rand(-0.15, 0.15), rand(3, 4), 3800, rand(0.1, 0.22));
  };
}

/** A ring of the chime's sound reaches the exit mist and rolls it back: a soft, airy whoosh. */
export function mistRoll(pan = 0.4, gain = 0.03): OneShot {
  return (ctx, dest, noise) => {
    const t = ctx.currentTime + 0.02;
    const dur = 1.9;
    const s = ctx.createBufferSource();
    s.buffer = noise.pink;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(320, t);
    bp.frequency.exponentialRampToValueAtTime(1100, t + dur * 0.4);
    bp.frequency.exponentialRampToValueAtTime(260, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, pan - 0.25), t);
    p.pan.linearRampToValueAtTime(Math.min(1, pan + 0.3), t + dur);
    s.connect(bp).connect(lp).connect(g).connect(p).connect(dest);
    s.start(t);
    s.stop(t + dur + 0.1);
  };
}
