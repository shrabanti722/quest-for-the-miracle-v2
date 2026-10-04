/**
 * Procedural Web Audio graph.
 *
 *   beds/one-shots → bus (volume) → busDuck → hush → tuneDuck (music, ambience) → master → soft low-pass → compressor → out
 *   the tune's swell + the Revelation pad → tuneMusic (music volume, never ducked or hushed) → master
 *
 * Buses: music, ambience, sfx (shown in the UI as Music / Ambience / Cues; the
 * settings keys stay music / ambience / sfx). Ambience also has a stillness gain,
 * so the ambience bed softens as the player becomes still.
 * Audio starts only after `unlock()` is called from a user gesture.
 *
 * Shared v2.2 API:
 *   audio.motif(level, pan?, info?, variant?)  the recurring tune G4 → D5 → B4 on a warm low bell
 *                                 (synths/motif.ts). Only `Revelation` calls it (r.peak()): six times
 *                                 in the journey. Ducks the music + ambience beds to 0.5 for ~3 s;
 *                                 'full' adds the low swell; never stacks (a request within MOTIF_GAP s
 *                                 of the last is dropped: false); silent with the Cues volume at 0.
 *   audio.motifWait()             seconds until the tune may play again (0 = now)
 *   audio.motifLog                every request {t, world, trigger, level, played, audible} (checks)
 *   audio.hush(level, seconds)    the Revelation's own stage on the music + ambience beds (1 = open);
 *                                 independent of the scenes' duck() levels
 *   audio.revelationPad()         the low swell under a Revelation's Unfold (null before unlock)
 *   audio.pause() / audio.resume()                pause menu + background (the game decides when to resume)
 *
 * Key: G major / E minor everywhere (no G♯), so nothing clashes with the tune's G–D–B.
 */
import { settings } from '../core/Settings';
import { makeNoise, rand, type NoiseBank } from './synths/noise';
import { pad, rustle, water, wind, type Bed } from './synths/beds';
export type { Bed, NoiseBank };
import { birdPhrase, distantBell, footstep, softTick, stoneRise, windChime, type Material } from './synths/oneshots';
import { motif, revelationPad, swell, type MotifLevel, type RevelationPad, type TuneVariant } from './synths/motif';
import { valleyPad, valleyWind } from './synths/valley';
export type { MotifLevel, RevelationPad, TuneVariant };

/** 'sfx' is labelled "Cues" in the UI. */
export type Bus = 'music' | 'ambience' | 'sfx';
export const BUS_LABEL: Record<Bus, string> = { music: 'Music', ambience: 'Ambience', sfx: 'Cues' };
export type Soundscape = 'forest' | 'lake' | 'mountain' | 'valley' | 'sky' | 'clearing' | 'clearing-warm' | 'silence';
/** Builds an extra bed / one-shot on a bus (world scenes keep their own synths in src/audio/synths/<world>.ts). */
/** Minimum seconds between two tunes: a request inside the gap is dropped (one tune per sighting). */
export const MOTIF_GAP = 6;
/** The beds dip to this level under the tune, and hold it this long (seconds). */
const TUNE_DUCK = 0.5;
const TUNE_DUCK_HOLD = 3;

export interface MotifEvent {
  /** seconds since the page loaded */
  t: number;
  world: string;
  trigger: string;
  level: MotifLevel;
  /** false: dropped (cooldown) */
  played: boolean;
  /** played and actually sounded (audio unlocked, not paused, Cues volume above 0) */
  audible: boolean;
}

export type BedFactory = (ctx: AudioContext, dest: AudioNode, noise: NoiseBank) => Bed;
export type OneShot = (ctx: AudioContext, dest: AudioNode, noise: NoiseBank) => void;

