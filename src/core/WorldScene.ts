/**
 * Base world scene: loads layout + layers (or placeholders), builds parallax,
 * the traveller, camera rig, stillness, particles, light overlays, prompts,
 * footsteps, exits and transitions. Subclasses add the world's puzzle.
 *
 * Shared v2 systems (Phase 1) used by every world:
 *   next                         from data/chapters.ts (never set it in a scene)
 *   new Discovery(this, {...})   reveals with stillness / verb / Show the way (core/Discovery.ts)
 *   revelation                   v2.2: every world's main moment (core/Revelation.ts): Hush → Unfold
 *                                (r.peak() = the tune, the only place it plays) → Wonder → Words →
 *                                Release; `await this.revelation.run({...})` (docs/CHANGES-v2.2.md §D)
 *   addNpc(x, y, lines, opts?)   the older traveller (v2.2 §C): stands or sits, faces the traveller,
 *                                speaks his lines in order as they come near (each fades in above
 *                                him, ~4.5 s, a short pause between), stops if they walk away and
 *                                resumes later; Talk says them again
 *   warmLight(x, y, opts)        the recurring ivory light (core/WarmLight.ts)
 *   autoWalkTo(x, y?)            walk the traveller under control; resolves true on arrival
 *   registerA11y([{label, run, when?}])  the accessible action route (default: discoveries + Continue)
 *   help()                       Help: assist the nearest unresolved discovery
 *   pauseGame() / resumeGame()   pause menu and background (scene + tweens + timers + audio)
 *   restartChapter()             forget this chapter's discoveries and start it again
 *   cosmic / cosmicSky           the shared cosmic sky (v2.1, core/CosmicSky.ts): star twinkle +
 *                                occasional shooting stars over the sky layer; configure with
 *                                `protected override cosmic = { ... }` or opt out with `false`
 * On entry the base class saves a checkpoint, shows the chapter title card and
 * announces the chapter description to screen readers.
 *
 * Cosmic day (v2.1): the default light is an "airglow" (a soft ambient-tinted lift over the
 * land and the horizon, nothing over the upper sky) and a light violet vignette; neither may
 * darken the land into night (docs/CHANGES-v2.1.md §C).
 */
import Phaser from 'phaser';
import { audio, type Material, type Soundscape } from '../audio/AudioDirector';
import { CHAPTERS, JOURNEY, nextWorld } from '../data/chapters';
import { LINES } from '../data/lines';
import type { WorldLayout } from '../data/worlds';
import type { A11yAction } from '../ui/Overlay';
import { loadWorld, releaseWorld } from './Assets';
import { BASE_ZOOM, CameraRig, VISTA_ZOOM } from './CameraRig';
import { gameState, SCENE_FOR_WORLD, tier, type WorldKey } from './GameState';
import { InputState } from './Input';
import type { Discovery } from './Discovery';
import { CosmicSky, type CosmicOpts } from './CosmicSky';
import { Interactables, type Zone } from './Interactables';
import { Parallax } from './Parallax';
import { Particles } from './Particles';
import { Player, SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT } from './Player';
import { Revelation } from './Revelation';
import { save } from './Save';
import { services } from './services';
import { settings } from './Settings';
import { Stillness } from './Stillness';
import { WarmLight, type WarmLightOpts } from './WarmLight';

export interface WorldSceneData {
  warm?: boolean;
}

/** NPC lines sit this far above the speaker's feet: above the Talk prompt (promptY = y − 62 / − 50). */
const NPC_LINE_DY = { stand: 92, sit: 72 } as const;
/** the NPC line's fade-out (overlay.css #line, ms): a line's time on screen includes it */
const NPC_LINE_OUT = 1000;
/** the older traveller notices the traveller (leans a little toward them) within this distance (design px) */
const NPC_NOTICE_AT = 380;
/** ... and taps his staff (once, a quiet "here I am") within this distance */
const NPC_TAP_AT = 470;
/** the slow nod before his first line: the line begins this far into it (s) */
const NPC_NOD_LEAD = 0.6;

export interface NpcOpts {
  /** 'stand' (default) or 'sit' (cross-legged on the ground, gazing up: the Silent Sky's cliff) */
  pose?: 'stand' | 'sit';
  /** accessible route: "Talk to <name>" (default LINES.olderTraveller) */
  name?: string;
  /** he begins to speak when the traveller comes this close (design px, default 150) */
  near?: number;
  /** ... and falls silent (to resume later) when they go this far (default 340) */
  far?: number;
  /**
   * seconds each line is on screen, its soft fade-in and fade-out included (default: by its length,
   * ~3.4–4.6 s), and the pause between one line gone and the next (default 0.8)
   */
  lineSeconds?: number;
  gapSeconds?: number;
  /** his first line never begins sooner than this into the chapter (default 4 s: the title card first; his
   *  nod may begin just before) */
  after?: number;
  /** which way he faces, always (default true: left, toward where the traveller arrives from). He never
   *  turns: a flipped 2D sprite reads as a flip, not a turn (owner, 3 October 2026) */
  faceLeft?: boolean;
  /** extra scale (e.g. the valley's perspective at his feet) */
  scale?: number;
}

