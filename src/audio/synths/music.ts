/**
 * The music layer (v2.3, owner 4 October 2026: "some more soothing background music throughout the
 * game"). A slow, spacious, generative piece under each world's ambience, on the Music bus (the
 * Music slider), built by AudioDirector per soundscape and cross-faded between worlds.
 *
 * Every ~9–17 s a new chord fades in under the last (a soft pad voicing); sometimes a few of its
 * tones are rolled on a felt piano / harp / glass, a low root sounds, and now and then one or two
 * notes of the G major pentatonic drift above. Long open-air hall. Never busy.
 *
 *   forest          warm and green   felt piano and a warm pad: Em9 · Cmaj7 · G add9 · D sus2
 *   lake            glassy, still    glass tones and a glass pad: Cmaj9 · Em9 · A sus2 · Gmaj7
 *   valley          misty, sparse    an airy pad, a few low felt notes: Em7 · Cmaj7 · G add9 · Am7
 *   mountain        airy             breathy high pad, harp: G sus2 · Em add9 · Cmaj9 · D sus2
 *   sky (the cliff) deep and wide    a deep E pedal, a few low felt notes, rare high glass far apart
 *                                    (blends with the Silent Sky's own skyPad, no chords of its own)
 *   clearing        tender           felt piano and a soft warm pad: G add9 · Em9 · Cmaj9 · D sus2
 *   clearing-warm   tender, warmer   the same, a little more present, with Am7
 *
 * Levels (offline renders at the default settings, RMS after the fade-in): forest ≈ 0.0024 (its
 * ambience 0.0029), lake ≈ 0.006 (water 0.011–0.014), mountain ≈ 0.0022 (wind 0.0023–0.0027), valley ≈ 0.0028,
 * the sky's layer ≈ 0.0024 (+ its skyPad ≈ 0.0039), clearing ≈ 0.0021, clearing-warm ≈ 0.0027: each
 * below the pad it replaces (0.0046–0.0083) and at or under the ambience wherever the ambience is
 * more than near-silence (the valley, the sky and the clearing are almost silent by design).
 *
 * Rules: G major / E minor only (instruments.ts checks every note); the tune's G → D → B never
 * appears (struck notes never step G → D, `guardNext`). `rest(true)` (the Revelation) stops new chords; the bus is hushed meanwhile; `rest(false)`
 * resumes with a pad-only chord, so the music comes back gently.
 */
import type { NoiseBank } from './noise';
import { FELT, GLASS, guardNext, HARP, padNote, pick, rand, space, strike, type PadKind, type Pluck, type SpaceSpec } from './instruments';

export type MusicColour = 'forest' | 'lake' | 'mountain' | 'valley' | 'sky' | 'clearing' | 'clearing-warm';

interface Spec {
  /** output gain */
  level: number;
  /** pad voicings (MIDI), in order */
  chords: number[][];
  /** seconds from one chord to the next */
  period: [number, number];
  pad: { kind: PadKind; level: number; cutoff: number } | null;
  /** a few of the chord's upper tones rolled softly (+ `up` semitones) */
  keys: { p: Pluck; vel: number; prob: number; count: [number, number]; gap: [number, number]; up: number } | null;
  /** the chord's root, low and soft */
  bass: { p: Pluck; vel: number; prob: number } | null;
  /** sparse melodic notes from the pentatonic, stepwise through `pool` */
  melody: { p: Pluck; vel: number; pool: number[]; prob: number; max: number } | null;
  space: SpaceSpec;
  /** master low-pass (Hz) */
  lp: number;
  /** stereo spread of the struck notes */
  width: number;
}

