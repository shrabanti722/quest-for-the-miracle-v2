/**
 * Revelation (v2.2, docs/CHANGES-v2.2.md §A): every world's main moment, as one awaitable script in
 * five phases. Exposed as `this.revelation` on every WorldScene. How to use it: §D of that doc.
 *
 *   1. Hush    (1.5–2.5 s)  prompts, hints, Show the way, captions, the NPC line and the chapter title
 *                           fade (captions reach screen readers only); ambience and music duck to
 *                           near-silence; particles slow almost to a stop; the camera eases to `frame`;
 *                           input is held (the traveller stays, or sits with `sit: true`).
 *   2. Unfold  (4–8 s)      the scene's `unfold(r)` changes the world slowly, one focal thing at a time,
 *                           while a low swell rises underneath with the lead-in (v2.3: soft harp notes
 *                           gathering and climbing toward the expected peak, `leadIn`); at the "wow"
 *                           it calls `r.peak()`: the tune, once (if it forgets, the tune plays when
 *                           unfold resolves), arriving as the lead-in's culmination.
 *   3. Wonder  (2–3 s)      nothing new; the image breathes over a held low pad (default 3 s).
 *   4. Words               `overlay.reveal(words)`: each beat fades in (~1.5 s), ~0.7 s between beats,
 *                           alone on screen. Control returns ~0.6 s after the last beat is in (owner
 *                           feedback: don't make the player wait); the words then stay `hold` s (~3.5)
 *                           or until the traveller moves (`holdUntilMove`), and fade out (~1.5 s).
 *   5. Release (~2 s)       ambience, particles and the HUD come back, control returns, and the scene's
 *                           `release(r)` opens the route. With `peakIn: 'release'` the peak (the tune
 *                           + the swell) comes here instead, from the scene's release (the lake: the
 *                           stones rise after the words).
 *
 * Before it starts: while the traveller stands still in an idle Discovery's zone (its 3 s), the world
 * quiets progressively (anticipation, v1 style): the beds soften, particles slow, the vignette
 * deepens a little and the HUD text recedes. Moving away undoes it.
 *
 * Robustness: every wait runs on the scene clock (the pause menu and the background tab stop it; the
 * words are pause-aware too); a reload restores the completed state through Discovery (the save is
 * written when the reveal starts) and never replays; `skip` offers a Skip pill (the scene's `onSkip`
 * puts the world in its completed state, then a short release); a scene shutdown aborts cleanly.
 * Reduced motion: no camera move, no blur or rise on the words, opacity fades only, same pacing.
 */
import Phaser from 'phaser';
import { audio, type LeadIn, type MotifLevel, type RevelationPad, type TuneVariant } from '../audio/AudioDirector';
import { VISTA_ZOOM } from './CameraRig';
import { gameState } from './GameState';
import { services } from './services';
import { settings } from './Settings';
import type { WorldScene } from './WorldScene';

/**
 * The worlds whose revelation peak plays the recurring tune (owner, 4 October 2026: "once in the
 * bell in the forest, once in the valley and once in the sky; it doesn't sound good every time").
 * The other peaks keep only the low swell. (v2.4, owner 4 October: the valley's tune is gone; its
 * realization plays v1's own music instead, and its script turns the revelation's music off: `music: false`.)
 */
const TUNE_WORLDS: ReadonlySet<string> = new Set(['forest', 'sky']);

/**
 * The lead-in under each world's Unfold (v2.3, owner 4 October 2026: "put some music before it and
 * then the tune comes"): `peakAt` = seconds from the Unfold's start to its peak as built; `notes`
 * the notes' level (0: none, the pad only). The sky's own star glints are its build-up (notes 0);
 * the clearing has its own finale (synths/finale.ts). A script's `leadIn` overrides these.
 */
const LEAD_IN: Record<string, LeadInSpec> = {
  forest: { peakAt: 3.9 },
  lake: { peakAt: 4.2 },
  mountain: { peakAt: 7.4 },
  sky: { peakAt: 7.9, notes: 0 },
};

