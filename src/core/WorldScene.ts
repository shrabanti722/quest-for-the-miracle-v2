/**
 * Base world scene: loads layout + layers (or placeholders), builds parallax,
 * the traveller, camera rig, stillness, particles, light overlays, prompts,
 * footsteps, exits and transitions. Subclasses add the world's puzzle.
 */
import Phaser from 'phaser';
import { audio, type Material, type Soundscape } from '../audio/AudioDirector';
import { LINES } from '../data/lines';
import type { WorldLayout } from '../data/worlds';
import { loadWorld, releaseWorld } from './Assets';
import { BASE_ZOOM, CameraRig, VISTA_ZOOM } from './CameraRig';
import { gameState, SCENE_FOR_WORLD, tier, type WorldKey } from './GameState';
import { InputState } from './Input';
import { Interactables, type Zone } from './Interactables';
import { Parallax } from './Parallax';
import { Particles } from './Particles';
import { Player, SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT } from './Player';
import { services } from './services';
import { settings } from './Settings';
import { Stillness } from './Stillness';

export interface WorldSceneData {
  warm?: boolean;
}

export interface Npc {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  lines: string[];
  idx: number;
  zone: Zone;
  talking: number;
}

let current: WorldScene | null = null;
export const currentScene = (): WorldScene | null => current;

export abstract class WorldScene extends Phaser.Scene {
  abstract readonly world: WorldKey;
  abstract readonly soundscape: Soundscape;
  /** next world, if any */
  readonly next: WorldKey | null = null;
  /** seconds of stillness for this world's still:reached */
  readonly stillThreshold: number = 3;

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
  ready = false;
  transitioning = false;
  exitOpen = true;
  sceneTime = 0;
  data_: WorldSceneData = {};
  protected wash!: Phaser.GameObjects.Image;
  protected vignette!: Phaser.GameObjects.Image;
  protected vistaAllowed = true;
  private preloaded = false;
  private stuckTime = 0;
  private movedOnce = false;
  private moveHintShown = false;
  private debugTimer = 0;
  private lastPromptZone: Zone | null = null;
  private unsubSettings: (() => void) | null = null;

  init(data: WorldSceneData): void {
    this.data_ = data ?? {};
    this.ready = false;
    this.transitioning = false;
    this.npcs = [];
    this.interact = new Interactables();
    this.sceneTime = 0;
    this.preloaded = false;
    this.movedOnce = false;
    this.moveHintShown = false;
  }

  create(): void {
    current = this;
    this.cameras.main.setBackgroundColor('#efe7fa');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    void this.build();
  }

  private async build(): Promise<void> {
    const t = tier();
    this.Q = t.Q;
    const assets = await loadWorld(this.textures, this.world, t.Q, t.maxTextureSize);
    if (!this.sys.isActive()) return;
    this.layout = assets.layout;
    this.parallax = new Parallax(this, assets.layers, t.Q);

    const reduced = settings.data.reducedMotion;
    this.particles = new Particles(this, t.Q, t.particleDensity, reduced);
    this.player = new Player(this, this.layout.spawn.x, this.clampBandY(this.layout.spawn.y, this.layout.spawn.x), t.Q);
    this.player.constrain = (x, y, px, py) => this.constrain(x, y, px, py);
    this.player.on('step', (k: number) => audio.footstep(this.material(this.player.x, this.player.y), 0.55 + 0.45 * k));
    this.rig = new CameraRig(this.cameras.main, t.Q, this.layout.width, this.player.x);
    this.rig.reducedMotion = reduced;
    this.stillness = new Stillness(this.stillThreshold);
    this.inputState = new InputState(this);

    // light: a soft ambient wash from above and a tinted vignette
    const amb = Phaser.Display.Color.HexStringToColor(this.layout.tint.ambient).color;
    const sh = Phaser.Display.Color.HexStringToColor(this.layout.tint.shadow).color;
    this.wash = this.add.image(0, 0, 'engine:wash').setOrigin(0, 0).setDepth(110).setTint(amb).setAlpha(0.35);
    this.vignette = this.add.image(0, 0, 'engine:vignette').setOrigin(0, 0).setDepth(111).setTint(sh).setAlpha(0.28);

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
    this.onEnter();
  }