export interface Npc {
  img: Phaser.GameObjects.Image;
  /** the soft neutral pool of light at his feet (noticeable, never the warm light motif) */
  pool: Phaser.GameObjects.Image;
  x: number;
  y: number;
  lines: string[];
  zone: Zone;
  /** for the accessible route ("Talk to the older traveller") */
  name: string;
  pose: 'stand' | 'sit';
  opts: { near: number; far: number; lineSeconds: number; gapSeconds: number; after: number };
  /** the next line he will say */
  next: number;
  /** seconds left on the line he is saying (0 = silent) */
  speaking: number;
  /** the length (s) of the line he is saying */
  lineLen: number;
  /** seconds until he may say the next line */
  pause: number;
  /** he is in the middle of saying his lines (keeps going while the traveller is within `far`) */
  inSequence: boolean;
  /** he has said every line once on his own */
  told: boolean;
  /** Talk asked for the lines again */
  repeating: boolean;
  facing: 1 | -1;
  /** he has noticed the traveller (he leans a little toward them while they are near) */
  noticed: boolean;
  /** seconds until the line that follows his nod (-1: none pending) */
  pending: number;
  /** gestures (0..1 / px), applied every frame */
  base: number;
  leanK: number;
  nodK: number;
  dip: number;
  /** sceneTime of his last staff tap (-99: never) */
  tapAt: number;
}

interface AutoWalk {
  x: number;
  y: number;
  resolve: (arrived: boolean) => void;
  stuck: number;
}

let current: WorldScene | null = null;
export const currentScene = (): WorldScene | null => current;

export abstract class WorldScene extends Phaser.Scene {
  abstract readonly world: WorldKey;
  abstract readonly soundscape: Soundscape;
  /** next world, if any (journey order lives in data/chapters.ts) */
  get next(): WorldKey | null {
    return nextWorld(this.world);
  }
  /** seconds of stillness for this world's still:reached */
  readonly stillThreshold: number = 3;
  /**
   * The shared cosmic sky (twinkle + occasional shooting stars). Override per scene, e.g.
   * `protected override cosmic: CosmicOpts = { twinkle: 0.6, every: [30, 70] }`, or `false`.
   */
  protected cosmic: CosmicOpts | false = {};
  /** the running cosmic sky (null when opted out); `cosmicSky.shootingStar()` / `.defer(s)` */
  cosmicSky: CosmicSky | null = null;
  /** ms from the start of this world's load (layout + layer rasterization) to ready (debug overlay) */
  loadMs = 0;

  Q = 1;
  layout!: WorldLayout;
  parallax!: Parallax;
  player!: Player;
  rig!: CameraRig;
  stillness!: Stillness;
  particles!: Particles;
  inputState!: InputState;
  interact = new Interactables();
  npcs: Npc[] = [];
  /** seconds since no NPC line was showing (Discovery's stillness waits for him) */
  npcQuietFor = 99;
  discoveries: Discovery[] = [];
  /** v2.2: the five-phase Revelation (core/Revelation.ts) */
  revelation!: Revelation;
  ready = false;
  /** gameplay has started in this scene (after Begin / the transition) */
  entered = false;
  transitioning = false;
  exitOpen = true;
  sceneTime = 0;
  /** sceneTime when the chapter began (its title card shows then) */
  enteredAt = 0;
  data_: WorldSceneData = {};
  protected wash!: Phaser.GameObjects.Image;
  /** the light violet vignette (the Revelation deepens it a little) */
  vignette!: Phaser.GameObjects.Image;
  protected vistaAllowed = true;
  private preloaded = false;
  private stuckTime = 0;
  private movedOnce = false;
  private moveHintShown = false;
  private debugTimer = 0;
  private lastPromptZone: Zone | null = null;
  private unsubSettings: (() => void) | null = null;
  private walk: AutoWalk | null = null;
  private a11y: A11yAction[] | null = null;
  private wayOwner: Discovery | null = null;
  private pausedGame = false;
  private helpTimer = 0;

  init(data: WorldSceneData): void {
    this.data_ = data ?? {};
    this.ready = false;
    this.transitioning = false;
    this.npcs = [];
    this.npcQuietFor = 99;
    this.discoveries = [];
    this.revelation = new Revelation(this);
    this.interact = new Interactables();
    this.entered = false;
    this.walk = null;
    this.a11y = null;
    this.wayOwner = null;
    this.pausedGame = false;
    this.sceneTime = 0;
    this.enteredAt = 0;
    this.preloaded = false;
    this.movedOnce = false;
    this.moveHintShown = false;
    this.cosmicSky = null;
  }

  create(): void {
    current = this;
    this.cameras.main.setBackgroundColor('#141c5e');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    void this.build();
  }