export interface LeadInSpec {
  /** seconds from the Unfold's start to the expected peak */
  peakAt: number;
  /** the notes' level (1 = default, 0 = the pad only) */
  notes?: number;
  /** where there is no tune, close on a soft rolled chord at the peak (default true) */
  arrival?: boolean;
}

/** after the last beat is fully in, this long before control returns (ms) */
const WORDS_SETTLE_MS = 600;

export type RevelationPhase = 'idle' | 'hush' | 'unfold' | 'wonder' | 'words' | 'release';
export type RevelationEnd = 'done' | 'skipped' | 'aborted';

export interface RevelationScript {
  /** for the ?debug=1 log and `revelation.log` (default: the world's name) */
  id?: string;
  /** Hush length in seconds (default 2; 1.5–2.5) */
  hush?: number;
  /** camera framing during the revelation: centre on world x (the traveller stays in view), zoom (default 1.0) */
  frame?: { x: number; zoom?: number } | null;
  /** the traveller sits for it (default: stays standing; the base scene seats them after ~4.5 s still anyway) */
  sit?: boolean;
  /** what changes, for screen readers (announced as Unfold begins; nothing is shown) */
  sr?: string;
  /** Unfold: change the world slowly; call r.peak() at the "wow". Resolve when the unfolding is done. */
  unfold: (r: RevelationRun) => Promise<unknown> | void;
  /** the tune at the peak: level (default 'soft'), pan toward world x, variant ('clearing': ends on a held G4) */
  tune?: { level?: MotifLevel; x?: number; variant?: TuneVariant };
  /**
   * where the peak (the tune + the swell) belongs: 'unfold' (default: the scene calls r.peak() in
   * its unfold, or the tune plays as unfold resolves) or 'release' (the scene calls r.peak() from its
   * release, after the words: the lake's stones; the low pad is kept for it, and the tune still
   * plays at the end of the release if the scene never called it)
   */
  peakIn?: 'unfold' | 'release';
  /** Wonder length in seconds (default 3: the tune's last note settles before the words) */
  wonder?: number;
  /** the lead-in under the Unfold (default: the world's entry in LEAD_IN; false: none) */
  leadIn?: LeadInSpec | false;
  /**
   * false: none of the revelation's own music for this run: no low pad, no lead-in, no tune and no
   * swell or chord at the peak (the valley: v1's own F major music is the scene's; v2.4, owner)
   */
  music?: boolean;
  /** the music layer after the release: 'resume' (default) or 'rest' (the clearing: its finale carries on) */
  musicAfter?: 'resume' | 'rest';
  /** called as the words begin (e.g. the finale's line cue) */
  onWords?: () => void;
  /** the words, one entry per beat (two beats where the line has a ·) */
  words?: string[];
  /** where the words sit: 'high' (the upper sky, default) or 'centre' */
  wordsAt?: 'high' | 'centre';
  /** seconds: each beat's fade-in (default 1.5), between beats (0.7), the hold after the last (3.5) */
  fadeIn?: number;
  gap?: number;
  hold?: number;
  /** keep the words after `hold` until the traveller moves (control has already returned) */
  holdUntilMove?: boolean;
  /** keep the words after `hold` until this returns true (polled), e.g. "a choice was made" */
  holdUntil?: () => boolean;
  /** the words' fade-out in seconds (default 1.5) */
  fadeOut?: number;
  /** Release: open the route, let the world breathe again (control has returned; ~2 s) */
  release?: (r: RevelationRun) => Promise<unknown> | void;
  /** offer a Skip pill: `onSkip` must put the world in its completed state at once */
  skip?: { label: string; onSkip: () => void };
}

/** The handle a scene's unfold / release receive. */
export interface RevelationRun {
  /** reduced motion is on (same pacing, no camera move, dissolves instead of movement) */
  readonly reduced: boolean;
  /** false once skipped or aborted (stop starting new things) */
  readonly alive: boolean;
  /** the tune, once (+ the low swell); later calls do nothing. Returns whether it played. */
  peak(opts?: { level?: MotifLevel; x?: number; variant?: TuneVariant }): boolean;
  /** wait on the scene clock (pause-aware); resolves false at once when skipped / aborted */
  wait(ms: number): Promise<boolean>;
  /** run fn after ms on the scene clock (not when skipped / aborted) */
  at(ms: number, fn: () => void): void;
  /** a tween as a promise (false when skipped / aborted before it completes) */
  tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<boolean>;
  /** screen readers only */
  say(text: string): void;
  /** the low pad under the revelation: move toward level (0..1) over seconds */
  swell(level: number, seconds: number): void;
}

