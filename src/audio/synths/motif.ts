/**
 * The recurring tune (v2.1): the sound of the warm light, heard every time the traveller sees
 * something that recalls the star or the Miracle (the older traveller's words, the light in the
 * brook, the chime, the light in the lake, the light beside the shadow, the warm star, the
 * awakening in the clearing).
 *
 * Ported faithfully from v3 (`../quest-for-the-miracle-v3/src/engine/audio.ts`):
 *   tune    G5 → D6 → B5 (783.99, 1174.66, 987.77 Hz), one bell every 0.55 s, decay 3.6 s,
 *           gain 0.09 · level
 *   bell    sine partials 1, 2.0, 2.76, 4.07, 5.4 (weights 1, .28, .18, .08, .04), ±3 cents,
 *           6 ms attack, exponential decay over decay / √ratio
 *   tone    a single soft G5 with its octave (accompanies the light; not the tune)
 *   swell   a 6.5 s low-passed G–B–D–G pad under the full tune (music volume)
 *
 * Levels (v3 `level`): faint 0.6, soft 0.8, full 1.0 (+ the swell). Every level is clearly
 * audible; AudioDirector ducks the beds under it and keeps it from stacking (one per 6 s).
 * Everything else in the game is in G major / E minor so nothing clashes with G–D–B.
 */
export type MotifLevel = 'faint' | 'soft' | 'full';

/** G5 · D6 · B5 (v3's MOTIF). */
export const TUNE = [783.99, 1174.66, 987.77];
const STEP = 0.55;
const DECAY = 3.6;
const GAIN = 0.09;
/** v3 level per v2 level name. */
export const MOTIF_LEVEL: Record<MotifLevel, number> = { faint: 0.6, soft: 0.8, full: 1 };
/**
 * Mix compensation: v3's cues bus was 0.9 (linear, master 1); v2's is 0.8² × 0.9 (perceptual
 * curve, master 0.9) at the default settings, so the tune is lifted to v3's loudness. The swell
 * likewise matches v3's music bus (0.7 × 0.55) over v2's (0.8² × 0.9).
 */
const CUE_MIX = 0.9 / (0.8 * 0.8 * 0.9);
const MUSIC_MIX = (0.7 * 0.55) / (0.8 * 0.8 * 0.9);
/** How long the tune sounds (last bell + its decay), seconds. */
export const TUNE_SECONDS = STEP * (TUNE.length - 1) + DECAY;

const PARTIALS: [number, number][] = [
  [1, 1],
  [2.0, 0.28],
  [2.76, 0.18],
  [4.07, 0.08],
  [5.4, 0.04],
];

/** v3's bell, starting at absolute context time `when`. */
export function tuneBell(ctx: AudioContext, dest: AudioNode, freq: number, when: number, gain: number, decay = 3.2): void {
  for (const [r, a] of PARTIALS) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * r;
    o.detune.value = (Math.random() - 0.5) * 6;
    const g = ctx.createGain();
    const dd = decay / Math.sqrt(r);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain * a, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dd);
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + dd + 0.05);
  }
}

function panner(ctx: AudioContext, pan: number, dest: AudioNode, seconds: number): StereoPannerNode {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  window.setTimeout(() => p.disconnect(), (seconds + 1) * 1000);
  return p;
}

/** The tune: G5 → D6 → B5 (cues bus). */
export function motif(ctx: AudioContext, dest: AudioNode, level: MotifLevel, pan = 0): void {
  const t = ctx.currentTime + 0.05;
  const k = MOTIF_LEVEL[level];
  const p = panner(ctx, pan, dest, TUNE_SECONDS);
  TUNE.forEach((f, i) => tuneBell(ctx, p, f, t + i * STEP, GAIN * k * CUE_MIX, DECAY));
}

/** v3's tone(): one soft G5 with its octave (cues bus). */
export function tone(ctx: AudioContext, dest: AudioNode, level = 1, pan = 0): void {
  const t = ctx.currentTime + 0.02;
  const p = panner(ctx, pan, dest, 4);
  tuneBell(ctx, p, TUNE[0], t, 0.06 * level * CUE_MIX, 4);
  tuneBell(ctx, p, TUNE[0] * 2, t + 0.01, 0.015 * level * CUE_MIX, 2.5);
}

/** v3's swell(): a slow low-passed G–B–D–G pad, 6.5 s (music volume). */
export function swell(ctx: AudioContext, dest: AudioNode, level = 1): void {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.05 * level * MUSIC_MIX, t + 2.5);
  g.gain.linearRampToValueAtTime(0, t + 6.5);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400;
  g.connect(f).connect(dest);
  for (const fr of [392, 493.88, 587.33, 783.99]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = fr;
    o.connect(g);
    o.start(t);
    o.stop(t + 7);
  }
  window.setTimeout(() => f.disconnect(), 8000);
}
