/**
 * Procedural Web Audio graph.
 *
 *   beds/one-shots → bus (volume) → busDuck → master → soft low-pass → compressor → out
 *
 * Buses: music, ambience, sfx (shown in the UI as Music / Ambience / Cues; the
 * settings keys stay music / ambience / sfx). Ambience also has a stillness gain,
 * so the ambience bed softens as the player becomes still.
 * Audio starts only after `unlock()` is called from a user gesture.
 *
 * Shared v2 API:
 *   audio.motif('faint' | 'soft' | 'full', pan?)  the recurring chime motif (synths/motif.ts)
 *   audio.pause() / audio.resume()                pause menu + background (the game decides when to resume)
 */
import { settings } from '../core/Settings';
import { makeNoise, rand, type NoiseBank } from './synths/noise';
import { pad, rustle, water, wind, type Bed } from './synths/beds';
export type { Bed, NoiseBank };
import { birdPhrase, distantBell, footstep, softTick, stoneRise, windChime, type Material } from './synths/oneshots';
import { motif, type MotifLevel } from './synths/motif';
import { villageBed } from './synths/village';
export type { MotifLevel };

/** 'sfx' is labelled "Cues" in the UI. */
export type Bus = 'music' | 'ambience' | 'sfx';
export const BUS_LABEL: Record<Bus, string> = { music: 'Music', ambience: 'Ambience', sfx: 'Cues' };
export type Soundscape = 'village' | 'forest' | 'lake' | 'mountain' | 'valley' | 'sky' | 'clearing' | 'clearing-warm' | 'silence';
/** Builds an extra bed / one-shot on a bus (world scenes keep their own synths in src/audio/synths/<world>.ts). */
export type BedFactory = (ctx: AudioContext, dest: AudioNode, noise: NoiseBank) => Bed;
export type OneShot = (ctx: AudioContext, dest: AudioNode, noise: NoiseBank) => void;

class AudioDirectorImpl {
  ctx: AudioContext | null = null;
  private noise!: NoiseBank;
  private master!: GainNode;
  private busGain = {} as Record<Bus, GainNode>;
  private busDuck = {} as Record<Bus, GainNode>;
  private stillGain!: GainNode;
  private beds: Bed[] = [];
  private rustleBed: Bed | null = null;
  private waterBed: Bed | null = null;
  private windBed: Bed | null = null;
  private scape: Soundscape = 'silence';
  private built: Soundscape | null = null;
  private timer = 0;
  private nextBird = 0;
  private nextSignature = 0;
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
        duck.connect(this.master);
        const g = ctx.createGain();
        g.connect(duck);
        this.busGain[b] = g;
        this.busDuck[b] = duck;
      }
      // ambience gets an extra stillness stage in front of its bus
      this.stillGain = ctx.createGain();
      this.stillGain.connect(this.busGain.ambience);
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
  }

  private dest(bus: Bus): AudioNode {
    return bus === 'ambience' ? this.stillGain : this.busGain[bus];
  }

  /** Ducking API: move a bus toward `amount` (1 = unducked) over `seconds`. */
  duck(bus: Bus, amount: number, seconds = 1.5): void {
    if (!this.ctx) return;
    this.busDuck[bus].gain.setTargetAtTime(Math.max(0, amount), this.ctx.currentTime, Math.max(0.01, seconds / 3));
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
    this.nextSignature = Infinity;
    switch (s) {
      case 'village':
        this.beds.push(villageBed(ctx, amb, this.noise));
        break;
      case 'forest':
        this.beds.push(wind(ctx, amb, this.noise, 0.07, 480));
        this.rustleBed = rustle(ctx, amb, this.noise);
        this.beds.push(this.rustleBed);
        this.birdDensity = 1;
        this.nextSignature = now + 18;
        break;
      case 'lake':
        this.waterBed = water(ctx, amb, this.noise, 0.14);
        this.beds.push(this.waterBed);
        this.beds.push(wind(ctx, amb, this.noise, 0.03, 300));
        this.beds.push(
          pad(
            ctx,
            mus,
            [
              [50, 57, 62, 66],
              [47, 54, 59, 62],
              [43, 50, 57, 62],
              [45, 52, 57, 61],
            ],
            20,
            0.035,
            800,
          ),
        );
        break;
      case 'mountain':
        // high, open air: a broad wind bed the scene can swell for gusts; one thin drone
        this.windBed = wind(ctx, amb, this.noise, 0.06, 560);
        this.beds.push(this.windBed);
        this.beds.push(pad(ctx, mus, [[45, 52, 57], [43, 50, 55]], 28, 0.022, 700));
        break;
      case 'valley':
        // fog: muffled low wind and a slow, unresolved pad
        this.beds.push(wind(ctx, amb, this.noise, 0.035, 220));
        this.beds.push(
          pad(
            ctx,
            mus,
            [
              [41, 48, 56, 60],
              [40, 47, 55, 62],
            ],
            24,
            0.026,
            520,
          ),
        );
        break;
      case 'sky':
        // near silence: the sparsest bed of the journey
        this.beds.push(wind(ctx, amb, this.noise, 0.012, 300));
        break;
      case 'clearing':
        this.beds.push(wind(ctx, amb, this.noise, 0.018, 260));
        this.beds.push(pad(ctx, mus, [[38, 50]], 26, 0.03, 600));
        break;
      case 'clearing-warm':
        this.beds.push(wind(ctx, amb, this.noise, 0.02, 320));
        this.beds.push(
          pad(
            ctx,
            mus,
            [
              [50, 57, 62, 66, 69],
              [45, 52, 57, 61, 64],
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
    if (now >= this.nextSignature) {
      // the faint motif: present all along, audible mostly when the forest quiets
      motif(ctx, this.dest('sfx'), 'faint', rand(-0.4, 0.6));
      this.nextSignature = now + rand(22, 28);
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
  /** The recurring chime motif (forest, lake, summit, finale). Routed to the Cues bus. */
  motif(level: MotifLevel, pan = 0): void {
    if (this.ready) motif(this.ctx!, this.dest('sfx'), level, pan);
  }
  /** v1 name, kept for old call sites: now the shared motif. */
  signature(mode: 'faint' | 'full'): void {
    this.motif(mode);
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