  private async build(): Promise<void> {
    const t = tier();
    this.Q = t.Q;
    const t0 = performance.now();
    const assets = await loadWorld(this.textures, this.world, t.Q, t.maxTextureSize);
    if (!this.sys.isActive()) return;
    this.loadMs = performance.now() - t0;
    this.layout = assets.layout;
    this.parallax = new Parallax(this, assets.layers, t.Q);
    if (this.cosmic !== false) {
      this.cosmicSky = new CosmicSky(this, this.layout.cosmic ?? null, t.Q, this.cosmic);
      this.cosmicSky.land = this.parallax.layers.filter((l) => l.def.scrollFactor > 0);
    }

    const reduced = settings.data.reducedMotion;
    this.particles = new Particles(this, t.Q, t.particleDensity, reduced);
    this.player = new Player(this, this.layout.spawn.x, this.clampBandY(this.layout.spawn.y, this.layout.spawn.x), t.Q);
    this.player.constrain = (x, y, px, py) => this.constrain(x, y, px, py);
    this.player.on('step', (k: number) => audio.footstep(this.material(this.player.x, this.player.y), 0.55 + 0.45 * k));
    this.rig = new CameraRig(this.cameras.main, t.Q, this.layout.width, this.player.x);
    this.rig.reducedMotion = reduced;
    this.stillness = new Stillness(this.stillThreshold);
    this.inputState = new InputState(this);
    this.inputState.projectTap = (p) => this.projectTap(p);

    // light (cosmic day): an ambient-tinted airglow over the land and the horizon (none over
    // the upper sky, which stays deep blue) and a light tinted vignette
    const amb = Phaser.Display.Color.HexStringToColor(this.layout.tint.ambient).color;
    const sh = Phaser.Display.Color.HexStringToColor(this.layout.tint.shadow).color;
    this.wash = this.add.image(0, 0, 'engine:airglow').setOrigin(0, 0).setDepth(110).setTint(amb).setAlpha(0.2);
    this.vignette = this.add.image(0, 0, 'engine:vignette').setOrigin(0, 0).setDepth(111).setTint(sh).setAlpha(0.2);

    this.stillness.on('still:progress', (tt: number) => this.onStillProgress(tt));
    this.stillness.on('still:start', () => this.events.emit('still:start'));
    this.stillness.on('still:end', () => this.onStillEnd());
    this.stillness.on('still:reached', () => this.onStillReached());

    this.unsubSettings = settings.onChange((s) => {
      if (!this.particles) return;
      this.particles.setReduced(s.reducedMotion);
      this.rig.reducedMotion = s.reducedMotion;
    });

    this.setup();
    for (const d of this.discoveries) d.restoreIfDone();
    this.rig.snapTo(this.player.x);
    this.parallax.update(this.rig.D);
    this.ready = true;
    // one frame to upload textures, then reveal
    this.time.delayedCall(60, () => this.reveal());
  }

  private reveal(): void {
    const ov = services.overlay;
    if (!gameState.begun) {
      ov.setStartReady();
      void ov.veilOut(1200);
      return;
    }
    audio.setSoundscape(this.soundscape);
    this.inputState.enabled = true;
    services.touch.enabled = true;
    void ov.veilOut(2400);
    this.enterWorld();
    this.onEnter();
    if (ov.paused || ov.resumeVisible) this.pauseGame(); // paused during the transition
  }

  /** Called by main when the player presses Begin on the start screen. */
  begin(): void {
    audio.setSoundscape(this.soundscape);
    if (!this.ready) return;
    this.sceneTime = 0;
    this.inputState.enabled = true;
    services.touch.enabled = true;
    this.enterWorld();
    this.onEnter();
  }

  /** Chapter entry: checkpoint, title card, screen-reader description, accessible route. */
  private enterWorld(): void {
    this.entered = true;
    this.enteredAt = this.sceneTime;
    const ch = CHAPTERS[this.world];
    save.checkpoint(this.world);
    const ov = services.overlay;
    ov.setMenuNote(save.failed ? LINES.saveFailed : null);
    ov.chapter(ch.name);
    ov.describe(`${ch.name}. ${ch.describe}`);
    ov.setA11yActions(this.a11y ?? this.defaultA11y());
  }

  // ---------------------------------------------------------------- hooks
  protected abstract setup(): void;
  protected abstract sceneUpdate(dt: number): void;
  protected abstract material(x: number, y: number): Material;
  protected onEnter(): void {}
  protected onStillProgress(t: number): void {
    this.particles.timeScale = 1 - 0.7 * t;
    audio.setStillness(t);
  }
  protected onStillEnd(): void {
    if (this.vistaAllowed) this.rig.targetZ = BASE_ZOOM;
  }
  protected onStillReached(): void {}

  /** Keep the feet inside the walkable band (subclasses add gates). */
  protected constrain(x: number, y: number, _px: number, _py: number): { x: number; y: number } {
    const cx = Phaser.Math.Clamp(x, 30, this.layout.width - 30);
    return { x: cx, y: this.clampBandY(y, cx) };
  }

  /** Walkable feet range at world x. Flat by default; sloped worlds (the mountain) override. */
  protected bandAt(_x: number): [number, number] {
    return this.layout?.band ?? [540, 630];
  }

