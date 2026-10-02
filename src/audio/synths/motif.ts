/**
 * The recurring chime motif (shared): one short original four-note phrase, the
 * sound of the warm light. It is heard faintly in the forest, softly at the lake
 * and the summit, and in full at the finale (GDD §10 "Sound").
 *
 * Phrase (E major pentatonic, rising then settling): E5 · B5 · G♯5 … E6 (held).
 *   faint  three notes, low-passed and very quiet (a far-off whisper)
 *   soft   all four notes, gentle
 *   full   all four notes, a little brighter, with a low warm sine underneath
 */
import { bell } from './oneshots';

export type MotifLevel = 'faint' | 'soft' | 'full';

const NOTES = [659.26, 987.77, 830.61, 1318.51];
const TIMES = [0, 0.38, 0.76, 1.42];

export function motif(ctx: AudioContext, dest: AudioNode, level: MotifLevel, pan = 0): void {
  const gain = level === 'faint' ? 0.014 : level === 'soft' ? 0.032 : 0.05;
  const cutoff = level === 'faint' ? 2400 : level === 'soft' ? 4200 : 6000;
  const n = level === 'faint' ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const last = i === NOTES.length - 1;
    bell(ctx, dest, NOTES[i], gain * (last ? 0.85 : 1), pan, last ? 6 : 4, cutoff, TIMES[i]);
  }
  if (level !== 'full') return;
  // a warm low E underneath the held note
  const t = ctx.currentTime + 0.02 + TIMES[3];
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = 164.81;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.03, t + 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  o.connect(g).connect(p).connect(dest);
  o.start(t);
  o.stop(t + 6.2);
  window.setTimeout(() => p.disconnect(), 8000);
}