class AudioDirectorImpl {
  ctx: AudioContext | null = null;
  private noise!: NoiseBank;
  private master!: GainNode;
  private busGain = {} as Record<Bus, GainNode>;
  private busDuck = {} as Record<Bus, GainNode>;
  /** the tune's own dip on the music and ambience beds (separate from the scenes' duck()) */
  private tuneDuck = {} as Record<'music' | 'ambience', GainNode>;
  /** the Revelation's hush on the music and ambience beds (separate from duck() and the tune's dip) */
  private hushGain = {} as Record<'music' | 'ambience', GainNode>;
  /** the full tune's swell: music volume, after the ducks */
  private tuneMusic!: GainNode;
  /** performance.now() (ms) before which a new tune is dropped */
  private motifUntil = 0;
  /** every tune request (played or dropped), for checks and ?debug=1 */
  motifLog: MotifEvent[] = [];
  private stillGain!: GainNode;
  private beds: Bed[] = [];
  private rustleBed: Bed | null = null;
  private waterBed: Bed | null = null;
  private windBed: Bed | null = null;
  private scape: Soundscape = 'silence';
  private built: Soundscape | null = null;
  private timer = 0;
  private nextBird = 0;
  private birdDensity = 0;
  /** paused by the game (pause menu / background); only resume() restarts audio */
  paused = false;

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Pause menu or tab hidden: suspend everything. */
  pause(): void {
    this.paused = true;
    void this.ctx?.suspend();
  }

  /** Resume after pause (never automatic on tab return: the game shows Resume first). */
  resume(): void {
    this.paused = false;
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume();
  }