  protected clampBandY(y: number, x = this.player?.x ?? 0): number {
    const [a, b] = this.bandAt(x);
    return Phaser.Math.Clamp(y, a, b);
  }

  // ---------------------------------------------------------------- loop
  override update(_time: number, deltaMs: number): void {
    if (!this.ready) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    this.sceneTime += dt;
    const canvas = this.game.canvas;
    const inp = this.inputState;
    inp.update((sx, sy) => this.rig.screenToWorld(sx, sy, canvas), this.player);
    this.updateAutoWalk(dt);

    this.player.update(dt, inp.move);
    // a tap target we cannot reach must not block stillness
    if (inp.tapTarget && this.player.speed < 5) {
      this.stuckTime += dt;
      if (this.stuckTime > 0.3) inp.cancelTap();
    } else this.stuckTime = 0;

    this.stillness.update(dt, this.player.speed, inp.active);
    audio.setMovement(Math.min(1, this.player.speed / this.player.maxSpeed));

    if (this.vistaAllowed && this.stillness.stillFor > 3 && !settings.data.reducedMotion) this.rig.targetZ = VISTA_ZOOM;
    if (this.stillness.stillFor > 4.5) this.player.sitting = true;
    // anticipation, hush, framing (after the stillness response, before the camera)
    this.revelation.update(dt);

    this.rig.update(dt, this.player.x, this.player.y, this.player.vx, this.player.facing);
    this.parallax.update(this.rig.D);
    this.cosmicSky?.update(dt, this.rig.D);
    const view = this.rig.view();
    this.pin(this.wash, view);
    this.pin(this.vignette, view);
    this.particles.update(dt, view, this.player);

    // prompts (held while a revelation is hushed)
    const z = this.revelation.quiet ? null : this.interact.update(this.player.x, this.player.y);
    if (z) {
      const p = this.rig.worldToScreen(z.x, z.promptY ?? z.y - 70, canvas);
      services.overlay.prompt(z.label, p.x, p.y);
      if (z !== this.lastPromptZone) audio.tick2();
    } else services.overlay.prompt(null);
    this.lastPromptZone = z;
    services.touch.showAction(z ? z.label : null);
    if (inp.interact && z) z.onInteract();

    // the older traveller: faces the traveller, speaks as they come near
    this.updateNpcs(dt);

    // first-time movement hint (the opening chapter only)
    if (inp.active) {
      if (!this.movedOnce && this.moveHintShown) services.overlay.hint(null);
      this.movedOnce = true;
    }
    if (this.world === JOURNEY[0] && !this.movedOnce && !this.moveHintShown && this.inputState.enabled && this.sceneTime > 7) {
      this.moveHintShown = true;
      services.overlay.hint(tier().isTouch ? LINES.hintMoveTouch : LINES.hintMoveKeys);
    }

    // discoveries: triggers, hints, Show the way
    if (this.entered && !this.transitioning && !this.revelation.active) {
      for (const d of this.discoveries) d.update(dt);
      const want = this.discoveries.find((d) => d.wantsWay) ?? null;
      if (want !== this.wayOwner) {
        this.wayOwner = want;
        services.overlay.showWay(want ? () => void want.assist() : null);
      }
    }
    if (this.helpTimer > 0) {
      this.helpTimer -= dt;
      if (this.helpTimer <= 0 && services.overlay.hintText === LINES.helpNothing) services.overlay.hint(null);
    }

    this.sceneUpdate(dt);

    // preload the next world at 75 % of the width
    if (this.next && !this.preloaded && this.player.x > this.layout.width * 0.75) {
      this.preloaded = true;
      void loadWorld(this.textures, this.next, this.Q, tier().maxTextureSize);
    }
    if (this.next && this.exitOpen && !this.transitioning && this.player.x >= this.layout.exit.x) this.goTo(this.next);

    if (gameState.debug) {
      this.debugTimer -= dt;
      if (this.debugTimer <= 0) {
        this.debugTimer = 0.25;
        services.overlay.debug(this.debugText());
      }
    }
  }

  protected debugText(): string {
    const fps = this.game.loop.actualFps.toFixed(0);
    return [
      `${this.world}  fps ${fps}  Q ${this.Q}  tier ${tier().name}`,
      `still ${this.stillness.stillFor.toFixed(2)}s  t ${this.stillness.t.toFixed(2)}  thr ${this.stillness.threshold}`,
      `x ${this.player.x.toFixed(0)} y ${this.player.y.toFixed(0)}  v ${this.player.speed.toFixed(0)}`,
      `zoom ${this.rig.z.toFixed(3)}  motes ${this.particles.motes.length}  load ${this.loadMs.toFixed(0)} ms`,
    ].join('\n');
  }

  /** Stretch a screen-space overlay image over the visible view. */
  protected pin(img: Phaser.GameObjects.Image, view: { x: number; y: number; w: number; h: number }): void {
    img.setPosition(view.x - 2, view.y - 2);
    img.setDisplaySize(view.w + 4, view.h + 4);
  }