export interface RevelationLogEntry {
  id: string;
  phase: RevelationPhase | 'peak' | 'end';
  /** seconds since the page loaded */
  t: number;
}

/** near-silence for the beds during a revelation */
const HUSH_LEVEL = 0.08;
/** particles during a revelation (1 = normal) */
const HUSH_PARTICLES = 0.06;

export class Revelation {
  /** a revelation is running (hush → release) */
  active = false;
  /** one has run (or is running) in this scene: the older traveller no longer speaks on his own */
  happened = false;
  phase: RevelationPhase = 'idle';
  /** 0..1 the anticipation (stillness building in an idle discovery's zone), smoothed */
  anticipation = 0;
  /** every phase change (checks / timings) */
  log: RevelationLogEntry[] = [];

  private scene: WorldScene;
  private token = 0;
  private script: RevelationScript | null = null;
  private pad: RevelationPad | null = null;
  private lead: LeadIn | null = null;
  private peaked = false;
  private skipped = false;
  private moved = false;
  private watchMove = false;
  private waits = new Set<() => void>();
  private cutResolve: (() => void) | null = null;
  private cut: Promise<void> = Promise.resolve();
  private frame: { x: number; zoom?: number } | null = null;
  private prevOffset = 0;
  private prevInput = true;
  private particleK = 1;
  private particleTarget = 1;
  /** what this class has added to the vignette's alpha (composes with any scene change) */
  private vBoost = 0;
  private quietSent = -1;
  private hushSent = 1;

  constructor(scene: WorldScene) {
    this.scene = scene;
  }

  /** The HUD and interactions are held (hush → words); prompts, Talk and verbs wait. */
  get quiet(): boolean {
    return this.active && this.phase !== 'release';
  }

  // ------------------------------------------------------------------ the script
  /**
   * Run one revelation (see the file header and docs/CHANGES-v2.2.md §D). Typically returned from a
   * Discovery's onStart, so the discovery completes when the revelation has released.
   */
  async run(s: RevelationScript): Promise<RevelationEnd> {
    if (this.active) return 'aborted';
    const sc = this.scene;
    const ov = services.overlay;
    const token = ++this.token;
    this.active = true;
    this.happened = true;
    this.script = s;
    this.peaked = false;
    this.skipped = false;
    this.moved = false;
    this.watchMove = false;
    this.cut = new Promise((r) => (this.cutResolve = r));
    const reduced = settings.data.reducedMotion;
    const r = this.handle(token, reduced);

    // ---- 1. Hush
    this.mark('hush');
    const H = Math.max(0.5, s.hush ?? 2);
    ov.hush(true);
    ov.clueClear();
    if (ov.clueHeld) ov.clueHide();
    audio.hush(HUSH_LEVEL, H);
    audio.musicRest(true);
    this.hushSent = HUSH_LEVEL;
    this.particleTarget = HUSH_PARTICLES;
    sc.cosmicSky?.defer(90);
    this.prevOffset = sc.rig.targetOffsetX;
    this.frame = !reduced && s.frame ? s.frame : null;
    this.prevInput = sc.inputState.enabled;
    this.holdInput(true);
    if (s.sit) sc.player.sitting = true;
    if (s.skip) ov.skip(s.skip.label, () => this.skip());
    if (!(await this.wait(H * 1000, token))) return this.end(token, r);

    // ---- 2. Unfold (the low swell rises underneath)
    this.mark('unfold');
    const scored = s.music !== false;
    this.pad = scored ? audio.revelationPad() : null;
    const li = !scored ? false : s.leadIn === undefined ? LEAD_IN[sc.world] : s.leadIn;
    this.pad?.to(0.75, li ? Math.max(3, li.peakAt) : 5.5);
    this.lead = li && (li.notes ?? 1) > 0 ? audio.revelationLeadIn({ peakAt: li.peakAt, notes: li.notes }) : null;
    if (s.sr) ov.announce(s.sr);
    try {
      await Promise.race([Promise.resolve(s.unfold(r)), this.cut]);
    } catch (e) {
      console.error(e);
    }
    if (!this.alive(token)) return this.end(token, r);
    if (!this.peaked && s.peakIn !== 'release') r.peak();
    // a deferred peak: the lead-in eases off (the words come first) and gathers again in the release
    if (!this.peaked) this.lead?.settle();

    // ---- 3. Wonder
    this.mark('wonder');
    if (!(await this.wait((s.wonder ?? 3) * 1000, token))) return this.end(token, r);

    // ---- 4. Words: control returns once the last beat is in; the words then hold and fade on their own
    this.mark('words');
    this.pad?.to(0.28, 5);
    try {
      s.onWords?.();
    } catch (e) {
      console.error(e);
    }
    if (s.words?.length) {
      let shown: () => void = () => {};
      const isShown = new Promise<void>((res) => (shown = res));
      const words = ov.reveal(s.words, {
        fadeIn: (s.fadeIn ?? 1.5) * 1000,
        gap: (s.gap ?? 0.7) * 1000,
        hold: Math.max(2.5, s.hold ?? 3.5) * 1000,
        fadeOut: s.fadeOut === undefined ? undefined : s.fadeOut * 1000,
        at: s.wordsAt,
        onShown: () => shown(),
        // holdUntilMove: the words stay until the traveller walks on; holdUntil: until the scene says
        // (or the run is gone)
        until: s.holdUntilMove
          ? () => this.moved || token !== this.token
          : s.holdUntil
            ? () => token !== this.token || !!s.holdUntil?.()
            : undefined,
      });
      await Promise.race([Promise.race([isShown, words]).then(() => this.wait(WORDS_SETTLE_MS, token)), this.cut]);
      if (!this.alive(token)) return this.end(token, r);
      if (s.holdUntilMove) this.watchMove = true;
    }

    // ---- 5. Release
    return this.release(token, r, false);
  }

