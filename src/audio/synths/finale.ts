/**
 * The finale's music (v2.3, owner 4 October 2026: "the final revelation lacked sound … it is
 * literally the scene everything leads up to; it needs to be more prominent"). The clearing's
 * awakening, from the moment the traveller sits to the invitation, as one piece of music, clearly
 * the fullest and loudest moment of the journey (still soft-edged: no bright attacks, long tails).
 *
 *   sit        (begin)     an E minor (add9) pad breathes in under the hush
 *   unfold     gather()    harp arpeggios begin, sparse and low, rising run by run; the harmony
 *                          lifts to C maj9 halfway
 *   converge   converge()  as the motes gather: D sus2 (the in-breath), the arpeggios quicken and
 *                          climb (celesta mixed in), a slow inhale (noise rising through a band-pass)
 *                          and a shimmer opening upward, the level lifting
 *   bloom      bloom()     home: a full G add9 chord (warm pad over a deep sub swell), a soft choir
 *                          "aah", a cluster of low bells (G2 · B2 · E3 · A3), a soft harp fall; the
 *                          Revelation's peak then plays the tune slowly on the low bell over it
 *                          (motif.ts 'finale', played by r.peak())
 *   tail                   the chord settles into a quiet sustained G add9 glow that carries the
 *                          final line and the invitation; a few soft notes now and then
 *   line       line()      the final line's own cue: an open "ooh" (E3 · B3) breathing in with the
 *                          words, and four harp notes rising slowly (E4 · A4 · B4 · E5)
 *
 * It is a Bed of the 'clearing' soundscape (Music volume, never hushed): Begin meditation or Stay
 * change the soundscape and it fades out. Struck notes never step G → D (the tune stays the tune's).
 */
import type { Bed } from './beds';
import { bellPhrase } from './motif';
import type { NoiseBank } from './noise';
import { CELESTA, choirNote, clamp, FELT, guardNext, HARP, midiHz, pick, rand, space, strike, type PadKind } from './instruments';

// MIDI: G1 31 · C2 36 · D2 38 · E2 40 · G2 43 · B2 47 · C3 48 · D3 50 · E3 52 · G3 55 · A3 57 · B3 59 ·
//       C4 60 · D4 62 · E4 64 · F♯4 66 · G4 67 · A4 69 · B4 71 · C5 72 · D5 74 · E5 76 · A5 81 · B5 83 · E6 88
const EM = { pad: [40, 47, 55, 59, 66], arp: [52, 55, 59, 64, 66, 67, 71, 76] };
const CM = { pad: [36, 48, 55, 59, 62, 64], arp: [55, 59, 60, 64, 67, 71, 72, 76] };
const DS = { pad: [38, 50, 57, 62, 64], arp: [62, 64, 69, 74, 76, 81, 86, 88] };
const HOME = { pad: [43, 50, 55, 59, 62, 69], choir: [55, 59, 62, 67], fall: [88, 83, 81, 76] };
const GLOW = [43, 50, 57, 59, 62];
const TAIL = [64, 69, 71, 76, 79, 81];

interface Held {
  release(seconds: number, at?: number): void;
  level(to: number, seconds: number): void;
}

/** A sustained chord (warm / glass / air voices) that holds until released. */
function held(ctx: BaseAudioContext, dest: AudioNode, notes: number[], level: number, attack: number, kind: PadKind = 'warm', cutoff = 1000, t = ctx.currentTime): Held {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + attack);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.Q.value = 0.3;
  g.connect(lp).connect(dest);
  const srcs: OscillatorNode[] = [];
  notes.forEach((m, i) => {
    const f = midiHz(m);
    const pn = ctx.createStereoPanner();
    pn.pan.value = (i / Math.max(1, notes.length - 1) - 0.5) * 0.7;
    pn.connect(g);
    const types: [OscillatorType, number, number][] = kind === 'glass' ? [['sine', 0, 0.6], ['sine', 5, 0.4]] : [['triangle', -5, 0.6], ['sine', 6, 0.5]];
    for (const [type, cents, w] of types) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = cents;
      const og = ctx.createGain();
      og.gain.value = w / notes.length;
      o.connect(og).connect(pn);
      o.start(t);
      srcs.push(o);
    }
  });
  let gone = false;
  return {
    release(seconds, at = ctx.currentTime) {
      if (gone) return;
      gone = true;
      g.gain.cancelScheduledValues(at);
      g.gain.setValueAtTime(at <= ctx.currentTime ? g.gain.value : level, at);
      g.gain.linearRampToValueAtTime(0, at + seconds);
      srcs.forEach((o) => o.stop(at + seconds + 0.1));
      srcs[0].onended = () => lp.disconnect();
    },
    level(to, seconds) {
      if (gone) return;
      const n = ctx.currentTime;
      g.gain.cancelScheduledValues(n);
      g.gain.setValueAtTime(g.gain.value, n);
      g.gain.linearRampToValueAtTime(to, n + seconds);
    },
  };
}