  // ---------------------------------------------------------------- the older traveller (v2.2 §C)
  /**
   * The older traveller at (x, y): stands (or sits, `pose: 'sit'`) aside on a soft neutral pool of
   * light, so he is seen well before he is reached. He keeps one facing (`faceLeft`, default toward
   * where the traveller arrives from) and never flips. Once the chapter has settled in he taps his
   * staff (again as the traveller approaches), leans a little toward them as they come near, and when
   * they are near (and he is on screen, after the chapter's title card) he nods slowly and speaks
   * `lines` in order (each fades in above him, ~3.5–4.5 s by its length, a short pause between); if
   * they walk away he falls silent and resumes later from the interrupted line. After he has said
   * them all (or once a revelation has begun here) he speaks only when asked: Talk says the next
   * line, or all of them again. Lines live in data/text/<world>.ts (`npc: [...]`). Reduced motion:
   * no lean, nod or dip.
   */
  addNpc(x: number, y: number, lines: string[], opts: NpcOpts = {}): Npc {
    const pose = opts.pose ?? 'stand';
    const base = ((TRAVELLER_HEIGHT * 1.02) / (96 * this.Q * SPRITE_OVERSAMPLE)) * (opts.scale ?? 1);
    const img = this.add
      .image(x, y, pose === 'sit' ? 'common:npc-sit' : 'common:npc')
      .setOrigin(0.5, 92 / 96)
      .setScale(base)
      .setDepth(50 + (y - 540) / 1000);
    // the contract draws characters facing right
    const faceLeft = opts.faceLeft ?? true;
    img.setFlipX(faceLeft);
    const k = opts.scale ?? 1;
    // a soft neutral pool of light on the ground around his feet (not the warm ivory light motif)
    const pool = this.add
      .image(x, y + 1, 'engine:softdisc')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xf3efe6)
      .setScale(((pose === 'sit' ? 190 : 160) * k) / 128 / this.Q, (44 * k) / 128 / this.Q)
      .setAlpha(0.3)
      .setDepth(48.9);
    this.add
      .image(x, y, 'engine:shadow')
      .setScale(((pose === 'sit' ? 0.78 : 0.55) * k) / this.Q, (0.55 * k) / this.Q)
      .setAlpha(0.6)
      .setDepth(49);
    const npc: Npc = {
      img,
      pool,
      x,
      y,
      lines,
      zone: null as unknown as Zone,
      name: opts.name ?? LINES.olderTraveller,
      pose,
      opts: {
        near: opts.near ?? 150,
        far: opts.far ?? 340,
        lineSeconds: opts.lineSeconds ?? 0,
        gapSeconds: opts.gapSeconds ?? 0.8,
        after: opts.after ?? 4,
      },
      next: 0,
      speaking: 0,
      lineLen: 0,
      pause: 0,
      inSequence: false,
      told: false,
      repeating: false,
      facing: faceLeft ? -1 : 1,
      noticed: false,
      pending: -1,
      base,
      leanK: 0,
      nodK: 0,
      dip: 0,
      tapAt: -99,
    };
    npc.zone = this.interact.add({
      id: `npc-${x}`,
      x,
      y,
      r: 80,
      label: LINES.verbs.talk,
      promptY: y - (pose === 'sit' ? 50 : 62) * k,
      enabled: true,
      onInteract: () => this.talk(npc),
    });
    this.npcs.push(npc);
    return npc;
  }

  /** Talk: the next line now, or (when he is silent or has finished) his lines again from the first. */
  talk(npc: Npc): void {
    if (this.revelation.quiet) return;
    const resume = npc.speaking <= 0 && npc.inSequence && npc.next < npc.lines.length;
    if (!resume && (npc.speaking <= 0 || npc.next >= npc.lines.length)) npc.next = 0;
    npc.repeating = true;
    npc.pending = -1;
    npc.noticed = true;
    this.npcNod(npc, 0.6);
    this.npcSay(npc);
  }

  /** How long a line stays on screen (s): longer lines a little longer (fades included). */
  private npcLineSeconds(npc: Npc, line: string): number {
    if (npc.opts.lineSeconds > 0) return npc.opts.lineSeconds;
    return Phaser.Math.Clamp(2.4 + line.length * 0.035, 3.4, 4.6);
  }

  private npcSay(npc: Npc): void {
    const line = npc.lines[npc.next % npc.lines.length];
    npc.next++;
    const s = this.npcLineSeconds(npc, line);
    npc.speaking = s;
    npc.lineLen = s;
    npc.pending = -1;
    npc.inSequence = true;
    const p = this.rig.worldToScreen(npc.x, npc.y - NPC_LINE_DY[npc.pose] * (npc.base / this.npcBase()), this.game.canvas);
    services.overlay.placeLine(p.x, p.y);
    services.overlay.npcLine(line, Math.max(1500, s * 1000 - NPC_LINE_OUT));
    this.events.emit('npc:talk', npc, line);
  }

  /** the unscaled NPC sprite scale (lines sit higher above a larger figure) */
  private npcBase(): number {
    return (TRAVELLER_HEIGHT * 1.02) / (96 * this.Q * SPRITE_OVERSAMPLE);
  }

  /** A slow nod (a small bow from the feet, the way he faces; k = depth 0..1; reduced motion: none). */
  private npcNod(n: Npc, k: number): void {
    if (settings.data.reducedMotion) return;
    this.tweens.add({ targets: n, nodK: k, duration: 420, ease: 'Sine.easeInOut', yoyo: true, hold: 120 });
  }

  /** He taps his staff on the ground: a small dip, a soft ring at the staff's foot, a quiet knock. */
  private npcTap(n: Npc): void {
    n.tapAt = this.sceneTime;
    const reduced = settings.data.reducedMotion;
    if (!reduced) this.tweens.add({ targets: n, dip: 1.6, duration: 130, ease: 'Sine.easeOut', yoyo: true });
    // the staff stands at the front of the figure (+22 sprite units from the centre)
    const sx = n.x + (n.img.flipX ? -1 : 1) * 22 * (n.base / this.npcBase()) * ((TRAVELLER_HEIGHT * 1.02) / 96);
    if (n.pose === 'stand') {
      const g = this.add.image(sx, n.y + 1, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(0xf6f1e6).setDepth(48.95);
      const kk = { t: 0 };
      const apply = () => g.setScale((((reduced ? 0.8 : 0.25 + 0.75 * kk.t) * 64) / 256 / this.Q), (((reduced ? 0.8 : 0.25 + 0.75 * kk.t) * 20) / 256 / this.Q)).setAlpha(0.55 * (1 - kk.t));
      apply();
      this.tweens.add({ targets: kk, t: 1, duration: 900, ease: 'Sine.easeOut', onUpdate: apply, onComplete: () => g.destroy() });
      audio.footstep('stone', 0.32);
    }
  }

  private updateNpcs(dt: number): void {
    let any = false;
    const pl = this.player;
    const canvas = this.game.canvas;
    const reduced = settings.data.reducedMotion;
    const sinceEntry = this.sceneTime - this.enteredAt;
    for (const n of this.npcs) {
      const sit = n.pose === 'sit';
      // breathing, the lean and the nod (a slow bow from the feet, the way he faces), the staff tap's dip
      const breathe = 1 + Math.sin(this.sceneTime * (sit ? 0.9 : 1.4) + n.x) * (sit ? 0.008 : 0.01);
      n.img.setScale(n.base, n.base * breathe);
      n.img.setRotation(n.facing * (n.nodK * (sit ? 0.05 : 0.075) + n.leanK * 0.03));
      n.img.setY(n.y + n.dip);
      const dx = pl.x - n.x;
      const d = Math.abs(dx) + Math.abs(pl.y - n.y) * 0.5;
      const o = n.opts;
      const seen = this.inView(n.x, n.y - 30, 0.04);
      // the pool of light breathes slowly and brightens a little while he speaks
      const poolA = (0.26 + (reduced ? 0 : 0.04 * Math.sin(this.sceneTime * 0.9 + n.x))) * (n.speaking > 0 ? 1.25 : 1);
      n.pool.setAlpha(n.pool.alpha + (poolA - n.pool.alpha) * Math.min(1, dt * 2));
      const free = this.entered && !this.transitioning && !this.revelation.quiet;
      // a quiet staff tap: once the chapter has settled in, and again as the traveller approaches
      if (free && seen && !sit && !n.noticed && !n.told && !this.revelation.happened) {
        if ((n.tapAt < 0 && sinceEntry > 2.6) || (d < NPC_TAP_AT && this.sceneTime - n.tapAt > 4)) this.npcTap(n);
      }
      // he notices the traveller and leans a little toward them while they are near (he never turns)
      if (free && !n.noticed && d < NPC_NOTICE_AT) n.noticed = true;
      const lean = !reduced && n.noticed && d < NPC_NOTICE_AT && Math.sign(dx) === n.facing ? 1 : 0;
      n.leanK += (lean - n.leanK) * Math.min(1, dt * 1.2);

      const allowed = this.entered && !this.transitioning && !this.revelation.active && sinceEntry > o.after - (n.inSequence ? 0 : NPC_NOD_LEAD);
      // the line that follows his nod
      if (n.pending >= 0) {
        if (!allowed || d > o.far) n.pending = -1;
        else {
          n.pending -= dt;
          if (n.pending < 0) this.npcSay(n);
          any = true;
          continue;
        }
      }
      if (n.speaking > 0) {
        n.speaking -= dt;
        if (!allowed || d > o.far) {
          // the traveller walked away (or the world hushed): fall silent, resume that line later
          if (n.speaking > n.lineLen * 0.45) n.next = Math.max(0, n.next - 1);
          n.speaking = 0;
          n.pause = 0.6;
          if (d > o.far) n.inSequence = false;
          services.overlay.hideLine();
          continue;
        }
        any = true;
        const p = this.rig.worldToScreen(n.x, n.y - NPC_LINE_DY[n.pose] * (n.base / this.npcBase()), canvas);
        services.overlay.placeLine(p.x, p.y);
        if (n.speaking <= 0) {
          n.speaking = 0;
          n.pause = o.gapSeconds;
          if (n.next >= n.lines.length) {
            n.told = true;
            n.repeating = false;
            n.inSequence = false;
          }
        }
        continue;
      }
      n.pause -= dt;
      if (!allowed || n.pause > 0 || n.next >= n.lines.length) continue;
      // on his own only until he has said everything (or a revelation has happened here); Talk repeats
      const wants = n.repeating || (!n.told && !this.revelation.happened);
      if (!wants) continue;
      if (n.inSequence && d < o.far) {
        // the next line of the sequence, with a small nod
        this.npcNod(n, 0.4);
        this.npcSay(n);
      } else if (!n.inSequence && d < o.near && seen) {
        // he begins: a slow nod to the traveller, then his first line fades in
        n.noticed = true;
        this.npcNod(n, 1);
        n.pending = reduced ? 0.3 : NPC_NOD_LEAD;
        any = true;
      }
    }
    this.npcQuietFor = any ? 0 : this.npcQuietFor + dt;
  }

  // ---------------------------------------------------------------- v2 shared systems
  /** Called by the Discovery constructor. */
  addDiscovery(d: Discovery): void {
    this.discoveries.push(d);
  }

  /** Centre of the walkable band at x. */
  bandMid(x: number): number {
    const [a, b] = this.bandAt(x);
    return (a + b) / 2;
  }

  /** The recurring warm ivory light (see core/WarmLight.ts). */
  warmLight(x: number, y: number, opts: WarmLightOpts = {}): WarmLight {
    return new WarmLight(this, x, y, this.Q, opts);
  }

  /** Is the world point on screen right now (inside the view by `margin` of its width / height)? */
  inView(x: number, y: number, margin = 0.03): boolean {
    if (!this.rig) return false;
    const v = this.rig.view();
    return x > v.x + v.w * margin && x < v.x + v.w * (1 - margin) && y > v.y + v.h * margin && y < v.y + v.h * (1 - margin);
  }

  /** Nearest point the traveller can actually stand on (gates and band included). */
  nearestReachable(x: number, y: number): { x: number; y: number } {
    const c = this.constrain(x, y, this.player.x, this.player.y);
    return { x: c.x, y: this.clampBandY(c.y, c.x) };
  }

  private projectTap(p: { x: number; y: number }): { x: number; y: number } {
    const q = this.nearestReachable(p.x, p.y);
    // only taps on the ground band count as "reachable"; far scenery gets the marker
    if (Math.hypot(q.x - p.x, (q.y - p.y) * 0.5) > 24) this.tapMarker(q.x, q.y);
    return q;
  }

  /** Subtle ground marker at the nearest reachable point. */
  tapMarker(x: number, y: number): void {
    const g = this.add.graphics().setDepth(45.5).setPosition(x, y);
    g.lineStyle(1.4, 0xfff1cf, 0.85);
    g.strokeEllipse(0, 0, 30, 10);
    g.fillStyle(0xfff1cf, 0.28);
    g.fillEllipse(0, 0, 8, 3);
    const reduced = settings.data.reducedMotion;
    g.setScale(reduced ? 1 : 0.6);
    this.tweens.add({ targets: g, scale: 1, duration: reduced ? 1 : 500, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: g, alpha: 0, delay: 700, duration: 900, onComplete: () => g.destroy() });
  }

  /**
   * Walk the traveller to (x, y) under control (accessible route, Show the way,
   * stepping stones). Resolves true on arrival, false if the player steers away or
   * the way is blocked. The target is projected to the nearest reachable point.
   */
  autoWalkTo(x: number, y?: number): Promise<boolean> {
    this.walk?.resolve(false);
    this.walk = null;
    if (!this.ready) return Promise.resolve(false);
    const t = this.nearestReachable(x, y ?? this.player.y);
    return new Promise((resolve) => {
      this.walk = { x: t.x, y: t.y, resolve, stuck: 0 };
    });
  }

  get autoWalking(): boolean {
    return !!this.walk;
  }

  /** Stop an auto-walk (a revelation holds the traveller). */
  cancelAutoWalk(): void {
    const w = this.walk;
    this.walk = null;
    w?.resolve(false);
  }

  /** After a revelation released the HUD: offer Show the way again if a discovery wants it. */
  reofferWay(): void {
    this.wayOwner = null;
  }

  private updateAutoWalk(dt: number): void {
    const w = this.walk;
    const inp = this.inputState;
    if (!w) return;
    const end = (ok: boolean) => {
      this.walk = null;
      w.resolve(ok);
    };
    if (inp.steer || this.transitioning) return end(false);
    if (!inp.enabled) return;
    const dx = w.x - this.player.x;
    const dy = w.y - this.player.y;
    const d = Math.hypot(dx, dy * 2);
    if (d < 7) return end(true);
    const slow = Math.min(1, d / 40);
    const n = Math.max(1, Math.abs(dx) + Math.abs(dy));
    inp.move.x = Phaser.Math.Clamp((dx / n) * slow * 1.4, -1, 1);
    inp.move.y = Phaser.Math.Clamp((dy / n) * slow * 1.4, -1, 1);
    inp.active = true;
    inp.tapTarget = null;
    if (this.player.speed < 5 && this.sceneTime > 0.5) {
      w.stuck += dt;
      if (w.stuck > 0.9) end(false);
    } else w.stuck = 0;
  }

  /** Accessible action route for this chapter (visually hidden until focused). */
  registerA11y(actions: A11yAction[]): void {
    this.a11y = actions;
    if (this.entered) services.overlay.setA11yActions(actions);
  }

  /** Default route: each discovery's "Move to …" + verb, NPCs, then "Continue to <next>". */
  defaultA11y(): A11yAction[] {
    const out: A11yAction[] = [];
    for (const d of this.discoveries) out.push(...d.a11yActions());
    for (const n of this.npcs) {
      out.push({
        label: LINES.talkTo(n.name),
        run: async () => {
          if (Math.abs(this.player.x - n.x) > 70) await this.autoWalkTo(n.x + (this.player.x < n.x ? -50 : 50), n.y);
          this.talk(n);
        },
      });
    }
    const cont = this.continueAction();
    if (cont) out.push(cont);
    return out;
  }

  /** "Continue to <next chapter>": walks to the exit once it is open. */
  continueAction(): A11yAction | null {
    const next = this.next;
    if (!next) return null;
    return {
      label: LINES.continueTo(CHAPTERS[next].to),
      when: () => this.exitOpen && !this.transitioning,
      run: () => this.autoWalkTo(this.layout.exit.x + 40),
    };
  }

  /** Help (pause menu): assist the nearest unresolved discovery, or a gentle line. */
  help(): void {
    if (!this.ready || this.transitioning) return;
    const open = this.discoveries.filter((d) => d.state === 'idle');
    open.sort((a, b) => a.distance(this.player.x) - b.distance(this.player.x));
    if (open[0]) {
      void open[0].assist();
      return;
    }
    if (this.exitOpen && this.next) {
      void this.autoWalkTo(this.layout.exit.x + 40);
      return;
    }
    services.overlay.hint(LINES.helpNothing);
    this.helpTimer = 7;
  }

  /** Pause menu / background: stop movement, update, tweens, timers and audio. */
  pauseGame(): void {
    if (this.pausedGame) return;
    this.pausedGame = true;
    services.touch.reset();
    services.overlay.prompt(null);
    audio.pause();
    if (this.sys.isActive()) this.scene.pause();
  }

  resumeGame(): void {
    if (!this.pausedGame) return;
    this.pausedGame = false;
    this.input.keyboard?.resetKeys();
    if (this.sys.isPaused()) this.scene.resume();
    audio.resume();
  }

  /** Restart chapter (confirmed in the pause menu): forget its discoveries and start it again. */
  restartChapter(): void {
    save.clearChapter(this.world);
    if (this.world === 'clearing') gameState.warm = false;
    this.goTo(this.world);
  }

  /** Expanding soft light ring (chime tone travelling, lake motif…). */
  lightRing(x: number, y: number, maxScale: number, duration: number, depth = 60, tint = 0xfff4dc): Phaser.GameObjects.Image {
    const img = this.add
      .image(x, y, 'engine:ring')
      .setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(tint)
      .setScale(0.05 / this.Q)
      .setAlpha(0.6);
    this.tweens.add({
      targets: img,
      scale: maxScale / this.Q,
      alpha: 0,
      duration,
      ease: 'Sine.easeOut',
      onComplete: () => img.destroy(),
    });
    return img;
  }

  /** Slow fade to soft light, then the next world. */
  goTo(next: WorldKey, data: WorldSceneData = {}): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.prompt(null);
    services.overlay.hint(null);
    services.overlay.showWay(null);
    // this chapter's clue line must not carry over into the next one
    services.overlay.clueClear();
    audio.setSoundscape('silence');
    void services.overlay.veilIn(2000).then(() => {
      this.scene.start(SCENE_FOR_WORLD[next], data);
    });
  }

  private cleanup(): void {
    this.walk?.resolve(false);
    this.walk = null;
    this.revelation?.abort();
    services.overlay.hideLine();
    services.overlay.showWay(null);
    services.overlay.clueClear();
    services.overlay.setA11yActions([]);
    this.particles?.destroy();
    this.cosmicSky?.destroy();
    this.cosmicSky = null;
    this.stillness?.removeAllListeners();
    this.player?.removeAllListeners();
    this.unsubSettings?.();
    this.unsubSettings = null;
    if (current === this) current = null;
    // free this world's layer textures once the display list is gone
    // (the next world was loaded separately; restarting the same world reloads)
    const textures = this.textures;
    const world = this.world;
    window.setTimeout(() => {
      if (current?.world !== world) releaseWorld(textures, world);
    }, 0);
  }
}