  /** The Skip pill (when the script offers one): the completed state at once, then a short release. */
  skip(): void {
    const s = this.script;
    if (!this.active || this.skipped || !s?.skip) return;
    this.skipped = true;
    this.mark('end', 'skip');
    this.lead?.stop(1);
    this.lead = null;
    this.flush();
    services.overlay.revealClear();
    try {
      s.skip.onSkip();
    } catch (e) {
      console.error(e);
    }
  }

  /** Scene shutdown / restart: drop everything at once (no scene calls). */
  abort(): void {
    const was = this.active;
    this.token++;
    this.flush();
    this.active = false;
    this.phase = 'idle';
    this.frame = null;
    this.pad?.stop(0.4);
    this.pad = null;
    this.lead?.stop(0.4);
    this.lead = null;
    if (was) audio.musicRest(false);
    const ov = services.overlay;
    ov.hush(false);
    ov.setQuiet(0);
    // the words outlive the run (they hold and fade on their own), so always clear them
    ov.revealClear(true);
    if (was) ov.hideSkip();
    audio.hush(1, 0.4);
    this.hushSent = 1;
    this.quietSent = 0;
    this.anticipation = 0;
  }

  // ------------------------------------------------------------------ per frame (WorldScene.update)
  update(dt: number): void {
    const sc = this.scene;
    const ov = services.overlay;
    // anticipation: stillness building in an idle discovery's zone
    let a = 0;
    if (!this.active && sc.entered && !sc.transitioning) for (const d of sc.discoveries) if (d.state === 'idle') a = Math.max(a, d.progress);
    const k = Math.min(1, dt * (a > this.anticipation ? 2.2 : 1.6));
    this.anticipation += (a - this.anticipation) * k;
    const A = this.anticipation;

    if (!this.active) {
      if (Math.abs(A - this.quietSent) > 0.01 || (A === 0 && this.quietSent !== 0)) {
        this.quietSent = A < 0.005 ? 0 : A;
        ov.setQuiet(this.quietSent);
      }
      const h = 1 - 0.5 * A;
      if (Math.abs(h - this.hushSent) > 0.02 || (A < 0.005 && this.hushSent !== 1)) {
        this.hushSent = A < 0.005 ? 1 : h;
        audio.hush(this.hushSent, 0.6);
      }
    }

    // particles: slowed by the anticipation, almost stopped by the hush, eased back by the release
    this.particleK += (this.particleTarget - this.particleK) * Math.min(1, dt * (this.particleTarget < this.particleK ? 1.6 : 0.8));
    const pk = Math.min(this.particleK, 1 - 0.75 * A);
    if (pk < 0.999) sc.particles.timeScale = Math.min(sc.particles.timeScale, pk);

    // the light focuses a little (the vignette deepens)
    const want = 0.13 * (this.quiet ? 1 : A);
    const boost = this.vBoost + (want - this.vBoost) * Math.min(1, dt * 1.5);
    sc.vignette.setAlpha(Math.max(0, sc.vignette.alpha - this.vBoost + boost));
    this.vBoost = boost;

    // the camera frame (none with reduced motion)
    if (this.frame) {
      const z = this.frame.zoom ?? VISTA_ZOOM;
      const half = sc.rig.halfW(z);
      const max = Math.max(0, half - 150);
      sc.rig.targetOffsetX = Phaser.Math.Clamp(this.frame.x - sc.player.x, -max, max);
      sc.rig.targetZ = z;
    }

    // the traveller stays seated for a `sit` revelation (a last step's momentum would stand them up)
    if (this.quiet && this.script?.sit && !this.watchMove) sc.player.sitting = true;

    // holdUntilMove: the first step after control returned
    if (this.watchMove && !this.moved && (sc.inputState.active || sc.player.speed > 8)) this.moved = true;
  }