export interface Finale extends Bed {
  /** the Unfold begins: the arpeggios start; the bloom is expected in ~`bloomIn` seconds */
  gather(bloomIn: number): void;
  /** the motes converge: the in-breath; the bloom comes in ~`seconds` */
  converge(seconds: number): void;
  /** the bloom: the full chord, the choir, the low bells, the sub (the tune comes from r.peak()) */
  bloom(): void;
  /** the final line arrives */
  line(): void;
  /** skipped: straight to the glowing tail */
  skipToTail(): void;
}

/** The finale, starting now (the traveller sits): into `dest` (Music volume, not hushed). */
export function finale(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank | null): Finale {
  const t0 = ctx.currentTime;
  // the finale's own level, lifted toward the bloom
  const lift = ctx.createGain();
  lift.gain.value = 1;
  lift.connect(dest);
  const out = ctx.createGain();
  out.connect(lift);
  const hallIn = space(ctx, out, { seconds: 6.5, dark: 0.45, wet: 0.8, dry: 0.75 });
  // the arpeggios brighten as they climb
  const arpLp = ctx.createBiquadFilter();
  arpLp.type = 'lowpass';
  arpLp.Q.value = 0.4;
  arpLp.frequency.value = 2000;
  const arpBus = ctx.createGain();
  arpBus.connect(arpLp).connect(hallIn);

  const ramp = (p: AudioParam, to: number, s: number, at = ctx.currentTime) => {
    p.cancelScheduledValues(at);
    p.setValueAtTime(p.value, at);
    p.linearRampToValueAtTime(to, at + Math.max(0.05, s));
  };

  let section: 'begin' | 'gather' | 'converge' | 'tail' | 'stopped' = 'begin';
  let pad: Held | null = held(ctx, hallIn, EM.pad, 0.034, 5, 'warm', 900, t0 + 0.05);
  let glow: Held | null = null;
  const holds: Held[] = [];
  let tones = EM.arp;
  let arpFrom = t0;
  let arpTo = t0 + 6;
  let gapFrom = 1.3;
  let gapTo = 0.5;
  let velFrom = 0.018;
  let velTo = 0.03;
  let switchAt = Infinity;
  let next = Infinity;
  let runBase = 0;
  let runPos = 0;
  let prev: number | null = null;
  let tailNext = Infinity;
  let tailUntil = 0;

  const toChord = (notes: number[], level: number, seconds: number, cutoff: number) => {
    pad?.release(seconds * 1.2);
    pad = held(ctx, hallIn, notes, level, seconds, 'warm', cutoff);
  };

  const arpTick = (now: number) => {
    while (next < now + 0.3 && (section === 'gather' || section === 'converge')) {
      const t = Math.max(next, now + 0.02);
      if (section === 'gather' && t >= switchAt) {
        switchAt = Infinity;
        tones = CM.arp;
        toChord(CM.pad, 0.04, 2.6, 1000);
      }
      const p = clamp((t - arpFrom) / Math.max(0.5, arpTo - arpFrom), 0, 1);
      // ascending runs of four through the chord's tones, each run starting a little higher
      if (runPos >= 4) {
        runPos = 0;
        runBase = Math.round(p * (tones.length - 4)) + (Math.random() < 0.35 ? 1 : 0);
      }
      const m = guardNext(prev, tones[clamp(runBase + runPos, 0, tones.length - 1)]);
      runPos++;
      const top = section === 'converge' ? p : p * 0.4;
      const voice = top > 0.45 && Math.random() < top ? CELESTA : HARP;
      strike(ctx, arpBus, t, m, (velFrom + (velTo - velFrom) * p) * rand(0.85, 1), rand(-0.45, 0.45), voice, 'finale');
      prev = m;
      next = t + (gapFrom + (gapTo - gapFrom) * Math.pow(p, 1.2)) * rand(0.9, 1.1);
    }
  };

  const tailTick = (now: number) => {
    if (now < tailNext || now > tailUntil) return;
    const t = Math.max(tailNext, now + 0.02);
    const m = guardNext(prev, pick(TAIL));
    strike(ctx, hallIn, t, m, rand(0.012, 0.018), rand(-0.5, 0.5), Math.random() < 0.5 ? FELT : HARP, 'finale-tail');
    prev = m;
    tailNext = t + rand(5, 8.5);
  };

  const startTail = (glowIn: number, attack: number) => {
    glow = held(ctx, hallIn, GLOW, 0.03, attack, 'warm', 820, ctx.currentTime + glowIn);
    tailNext = ctx.currentTime + glowIn + attack + rand(2, 4);
    tailUntil = ctx.currentTime + 60;
  };

  /** the in-breath: pink noise rising through a band-pass, and a shimmer of high tones opening upward */
  const rise = (seconds: number) => {
    const t = ctx.currentTime + 0.03;
    const end = t + seconds;
    if (noise) {
      const s = ctx.createBufferSource();
      s.buffer = noise.pink;
      s.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(260, t);
      bp.frequency.exponentialRampToValueAtTime(1500, end);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.setTargetAtTime(0.05, t, seconds / 2.2);
      g.gain.setValueAtTime(0.045, end);
      g.gain.linearRampToValueAtTime(0, end + 1.6);
      s.connect(bp).connect(g).connect(hallIn);
      s.start(t);
      s.stop(end + 1.8);
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1300, t);
    lp.frequency.exponentialRampToValueAtTime(6500, end);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.022, end);
    sg.gain.linearRampToValueAtTime(0, end + 2.4);
    lp.connect(sg).connect(hallIn);
    // E5 · A5 · B5 · E6, each fluttering softly
    for (const m of [76, 81, 83, 88]) {
      const o = ctx.createOscillator();
      o.frequency.value = midiHz(m);
      const g = ctx.createGain();
      g.gain.value = 0.25;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rand(4, 7);
      const lg = ctx.createGain();
      lg.gain.value = 0.15;
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(lp);
      o.start(t);
      lfo.start(t);
      o.stop(end + 2.6);
      lfo.stop(end + 2.6);
    }
  };

  return {
    out,
    tick(now) {
      if (section === 'gather' || section === 'converge') arpTick(now);
      else if (section === 'tail') tailTick(now);
    },
    gather(bloomIn) {
      if (section !== 'begin') return;
      section = 'gather';
      const n = ctx.currentTime;
      arpFrom = n;
      arpTo = n + Math.max(2, bloomIn);
      gapFrom = 1.3;
      gapTo = 0.6;
      velFrom = 0.016;
      velTo = 0.026;
      switchAt = n + 0.4 * Math.max(2, bloomIn);
      next = n + 0.2;
      pad?.level(0.04, 3);
    },
    converge(seconds) {
      if (section !== 'gather' && section !== 'begin') return;
      section = 'converge';
      const n = ctx.currentTime;
      tones = DS.arp;
      switchAt = Infinity;
      arpFrom = n;
      arpTo = n + Math.max(1, seconds);
      gapFrom = 0.42;
      gapTo = 0.15;
      velFrom = 0.022;
      velTo = 0.034;
      runPos = 4;
      next = Math.min(next, n + 0.1);
      toChord(DS.pad, 0.05, Math.min(2.2, seconds * 0.8), 1300);
      ramp(arpLp.frequency, 5200, seconds);
      ramp(lift.gain, 1.3, seconds);
      rise(seconds);
    },
    bloom() {
      if (section === 'tail' || section === 'stopped') return;
      section = 'tail';
      const t = ctx.currentTime + 0.03;
      ramp(arpBus.gain, 0.5, 1.2);
      pad?.release(1.4);
      pad = null;
      // home: the full chord over a deep sub swell
      const big = held(ctx, hallIn, HOME.pad, 0.085, 0.9, 'warm', 1500, t);
      big.release(8, t + 4.6);
      holds.push(big);
      const sub = ctx.createGain();
      sub.gain.setValueAtTime(0, t);
      sub.gain.linearRampToValueAtTime(0.09, t + 1.6);
      sub.gain.setValueAtTime(0.09, t + 4.2);
      sub.gain.linearRampToValueAtTime(0, t + 12);
      sub.connect(out);
      for (const [m, w] of [
        [31, 0.7],
        [43, 0.35],
      ] as const) {
        const o = ctx.createOscillator();
        o.frequency.value = midiHz(m);
        const og = ctx.createGain();
        og.gain.value = w;
        o.connect(og).connect(sub);
        o.start(t);
        o.stop(t + 12.2);
      }
      // the choir: a soft "aah" on G3 · B3 · D4 · G4
      HOME.choir.forEach((m, i) => choirNote(ctx, hallIn, noise, t + i * 0.08, m, 0.024, 1.5, 3.2, 6, 'aah', (i / 3 - 0.5) * 0.6, 'finale-choir'));
      // the low bells, struck together: G2 · B2 · E3 · A3 (G6/9: never the tune's G–D–B)
      bellPhrase(
        ctx,
        hallIn,
        [
          { f: midiHz(43), at: 0, dur: 5 },
          { f: midiHz(47), at: 0.035, dur: 4.6 },
          { f: midiHz(52), at: 0.07, dur: 4.4 },
          { f: midiHz(57), at: 0.11, dur: 4.2 },
        ],
        0.03,
        0,
        t,
      );
      // light falling: a soft harp fall from E6 into the tune's first note
      HOME.fall.forEach((m, i) => strike(ctx, hallIn, t + 0.12 + i * 0.16, m, 0.016, 0.4 - i * 0.25, HARP, 'finale-fall'));
      prev = HOME.fall[HOME.fall.length - 1];
      ramp(lift.gain, 1.5, 1.2);
      // the long glow: the chord settles into the tail, the level eases back
      ramp(lift.gain, 1.15, 10, t + 5);
      startTail(4.2, 6);
    },
    line() {
      if (section === 'stopped') return;
      const t = ctx.currentTime + 0.05;
      [52, 59].forEach((m, i) => choirNote(ctx, hallIn, noise, t, m, 0.017, 2.6, 2.8, 5.5, 'ooh', i ? 0.25 : -0.25, 'finale-line'));
      [64, 69, 71, 76].forEach((m, i) => {
        const mm = guardNext(prev, m);
        strike(ctx, hallIn, t + 0.6 + i * 0.72, mm, 0.02 + i * 0.002, -0.3 + i * 0.2, HARP, 'finale-line');
        prev = mm;
      });
      if (glow) {
        const g = glow;
        g.level(0.042, 2.4);
        window.setTimeout(() => section !== 'stopped' && g.level(0.03, 6), 3000);
      }
      tailNext = Math.max(tailNext, t + 7);
    },
    skipToTail() {
      if (section === 'tail' || section === 'stopped') return;
      section = 'tail';
      ramp(arpBus.gain, 0, 1);
      pad?.release(1.6);
      pad = null;
      ramp(lift.gain, 1.1, 1.5);
      startTail(0.2, 3);
    },
    stop(fade = 5) {
      if (section === 'stopped') return;
      section = 'stopped';
      const f = Math.max(fade, 5);
      ramp(out.gain, 0, f);
      pad?.release(f);
      glow?.release(f);
      holds.forEach((h) => h.release(f));
      window.setTimeout(() => lift.disconnect(), (f + 0.5) * 1000);
    },
  };
}