  /** Must be called from a user gesture (the Begin button). */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC({ latencyHint: 'playback' });
      this.ctx = ctx;
      this.noise = makeNoise(ctx);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 3;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 9000;
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(lp).connect(comp).connect(ctx.destination);
      for (const b of ['music', 'ambience', 'sfx'] as Bus[]) {
        const duck = ctx.createGain();
        if (b === 'sfx') duck.connect(this.master);
        else {
          const td = ctx.createGain();
          td.connect(this.master);
          const hush = ctx.createGain();
          hush.connect(td);
          duck.connect(hush);
          this.tuneDuck[b] = td;
          this.hushGain[b] = hush;
        }
        const g = ctx.createGain();
        g.connect(duck);
        this.busGain[b] = g;
        this.busDuck[b] = duck;
      }
      // ambience gets an extra stillness stage in front of its bus
      this.stillGain = ctx.createGain();
      this.stillGain.connect(this.busGain.ambience);
      this.tuneMusic = ctx.createGain();
      this.tuneMusic.connect(this.master);
      this.applyVolumes();
      settings.onChange(() => this.applyVolumes());
      // hidden tab: always suspend; coming back is the game's decision (Resume screen)
      document.addEventListener('visibilitychange', () => {
        if (this.ctx && document.hidden) void this.ctx.suspend();
      });
      this.timer = window.setInterval(() => this.tick(), 120);
    }
    if (this.ctx.state !== 'running' && !this.paused) await this.ctx.resume();
    this.buildScape();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const curve = (v: number) => v * v; // perceptual
    this.busGain.music.gain.setTargetAtTime(curve(settings.data.music), t, 0.1);
    this.busGain.ambience.gain.setTargetAtTime(curve(settings.data.ambience), t, 0.1);
    this.busGain.sfx.gain.setTargetAtTime(curve(settings.data.sfx), t, 0.1);
    this.tuneMusic.gain.setTargetAtTime(curve(settings.data.music), t, 0.1);
  }

  private dest(bus: Bus): AudioNode {
    return bus === 'ambience' ? this.stillGain : this.busGain[bus];
  }

  /** Ducking API: move a bus toward `amount` (1 = unducked) over `seconds`. */
  duck(bus: Bus, amount: number, seconds = 1.5): void {
    if (!this.ctx) return;
    this.busDuck[bus].gain.setTargetAtTime(Math.max(0, amount), this.ctx.currentTime, Math.max(0.01, seconds / 3));
  }

  /**
   * The Revelation's hush: move the music and ambience beds toward `level` (1 = open) over
   * `seconds`. Its own gain stage, so the scenes' duck() levels and the tune's dip are kept.
   */
  hush(level: number, seconds = 1.5): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const b of ['music', 'ambience'] as const) {
      const g = this.hushGain[b].gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(Math.max(0, Math.min(1, level)), t, Math.max(0.01, seconds / 3));
    }
  }

  /** The low swell under a Revelation's Unfold (music volume, never ducked or hushed); null before unlock. */
  revelationPad(): RevelationPad | null {
    if (!this.ready) return null;
    return revelationPad(this.ctx!, this.tuneMusic);
  }

  /** Stillness progress 0..1 softens the ambience (×(1−0.6t)). */
  setStillness(t: number, depth = 0.6): void {
    if (!this.ctx) return;
    this.stillGain.gain.setTargetAtTime(1 - depth * t, this.ctx.currentTime, 0.4);
  }

  /** 0..1 movement speed: drives leaf rustle and water agitation. */
  setMovement(v: number): void {
    this.rustleBed?.setLevel?.(v);
  }

  setWaterAgitation(v: number): void {
    this.waterBed?.setLevel?.(v);
  }

  /** Mountain: base wind level (0..~0.3); the wind bed drifts around it. */
  setWind(level: number): void {
    this.windBed?.setLevel?.(level);
  }

  /** Add a world-specific bed to the current soundscape; it is stopped with the soundscape. */
  addBed(bus: Bus, make: BedFactory): Bed | null {
    if (!this.ready) return null;
    const bed = make(this.ctx!, this.dest(bus), this.noise);
    this.beds.push(bed);
    return bed;
  }

  /** Fire a world-specific one-shot sound on a bus (no-op until audio is unlocked). */
  play(bus: Bus, shot: OneShot): void {
    if (this.ready) shot(this.ctx!, this.dest(bus), this.noise);
  }

  setSoundscape(s: Soundscape): void {
    this.scape = s;
    if (this.ctx) this.buildScape();
  }

  private buildScape(): void {
    const s = this.scape;
    if (s === this.built || !this.ctx) return;
    this.built = s;
    this.beds.forEach((b) => b.stop(3));
    this.beds = [];
    this.rustleBed = null;
    this.waterBed = null;
    this.windBed = null;
    const ctx = this.ctx;
    const amb = this.dest('ambience');
    const mus = this.dest('music');
    const now = ctx.currentTime;
    this.birdDensity = 0;
    switch (s) {
      case 'forest':
        this.beds.push(wind(ctx, amb, this.noise, 0.07, 480));
        this.rustleBed = rustle(ctx, amb, this.noise);
        this.beds.push(this.rustleBed);
        this.birdDensity = 1;
        break;
      case 'lake':
        this.waterBed = water(ctx, amb, this.noise, 0.14);
        this.beds.push(this.waterBed);
        this.beds.push(wind(ctx, amb, this.noise, 0.03, 300));
        this.beds.push(
          pad(
            ctx,
            mus,
            // G major / E minor (under the tune's G–D–B): G · Em · C · D
            [
              [55, 62, 67, 71],
              [52, 59, 64, 67],
              [48, 55, 60, 64],
              [50, 57, 62, 66],
            ],
            20,
            0.035,
            800,
          ),
        );
        break;
      case 'mountain':
        // high, open air: a broad wind bed the scene can swell for gusts; one thin drone (open fifths on G / E)
        this.windBed = wind(ctx, amb, this.noise, 0.06, 560);
        this.beds.push(this.windBed);
        this.beds.push(pad(ctx, mus, [[43, 50, 55], [40, 47, 52]], 28, 0.022, 700));
        break;
      case 'valley':
        // fog: muffled low wind and a slow, open pad in E / A (under the motif); the
        // valley scene adds its stream
        this.beds.push(valleyWind(ctx, amb, this.noise));
        this.beds.push(valleyPad(ctx, mus, this.noise));
        break;
      case 'sky':
        // near silence: the sparsest bed of the journey
        this.beds.push(wind(ctx, amb, this.noise, 0.012, 300));
        break;
      case 'clearing':
        this.beds.push(wind(ctx, amb, this.noise, 0.018, 260));
        // a low open E (E minor: the tune's G–D–B sits on it as Em7)
        this.beds.push(pad(ctx, mus, [[40, 52]], 26, 0.03, 600));
        break;
      case 'clearing-warm':
        this.beds.push(wind(ctx, amb, this.noise, 0.02, 320));
        this.beds.push(
          pad(
            ctx,
            mus,
            // G major / E minor: G (G D G B D) · Em (E B G B E)
            [
              [43, 50, 55, 59, 62],
              [40, 47, 55, 59, 64],
            ],
            22,
            0.035,
            1100,
          ),
        );
        this.birdDensity = 0.25;
        break;
      case 'silence':
        break;
    }
    this.nextBird = now + rand(1, 3);
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.beds.forEach((b) => b.tick?.(now));
    if (this.birdDensity > 0 && now >= this.nextBird) {
      birdPhrase(ctx, this.dest('ambience'), rand(0.008, 0.022));
      this.nextBird = now + rand(1.2, 4.5) / this.birdDensity;
    }
  }

  // ------------------------------------------------------------ one-shots
  footstep(mat: Material, intensity = 1): void {
    if (this.ready) footstep(this.ctx!, this.dest('sfx'), this.noise, mat, intensity);
  }
  /** The sound-trail bell; pan −1..1 toward the chime; gain by distance. */
  trailBell(pan: number, gain: number): void {
    if (this.ready) distantBell(this.ctx!, this.dest('sfx'), gain, pan);
  }
  chime(pan = 0): void {
    if (this.ready) windChime(this.ctx!, this.dest('sfx'), 0.07, pan, 9);
  }
  /**
   * The recurring tune (synths/motif.ts) on the Cues bus: only `Revelation` (r.peak()) calls it.
   * One at a time: a request within MOTIF_GAP seconds of the last tune is dropped (returns false).
   * While it plays the music and ambience beds dip to 0.5 for ~3 s; the low swell rises under it
   * ('full' a little more). Silent (but still counted) with the Cues volume at 0, before unlock,
   * or while paused.
   */
  motif(level: MotifLevel, pan = 0, info: { world?: string; trigger?: string } = {}, variant: TuneVariant = 'default'): boolean {
    const now = performance.now();
    const played = now >= this.motifUntil;
    let audible = false;
    if (played) {
      this.motifUntil = now + MOTIF_GAP * 1000;
      audible = this.ready && !this.paused && settings.data.sfx > 0;
      if (audible) {
        const ctx = this.ctx!;
        motif(ctx, this.dest('sfx'), this.noise, level, Math.max(-0.6, Math.min(0.6, pan)), variant);
        swell(ctx, this.tuneMusic, level === 'full' ? 1 : 0.7);
        this.duckForTune();
      }
    }
    this.motifLog.push({ t: +(now / 1000).toFixed(2), world: info.world ?? '', trigger: info.trigger ?? level, level, played, audible });
    if (this.motifLog.length > 200) this.motifLog.shift();
    return played;
  }

  /** A revelation peak without the tune (the worlds that don't carry it): only the low swell. */
  peakSwell(level = 0.7): void {
    if (this.ready && !this.paused) swell(this.ctx!, this.tuneMusic, level);
  }

  /** Seconds until the tune may play again (0 = now). */
  motifWait(): number {
    return Math.max(0, (this.motifUntil - performance.now()) / 1000);
  }

  /** The beds dip under the tune (their own stage, so the scenes' duck() levels are kept). */
  private duckForTune(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    for (const b of ['music', 'ambience'] as const) {
      const g = this.tuneDuck[b].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(TUNE_DUCK, t + 0.35);
      g.setValueAtTime(TUNE_DUCK, t + 0.35 + TUNE_DUCK_HOLD);
      g.linearRampToValueAtTime(1, t + 0.35 + TUNE_DUCK_HOLD + 1.6);
    }
  }

  stone(i: number, pan: number): void {
    if (this.ready) stoneRise(this.ctx!, this.dest('sfx'), i, pan);
  }
  tick2(): void {
    if (this.ready) softTick(this.ctx!, this.dest('sfx'));
  }

  dispose(): void {
    window.clearInterval(this.timer);
  }
}

export const audio = new AudioDirectorImpl();
export type { Material };