  // ------------------------------------------------------------------ internals
  private async release(token: number, r: RevelationRun, quick: boolean): Promise<RevelationEnd> {
    const sc = this.scene;
    const ov = services.overlay;
    const s = this.script!;
    this.mark('release');
    ov.hideSkip();
    this.holdInput(false);
    this.frame = null;
    sc.rig.targetOffsetX = this.prevOffset;
    this.particleTarget = 1;
    // a peak still to come (peakIn: 'release') keeps the low pad for its swell, and the beds return
    // more slowly so the tune is heard
    const deferred = s.peakIn === 'release' && !this.peaked && !quick && this.alive(token);
    audio.hush(1, quick ? 1 : deferred ? 4.5 : 2.6);
    if (s.musicAfter !== 'rest') audio.musicRest(false);
    this.hushSent = 1;
    if (!deferred) {
      this.pad?.stop(quick ? 1.2 : 4);
      this.pad = null;
      // (after a peak the lead-in rings out and frees itself)
      if (!this.peaked) this.lead?.stop(quick ? 1 : 3);
      this.lead = null;
    } else {
      // gather again into the peak the scene's release brings (the lake's stones)
      this.lead?.regather(0.5);
    }
    ov.hush(false);
    sc.reofferWay();
    try {
      await Promise.race([Promise.resolve(s.release?.(r)), token === this.token ? new Promise<void>((res) => sc.time.delayedCall(deferred ? 5000 : 4000, res)) : Promise.resolve()]);
    } catch (e) {
      console.error(e);
    }
    if (token !== this.token) return 'aborted';
    if (deferred) {
      if (!this.peaked) r.peak();
      this.pad?.stop(4);
      this.pad = null;
      this.lead = null;
    }
    if (!quick) await this.sleep(2000, token);
    if (token !== this.token) return 'aborted';
    this.active = false;
    this.phase = 'idle';
    this.mark('end');
    return this.skipped ? 'skipped' : 'done';
  }

  /** A phase was cut short: skipped → a short release; aborted → nothing more. */
  private end(token: number, r: RevelationRun): Promise<RevelationEnd> | RevelationEnd {
    if (token !== this.token) return 'aborted';
    return this.release(token, r, true);
  }

  private alive(token: number): boolean {
    return token === this.token && !this.skipped;
  }

