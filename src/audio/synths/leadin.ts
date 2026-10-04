/**
 * The Revelation's lead-in (v2.3, owner 4 October 2026: "the tune suddenly starts in the forest and
 * the lake; put some music before it and then the tune comes. In the cliff it's done nicely").
 *
 * From the start of the Unfold, over the rising revelation pad: soft harp notes from the G major
 * pentatonic, sparse at first (0.6–1.5 s apart), gathering (~0.3 s apart) and climbing from D3 toward
 * B4 / D5 as the expected peak (`peakAt`, seconds) nears, brightening (celesta mixed in near the
 * top). At the peak it stops gathering and its last notes ring under the tune (or, where there is
 * no tune, it closes on a soft rolled arrival chord over the swell), so the peak arrives as the
 * culmination, never out of silence. If the peak comes late it hovers softly for a few notes and
 * then lets the pad carry; `settle()` eases it off without a peak (the words come first: the lake),
 * `regather(s)` rises again into a deferred peak.
 *
 * Music volume, never hushed (AudioDirector routes it with the revelation pad). Struck notes never
 * step G → D (`guardNext`), so the tune's phrase is never anticipated.
 */
import { CELESTA, clamp, guardNext, HARP, pick, rand, space, strike } from './instruments';

/** G major pentatonic, D3 … E5 */
const LADDER = [50, 52, 55, 57, 59, 62, 64, 67, 69, 71, 74, 76];
/** the soft arrival (no tune): G2 · B3 · E4 · A4 · E5, rolled upward (G6/9; never G → D) */
const ARRIVAL = [43, 59, 64, 69, 76];
/** each note's peak at the top of the build (the start is half of it) */
const VEL = 0.03;

export interface LeadInOpts {
  /** seconds from now to the expected peak */
  peakAt: number;
  /** 0..1: the notes' level (1 = default; 0 = no notes) */
  notes?: number;
}

export interface LeadIn {
  readonly done: boolean;
  tick(now: number): void;
  /** the culmination: stop gathering, let the last notes ring; `arrival` adds the rolled chord */
  peak(arrival: boolean): void;
  /** ease off without a peak (the words come first) */
  settle(): void;
  /** a short rise again (over `seconds`) into a deferred peak */
  regather(seconds: number): void;
  stop(fade: number): void;
}

export function revelationLeadIn(ctx: BaseAudioContext, dest: AudioNode, o: LeadInOpts): LeadIn {
  const T = Math.max(2.5, o.peakAt);
  const amt = clamp(o.notes ?? 1, 0, 1.6);
  /** the first gap: a short build gathers from closer together (~8–10 notes in any build) */
  const g0 = clamp(T / 5, 0.6, 1.5);
  const t0 = ctx.currentTime + 0.1;
  const out = ctx.createGain();
  out.connect(dest);
  // brightens as it gathers
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.setValueAtTime(1700, t0);
  lp.frequency.linearRampToValueAtTime(4200, t0 + T);
  lp.connect(out);
  const voices = space(ctx, lp, { seconds: 4.5, dark: 0.45, wet: 0.7, dry: 0.75 });
  // the gathering notes (dip at the peak); the arrival chord goes straight to the voices
  const notes = ctx.createGain();
  notes.connect(voices);

  let mode: 'gather' | 'hover' | 'quiet' = amt > 0 ? 'gather' : 'quiet';
  let next = t0 + 0.3;
  let prev: number | null = null;
  let hovered = 0;
  let done = false;
  let endAt = Infinity;

  const play = (t: number, m: number, vel: number, top: number) => {
    const p = top > 0.55 && Math.random() < top - 0.35 ? CELESTA : HARP;
    strike(ctx, notes, t, m, vel, rand(-0.4, 0.4), p, 'lead-in');
  };
  const choose = (centre: number, spread: number): number => {
    let i = Math.round(centre + pick([-1, 0, 1, 1, 2]) * spread);
    i = clamp(i, 0, LADDER.length - 1);
    if (prev !== null && LADDER[i] === prev) i = i < LADDER.length - 1 ? i + 1 : i - 1;
    return guardNext(prev, LADDER[i]);
  };
  const dip = (to: number, s: number) => {
    const n = ctx.currentTime;
    notes.gain.cancelScheduledValues(n);
    notes.gain.setValueAtTime(notes.gain.value, n);
    notes.gain.linearRampToValueAtTime(to, n + s);
  };
  const finish = (after: number) => {
    endAt = ctx.currentTime + after;
  };

  return {
    get done() {
      return done;
    },
    tick(now) {
      if (done) return;
      if (now >= endAt) {
        done = true;
        out.disconnect();
        return;
      }
      while (mode !== 'quiet' && next < now + 0.3) {
        const t = Math.max(next, now + 0.02);
        const p = clamp((t - t0) / T, 0, 1);
        if (mode === 'gather' && t > t0 + T - 0.15) mode = 'hover';
        if (mode === 'gather') {
          const m = choose(1 + 8.2 * Math.pow(p, 1.15), 0.6 + 0.6 * p);
          play(t, m, VEL * amt * (0.5 + 0.5 * p) * rand(0.85, 1), p);
          prev = m;
          next = t + (g0 + (0.3 - g0) * Math.pow(p, 1.2)) * rand(0.85, 1.15);
        } else {
          // the peak is late: hover softly near the top, then let the pad carry
          if (hovered >= 6) {
            mode = 'quiet';
            break;
          }
          const m = choose(8, 1.2);
          play(t, m, VEL * amt * 0.8 * Math.pow(0.86, hovered) * rand(0.85, 1), 0.7);
          prev = m;
          hovered++;
          next = t + rand(0.8, 1.1);
        }
      }
    },
    peak(arrival) {
      if (done) return;
      mode = 'quiet';
      dip(0.55, 0.9);
      if (arrival) {
        const t = ctx.currentTime + 0.06;
        ARRIVAL.forEach((m, i) => strike(ctx, voices, t + i * 0.12, m, VEL * (i ? 0.9 : 1.1), (i / (ARRIVAL.length - 1) - 0.5) * 0.5, HARP, 'arrival'));
      }
      finish(9);
    },
    settle() {
      if (done) return;
      mode = 'quiet';
      dip(0.6, 1.5);
    },
    regather(seconds) {
      if (done) return;
      mode = 'quiet';
      dip(1, 0.1);
      const t = ctx.currentTime + 0.02;
      const run = [4, 6, 8, 9];
      run.forEach((k, i) => {
        const m = guardNext(prev, LADDER[k]);
        play(t + (i * Math.max(0.3, seconds)) / run.length, m, VEL * amt * (0.7 + 0.1 * i), 0.6);
        prev = m;
      });
    },
    stop(fade) {
      if (done) return;
      mode = 'quiet';
      const n = ctx.currentTime;
      out.gain.cancelScheduledValues(n);
      out.gain.setValueAtTime(out.gain.value, n);
      out.gain.linearRampToValueAtTime(0, n + Math.max(0.05, fade));
      finish(fade + 0.2);
    },
  };
}