// MIDI: E2 40 · G2 43 · A2 45 · B2 47 · C3 48 · D3 50 · E3 52 · F♯3 54 · G3 55 · A3 57 · B3 59 · C4 60 ·
//       D4 62 · E4 64 · F♯4 66 · G4 67 · A4 69 · B4 71 · D5 74 · E5 76 · G5 79 · A5 81 · B5 83 · D6 86
const SPECS: Record<MusicColour, Spec> = {
  forest: {
    level: 0.38,
    chords: [
      [40, 55, 59, 62, 66], // Em9
      [48, 52, 55, 59, 64], // Cmaj7
      [43, 50, 57, 59, 62], // G add9
      [38, 50, 57, 62, 64], // D sus2
    ],
    period: [9, 12],
    pad: { kind: 'warm', level: 0.024, cutoff: 900 },
    keys: { p: FELT, vel: 0.03, prob: 0.7, count: [2, 3], gap: [0.24, 0.5], up: 0 },
    bass: { p: FELT, vel: 0.024, prob: 0.5 },
    melody: { p: FELT, vel: 0.02, pool: [71, 74, 76, 79, 81], prob: 0.45, max: 2 },
    space: { seconds: 5, dark: 0.55, wet: 0.6, dry: 0.7 },
    lp: 3200,
    width: 0.5,
  },
  lake: {
    level: 1.5,
    chords: [
      [48, 55, 62, 64, 71], // Cmaj9
      [40, 52, 59, 62, 66], // Em9
      [45, 52, 57, 59, 64], // A sus2
      [43, 50, 59, 62, 66], // Gmaj7
    ],
    period: [11, 14],
    pad: { kind: 'glass', level: 0.02, cutoff: 1300 },
    keys: { p: GLASS, vel: 0.022, prob: 0.5, count: [2, 3], gap: [0.45, 0.9], up: 12 },
    bass: null,
    melody: { p: GLASS, vel: 0.018, pool: [74, 76, 79, 81, 83], prob: 0.5, max: 2 },
    space: { seconds: 6.5, dark: 0.35, wet: 0.85, dry: 0.5 },
    lp: 4200,
    width: 0.6,
  },
  valley: {
    level: 0.5,
    chords: [
      [40, 47, 55, 62], // Em7
      [36, 43, 52, 59], // Cmaj7
      [43, 50, 57, 59], // G add9
      [45, 52, 55, 60], // Am7
    ],
    period: [12, 15],
    pad: { kind: 'air', level: 0.024, cutoff: 760 },
    keys: { p: FELT, vel: 0.022, prob: 0.35, count: [1, 2], gap: [0.6, 1.2], up: 0 },
    bass: { p: FELT, vel: 0.02, prob: 0.3 },
    melody: { p: FELT, vel: 0.017, pool: [59, 62, 64, 67, 69], prob: 0.3, max: 1 },
    space: { seconds: 6, dark: 0.7, wet: 0.8, dry: 0.5 },
    lp: 2200,
    width: 0.45,
  },
  mountain: {
    level: 0.55,
    chords: [
      [43, 50, 57, 62, 64], // G sus2 (add6)
      [40, 47, 54, 59, 64], // Em add9
      [48, 55, 62, 64, 69], // Cmaj9 (add6)
      [38, 45, 52, 57, 64], // D sus2
    ],
    period: [10, 13],
    pad: { kind: 'air', level: 0.022, cutoff: 1600 },
    keys: { p: HARP, vel: 0.02, prob: 0.5, count: [2, 3], gap: [0.16, 0.32], up: 12 },
    bass: null,
    melody: { p: HARP, vel: 0.016, pool: [76, 79, 81, 83, 86], prob: 0.4, max: 1 },
    space: { seconds: 5.5, dark: 0.3, wet: 0.75, dry: 0.6 },
    lp: 4500,
    width: 0.7,
  },
  sky: {
    level: 0.28,
    // a deep E pedal (E2 · B2 · E3, then with F♯3): the Silent Sky's own skyPad moves above it
    chords: [
      [40, 47, 52],
      [40, 47, 54],
    ],
    period: [13, 17],
    pad: { kind: 'warm', level: 0.016, cutoff: 480 },
    keys: { p: FELT, vel: 0.02, prob: 0.45, count: [1, 2], gap: [0.8, 1.5], up: 12 },
    bass: { p: FELT, vel: 0.018, prob: 0.4 },
    melody: { p: GLASS, vel: 0.011, pool: [83, 86, 88, 91], prob: 0.35, max: 1 },
    space: { seconds: 7, dark: 0.45, wet: 0.95, dry: 0.45 },
    lp: 3000,
    width: 0.95,
  },
  clearing: {
    level: 0.85,
    chords: [
      [43, 55, 57, 59, 62], // G add9
      [40, 55, 59, 62, 66], // Em9
      [48, 55, 59, 62, 64], // Cmaj9
      [38, 50, 57, 62, 64], // D sus2
    ],
    period: [10, 13],
    pad: { kind: 'warm', level: 0.02, cutoff: 820 },
    keys: { p: FELT, vel: 0.025, prob: 0.75, count: [2, 3], gap: [0.3, 0.6], up: 0 },
    bass: { p: FELT, vel: 0.02, prob: 0.45 },
    melody: { p: FELT, vel: 0.018, pool: [64, 69, 71, 76, 79, 81], prob: 0.45, max: 2 },
    space: { seconds: 5.5, dark: 0.5, wet: 0.65, dry: 0.65 },
    lp: 2800,
    width: 0.5,
  },
  'clearing-warm': {
    level: 0.7,
    chords: [
      [43, 55, 57, 59, 62], // G add9
      [48, 55, 59, 62, 64], // Cmaj9
      [40, 55, 59, 62, 66], // Em9
      [45, 52, 55, 60, 64], // Am7
      [38, 50, 57, 62, 64], // D sus2
    ],
    period: [9, 12],
    pad: { kind: 'warm', level: 0.022, cutoff: 1000 },
    keys: { p: FELT, vel: 0.027, prob: 0.85, count: [2, 3], gap: [0.28, 0.55], up: 0 },
    bass: { p: FELT, vel: 0.021, prob: 0.5 },
    melody: { p: HARP, vel: 0.016, pool: [64, 69, 71, 76, 79, 81], prob: 0.55, max: 2 },
    space: { seconds: 5.5, dark: 0.45, wet: 0.65, dry: 0.65 },
    lp: 3200,
    width: 0.55,
  },
};