  /** Called by main when the player presses Begin on the start screen. */
  begin(): void {
    audio.setSoundscape(this.soundscape);
    if (!this.ready) return;
    this.sceneTime = 0;
    this.inputState.enabled = true;
    services.touch.enabled = true;
    this.onEnter();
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

    this.rig.update(dt, this.player.x, this.player.y, this.player.vx, this.player.facing);
    this.parallax.update(this.rig.D);
    const view = this.rig.view();
    this.pin(this.wash, view);
    this.pin(this.vignette, view);
    this.particles.update(dt, view, this.player);

    // prompts
    const z = this.interact.update(this.player.x, this.player.y);
    if (z) {
      const p = this.rig.worldToScreen(z.x, z.promptY ?? z.y - 70, canvas);
      services.overlay.prompt(z.label, p.x, p.y);
      if (z !== this.lastPromptZone) audio.tick2();
    } else services.overlay.prompt(null);
    this.lastPromptZone = z;
    services.touch.showAction(z ? z.label : null);
    if (inp.interact && z) z.onInteract();

    // NPC lines follow the speaker
    for (const n of this.npcs) {
      n.img.setScale(n.img.scaleX, Math.abs(n.img.scaleX) * (1 + Math.sin(this.sceneTime * 1.4 + n.x) * 0.01));
      if (n.talking > 0) {
        n.talking -= dt;
        const p = this.rig.worldToScreen(n.x, n.y - 58, canvas);
        services.overlay.placeLine(p.x, p.y);
      }
    }

    // first-time movement hint
    if (inp.active) {
      if (!this.movedOnce && this.moveHintShown) services.overlay.hint(null);
      this.movedOnce = true;
    }
    if (this.world === 'forest' && !this.movedOnce && !this.moveHintShown && this.inputState.enabled && this.sceneTime > 7) {
      this.moveHintShown = true;
      services.overlay.hint(tier().isTouch ? LINES.hintMoveTouch : LINES.hintMoveKeys);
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
      `zoom ${this.rig.z.toFixed(3)}  motes ${this.particles.motes.length}`,
    ].join('\n');
  }

  /** Stretch a screen-space overlay image over the visible view. */
  protected pin(img: Phaser.GameObjects.Image, view: { x: number; y: number; w: number; h: number }): void {
    img.setPosition(view.x - 2, view.y - 2);
    img.setDisplaySize(view.w + 4, view.h + 4);
  }

  // ---------------------------------------------------------------- helpers
  addNpc(x: number, y: number, lines: string[], faceLeft = true): Npc {
    const scale = (TRAVELLER_HEIGHT * 1.02) / (96 * this.Q * SPRITE_OVERSAMPLE);
    const img = this.add
      .image(x, y, 'common:npc')
      .setOrigin(0.5, 92 / 96)
      .setScale(scale)
      .setDepth(50 + (y - 540) / 1000);
    // the contract draws characters facing right; the old traveller faces the path
    img.setFlipX(faceLeft);
    this.add.image(x, y, 'engine:shadow').setScale(0.55 / this.Q).setAlpha(0.6).setDepth(49);
    const npc: Npc = { img, x, y, lines, idx: 0, zone: null as unknown as Zone, talking: 0 };
    npc.zone = this.interact.add({
      id: `npc-${x}`,
      x,
      y,
      r: 80,
      label: LINES.promptTalk,
      promptY: y - 62,
      enabled: true,
      onInteract: () => {
        const line = npc.lines[npc.idx % npc.lines.length];
        npc.idx++;
        npc.talking = 5;
        const p = this.rig.worldToScreen(x, y - 58, this.game.canvas);
        services.overlay.placeLine(p.x, p.y);
        services.overlay.npcLine(line, 4800);
      },
    });
    this.npcs.push(npc);
    return npc;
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
    audio.setSoundscape('silence');
    void services.overlay.veilIn(2000).then(() => {
      this.scene.start(SCENE_FOR_WORLD[next], data);
    });
  }

  private cleanup(): void {
    this.particles?.destroy();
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