  private handle(token: number, reduced: boolean): RevelationRun {
    const self = this;
    const sc = this.scene;
    return {
      reduced,
      get alive() {
        return self.alive(token);
      },
      peak: (o = {}) => this.peak(token, o),
      wait: (ms) => this.wait(ms, token),
      at: (ms, fn) => {
        sc.time.delayedCall(ms, () => {
          if (self.alive(token)) fn();
        });
      },
      tween: (cfg) =>
        new Promise<boolean>((resolve) => {
          let settled = false;
          const done = (ok: boolean) => {
            if (settled) return;
            settled = true;
            this.waits.delete(flush);
            resolve(ok);
          };
          const flush = () => done(false);
          if (!self.alive(token)) return resolve(false);
          this.waits.add(flush);
          const own = cfg.onComplete as ((...args: unknown[]) => void) | undefined;
          sc.tweens.add({
            ...cfg,
            onComplete: (...args: unknown[]) => {
              own?.(...args);
              done(self.alive(token));
            },
          });
        }),
      say: (text) => services.overlay.announce(text),
      swell: (level, seconds) => this.pad?.to(level, seconds),
    };
  }

  private peak(token: number, o: { level?: MotifLevel; x?: number; variant?: TuneVariant }): boolean {
    if (this.peaked || !this.alive(token)) return false;
    this.peaked = true;
    const sc = this.scene;
    const t = { ...this.script?.tune, ...o };
    const pan = t.x === undefined ? 0 : Phaser.Math.Clamp((t.x - sc.player.x) / 700, -0.8, 0.8);
    const id = this.script?.id ?? sc.world;
    // the tune itself only where the owner wants it (forest, valley, sky) and as the finale's own
    // statement (the clearing's 'finale' variant); elsewhere just the swell
    const scored = this.script?.music !== false;
    const tuned = scored && (TUNE_WORLDS.has(sc.world) || t.variant === 'finale');
    const played = tuned ? audio.motif(t.level ?? 'soft', pan, { world: sc.world, trigger: `${id} (revelation peak)` }, t.variant ?? 'default') : false;
    if (!tuned && scored) audio.peakSwell(t.level === 'full' ? 1 : 0.7);
    // the lead-in culminates: its last notes ring under the tune (or a soft rolled chord, no tune)
    const li = this.script?.leadIn === undefined ? LEAD_IN[sc.world] : this.script.leadIn;
    this.lead?.peak(!tuned && !!li && li.arrival !== false);
    this.mark('peak');
    // the swell crests with the tune, then settles into the held pad of Wonder
    this.pad?.to(1, 1.4);
    sc.time.delayedCall(2600, () => this.token === token && this.pad?.to(0.5, 4));
    return played;
  }

  /** Scene-clock wait that resolves false at once on skip / abort. */
  private wait(ms: number, token: number): Promise<boolean> {
    if (!this.alive(token)) return Promise.resolve(false);
    return this.sleep(ms, token);
  }

  private sleep(ms: number, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        this.waits.delete(flush);
        resolve(ok);
      };
      const flush = () => done(false);
      this.waits.add(flush);
      this.scene.time.delayedCall(ms, () => done(this.alive(token) || (this.skipped && token === this.token)));
    });
  }

  private flush(): void {
    const all = [...this.waits];
    this.waits.clear();
    all.forEach((f) => f());
    this.cutResolve?.();
    this.cutResolve = null;
  }

  private holdInput(on: boolean): void {
    const sc = this.scene;
    const touch = services.touch;
    if (on) {
      sc.cancelAutoWalk();
      sc.inputState.enabled = false;
      touch.enabled = false;
      touch.reset();
    } else if (!sc.transitioning && this.prevInput) {
      sc.input.keyboard?.resetKeys();
      sc.inputState.enabled = true;
      touch.enabled = true;
    }
  }

  private mark(phase: RevelationLogEntry['phase'], note?: string): void {
    if (phase !== 'peak' && phase !== 'end') this.phase = phase;
    const id = this.script?.id ?? this.scene.world;
    const t = +(performance.now() / 1000).toFixed(2);
    this.log.push({ id, phase, t });
    if (gameState.debug) console.info(`[revelation] ${this.scene.world} · ${id} · ${phase}${note ? ` (${note})` : ''} · t ${t} s`);
  }
}