export interface MusicLayer {
  readonly colour: MusicColour;
  /** called a few times a second with the context time (schedules ~0.4 s ahead) */
  tick(now: number): void;
  /** the Revelation: stop starting new chords (true); resume gently (false) */
  rest(on: boolean): void;
  /** fade out over `fade` seconds and free everything */
  stop(fade: number): void;
}

/** Build one world's music layer into `dest` (the Music bus); it fades in over `fadeIn` seconds. */
export function musicLayer(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank | null, colour: MusicColour, fadeIn = 7): MusicLayer {
  const s = SPECS[colour];
  const t0 = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(s.level, t0 + fadeIn);
  out.connect(dest);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = s.lp;
  lp.Q.value = 0.3;
  lp.connect(out);
  const voices = space(ctx, lp, s.space);
  const padLp = ctx.createBiquadFilter();
  padLp.type = 'lowpass';
  padLp.frequency.value = s.pad?.cutoff ?? 900;
  padLp.Q.value = 0.3;
  padLp.connect(voices);

  let idx = Math.floor(Math.random() * s.chords.length);
  let next = t0 + 0.6;
  let resting = false;
  let stopped = false;
  /** the first chord (after the start or a rest) is the pad alone */
  let fresh = true;
  let prev: number | null = null;
  let mel = s.melody ? Math.floor(s.melody.pool.length / 2) : 0;

  const chord = (t: number): number => {
    const P = rand(s.period[0], s.period[1]);
    const notes = s.chords[idx % s.chords.length];
    idx++;
    if (s.pad) {
      const n = notes.length;
      notes.forEach((m, i) => padNote(ctx, padLp, noise, t, m, s.pad!.level / n, P * 0.42, P * 0.33, P * 0.75, s.pad!.kind, (i / Math.max(1, n - 1) - 0.5) * 0.6, `${colour}-pad`));
    }
    const quiet = fresh;
    fresh = false;
    if (quiet) return P;
    const ev: { t: number; m: number; p: Pluck; vel: number; pan: number }[] = [];
    if (s.keys && Math.random() < s.keys.prob) {
      const k = s.keys;
      const upper = notes.slice(1).map((m) => m + k.up);
      const n = Math.min(upper.length, Math.round(rand(k.count[0], k.count[1])));
      const chosen = [...upper].sort(() => Math.random() - 0.5).slice(0, n).sort((a, b) => a - b);
      if (Math.random() < 0.3) chosen.reverse();
      let tt = t + rand(0.2, 0.9);
      for (const m of chosen) {
        ev.push({ t: tt, m, p: k.p, vel: k.vel * rand(0.75, 1), pan: rand(-1, 1) * s.width * 0.6 });
        tt += rand(k.gap[0], k.gap[1]);
      }
    }
    if (s.bass && Math.random() < s.bass.prob) {
      const root = notes[0] > 47 ? notes[0] - 12 : notes[0];
      ev.push({ t: t + 0.06, m: root, p: s.bass.p, vel: s.bass.vel * rand(0.8, 1), pan: 0 });
    }
    if (s.melody) {
      const ml = s.melody;
      let last = t + P * 0.2;
      for (let i = 0; i < ml.max; i++) {
        if (Math.random() >= ml.prob) continue;
        const tt = Math.max(last + 1.2, t + P * rand(0.3, 0.85));
        if (tt > t + P * 0.92) break;
        last = tt;
        mel = Math.max(0, Math.min(ml.pool.length - 1, mel + pick([-2, -1, -1, 1, 1, 2])));
        ev.push({ t: tt, m: ml.pool[mel], p: ml.p, vel: ml.vel * rand(0.75, 1), pan: rand(-1, 1) * s.width });
      }
    }
    ev.sort((a, b) => a.t - b.t);
    let lastM: number | null = null;
    for (const e of ev) {
      const m = guardNext(prev, e.m);
      if (m === lastM && Math.abs(e.t - (ev[0]?.t ?? 0)) < 2) continue; // the guard made a doubled note
      strike(ctx, voices, e.t, m, e.vel, e.pan, e.p, colour);
      prev = m;
      lastM = m;
    }
    return P;
  };

  return {
    colour,
    tick(now) {
      if (stopped || resting) return;
      while (next < now + 0.4) {
        const at = Math.max(next, now + 0.05);
        next = at + chord(at);
      }
    },
    rest(on) {
      if (on === resting) return;
      resting = on;
      if (!on) {
        next = Math.max(next, ctx.currentTime + 1.8);
        fresh = true;
      }
    },
    stop(fade) {
      if (stopped) return;
      stopped = true;
      const n = ctx.currentTime;
      out.gain.cancelScheduledValues(n);
      out.gain.setValueAtTime(out.gain.value, n);
      out.gain.linearRampToValueAtTime(0, n + Math.max(0.05, fade));
      window.setTimeout(() => out.disconnect(), (fade + 0.4) * 1000);
    },
  };
}
