/**
 * The Silent Sky (v2.1, GDD §6, board 03 top; docs/CHANGES-v2.1.md) — space after the
 * valley's discovery.
 *
 * A high grassy plateau with white flowers, boulders and tall rounded rock pillars under the
 * richest sky of the journey (the deepest blue, almost no band, a broad Milky Way, many
 * stars). Cosmic day, not night: the land is lit by the starlight-blue sky and a faint warm
 * horizon in the east. Nothing built (rule 4): the overlooks are natural flat rocks. No new
 * puzzle: the ground is readable and safe and the trail simply goes on east (the exit is
 * always open). 2000 px: spawn 150 → small overlook 520 → overlook 960 → small overlook
 * 1420 → exit 1900 (each ≤ ~3 s of walking).
 *
 * Discovery `sky-constellation` at the central overlook (a broad flat rock):
 * pausing 3 s there, or **Look up**, draws a constellation star by star with fine
 * lines — a branching forest form, the lake's curve, a peak, the valley's loop —
 * ending in the warm ivory star (the missing star, finally in the sky). Then the
 * one line "You have looked everywhere." and the final tree appears on the horizon
 * beneath the warm star. Moving never undoes it.
 *
 * Walking past without stopping: a smaller version of the same sky event plays near
 * the exit, so the narrative connection is not lost. While either event plays, the
 * way on waits at the edge of the plateau (a few seconds at most), so it is never cut.
 * Small overlooks (a low flat rock): pausing there brings a shooting star (the shared
 * random ones from core/CosmicSky wait a while after it).
 * Restore: the constellation, the warm star and the tree are simply there.
 * Reduced motion: the constellation fades in shape by shape; no shooting stars.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { dawnSwell, shootingHush, skyDrone, skyPad, starGlint } from '../audio/synths/sky';
import { BASE_ZOOM, VISTA_ZOOM } from '../core/CameraRig';
import { Discovery, type StartHow } from '../core/Discovery';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene, type WorldSceneData } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { SKY_TEXT } from '../data/text/sky';
import { assetBase, SKY_POINTS, type SkyPoints } from '../data/worlds';
import { loadSprite } from '../core/SvgLayerLoader';
import { Constellation, ensureStarTextures, JOURNEY_STARS, transform, WARM_INDEX } from './sky/constellation';

/** The traveller passed the overlook without stopping: the small sky event starts this far before the exit. */
const PASSING_BEFORE_EXIT = 340;
/** ...but never closer than this to the overlook (its zone + a margin). */
const PASSING_AFTER_OVERLOOK = 420;
/** The horizon tree is drawn small: it is far away (sprite is 160 × 110 design px). */
const TREE_SCALE = 0.5;
/** Twinkling extra stars (sky-layer coords) so the sky is alive between events. */
const TWINKLE_N = 22;
/** The journey constellation reads clearly against the rich Milky Way: fine cyan-white lines, bright stars. */
const LINE_COLOR = 0xd2f2ff;
const STAR_TINT = 0xeefcff;

interface Twinkle {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  base: number;
  t: number;
  speed: number;
}

interface Streak {
  img: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SkyScene extends WorldScene {
  readonly world = 'sky' as const;
  readonly soundscape = 'sky' as const;

  private P!: SkyPoints;
  private found!: Discovery;
  private full!: Constellation;
  private small: Constellation | null = null;
  private passing = false;
  private warmStar!: WarmLight;
  private tree: Phaser.GameObjects.Image | null = null;
  private treeGlow!: Phaser.GameObjects.Image;
  private treeLevel = { v: 0 };
  private twinkles: Twinkle[] = [];
  private streaks: Streak[] = [];
  private smallUsed = new Set<number>();
  private drone: Bed | null = null;
  private padOn = false;
  private lureT = 0;
  private passX = 0;

  constructor() {
    super('Sky');
  }

  override init(data: WorldSceneData): void {
    super.init(data);
    this.small = null;
    this.passing = false;
    this.tree = null;
    this.treeLevel = { v: 0 };
    this.twinkles = [];
    this.streaks = [];
    this.smallUsed = new Set();
    this.drone = null;
    this.padOn = false;
    this.lureT = 0;
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
  }

  // ---------------------------------------------------------------- setup
  protected setup(): void {
    const raw = (this.layout.points ?? {}) as Partial<SkyPoints>;
    this.P = { ...SKY_POINTS, ...raw };
    const P = this.P;
    ensureStarTextures(this, this.Q);

    // cosmic day: the default airglow and light violet vignette (core/WorldScene)
    this.particles.wind = 6;
    this.passX = Math.max(P.overlook.x + PASSING_AFTER_OVERLOOK, this.layout.exit.x - PASSING_BEFORE_EXIT);
    // the last of the valley's fog (luminous), thinning around the arrival point
    for (const m of this.particles.mist(this.layout.spawn.x + 160, 572, 4, 460, 1.2, 0.2, 56)) {
      m.img.setTint(0xf4e8f4);
      m.converges = false;
      m.life = 14;
    }

    this.buildTwinkles();

    // the journey constellation (sky-layer coords; the warm star is a WarmLight)
    this.full = new Constellation(this, this.Q, {
      points: JOURNEY_STARS,
      depth: 3,
      skip: [WARM_INDEX],
      starScale: 1.12,
      lineWidth: 1.15,
      lineColor: LINE_COLOR,
      lineAlpha: 0.62,
      starTint: STAR_TINT,
    });
    this.warmStar = this.warmLight(P.warmStar.x, P.warmStar.y, { size: 64, depth: 3.5, intensity: 0, pulse: 0.18 });

    // the final tree on the horizon (its own sprite; hidden until the sky event completes)
    this.treeGlow = this.add
      .image(0, 0, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffc996)
      .setDepth(1.4)
      .setAlpha(0);
    void loadSprite(this.textures, 'qm:horizon-tree', `${assetBase()}sky/horizon-tree.svg`, 160, 110, this.Q * 1.5, (ctx) => {
      ctx.fillStyle = '#232a56';
      ctx.beginPath();
      ctx.ellipse(80, 54, 60, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(76, 60, 8, 48);
    }).then(() => {
      if (!this.sys.isActive() && !this.sys.isPaused()) return;
      this.tree = this.add
        .image(0, 0, 'qm:horizon-tree')
        .setOrigin(0.5, 108 / 110)
        .setScale(TREE_SCALE / (this.Q * 1.5))
        .setDepth(1.5)
        .setAlpha(0);
    });

    this.found = new Discovery(this, {
      id: 'sky-constellation',
      zone: { x: P.overlook.x, y: P.overlook.y + 20, r: 120 },
      verb: LINES.verbs.lookUp,
      verbAt: { x: P.overlook.x, y: P.overlook.y + 24, r: 110 },
      name: SKY_TEXT.overlookName,
      hint: SKY_TEXT.hint,
      nearPad: 300,
      onProgress: (t) => this.full.lure(0, 0.35 + 0.65 * t),
      onStart: (how) => this.skyEvent(how),
      restore: () => this.showSettled(),
    });

    this.exitOpen = true;
  }

  protected override onEnter(): void {
    services.overlay.setHudVisible(true);
  }

  protected material(): Material {
    return 'grass';
  }

  // ---------------------------------------------------------------- the sky
  private buildTwinkles(): void {
    const rnd = mulberry32(0x5eed5);
    const avoid = (x: number, y: number) => JOURNEY_STARS.some((p) => Math.hypot(p.x - x, p.y - y) < 40);
    for (let i = 0; i < TWINKLE_N; i++) {
      let x = 0;
      let y = 0;
      for (let k = 0; k < 20; k++) {
        x = 30 + rnd() * 1220;
        y = 20 + rnd() * 230; // above the (thin) horizon band: no stars low in the haze
        if (!avoid(x, y)) break;
      }
      const img = this.add
        .image(x, y, 'qm:dot')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(rnd() < 0.2 ? 0xfff0dc : 0xe6ecff)
        .setScale((0.45 + rnd() * 0.45) / this.Q)
        .setDepth(2)
        .setAlpha(0);
      this.twinkles.push({ img, x, y, base: 0.25 + rnd() * 0.45, t: rnd() * 20, speed: 0.4 + rnd() * 1.2 });
    }
  }

  /** The full sky event (or the small one when the traveller walked past). */
  private async skyEvent(how: StartHow): Promise<void> {
    const small = this.passing;
    const reduced = this.reduced;
    // the trail stays open, but the way on waits a moment at the edge so the sky event is not cut
    this.exitOpen = false;
    if (!small && !reduced) this.rig.targetZ = VISTA_ZOOM;
    services.overlay.caption(SKY_TEXT.capStars, 4000);
    this.drone = audio.addBed('music', skyDrone);
    this.drone?.setLevel?.(small ? 0.012 : 0.02);
    let n = 0;
    const onStar = (i: number) => {
      if (i === WARM_INDEX) return;
      const p = (small ? this.small! : this.full).points[i];
      audio.play('sfx', starGlint((p.x - 640) / 640, small ? 0.004 : 0.006, n++));
    };
    if (small) {
      // the same shapes, half size, quicker, ending in the same warm star
      const W = this.P.warmStar;
      this.small = new Constellation(this, this.Q, {
        points: transform(JOURNEY_STARS, JOURNEY_STARS[WARM_INDEX], W, 0.5),
        depth: 3,
        starScale: 0.78,
        lineWidth: 1.05,
        lineColor: LINE_COLOR,
        lineAlpha: 0.55,
        starTint: STAR_TINT,
        skip: [WARM_INDEX],
      });
      this.full.lure(0, 0);
      await this.small.play({ segDur: 0.13, reduced, onStar });
    } else {
      if (how !== 'still') this.full.lure(0, 1);
      // a visible response within a second: the first star brightens, the drone breathes in
      await this.wait(reduced ? 200 : 500);
      services.overlay.caption(SKY_TEXT.capConstellation, 5000);
      await this.full.play({ segDur: 0.36, reduced, onStar });
    }
    if (!this.sys.isActive()) return;
    // the warm star, where the lines end
    this.motif(small ? 'faint' : 'soft', undefined, {
      trigger: small ? 'the warm star (walk-past constellation)' : 'the warm star at the end of the constellation',
      wait: 3,
    });
    services.overlay.caption(SKY_TEXT.capWarmStar, 4000);
    this.tweens.add({ targets: this.warmStar, intensity: 1, duration: reduced ? 600 : 1800, ease: 'Sine.easeOut' });
    if (!reduced && !small) this.lightRing(this.D + this.P.warmStar.x, this.P.warmStar.y, 1.6, 2600, 3.6, 0xfff1cf);
    await this.wait(small ? 700 : 1400);
    void services.overlay.clue(SKY_TEXT.clue, small ? 4200 : 5600);
    await this.wait(small ? 500 : 1600);
    // the final tree appears on the horizon beneath it
    audio.play('music', dawnSwell);
    services.overlay.caption(SKY_TEXT.capTree, 4500);
    await new Promise<void>((r) =>
      this.tweens.add({ targets: this.treeLevel, v: 1, duration: reduced ? 900 : small ? 1800 : 3200, ease: 'Sine.easeInOut', onComplete: () => r() }),
    );
    this.drone?.setLevel?.(0);
    this.rig.targetZ = BASE_ZOOM;
    // the lines settle; the stars stay
    this.tweens.add({ targets: small ? this.small : this.full, level: 0.6, duration: 3000 });
    this.exitOpen = true;
  }

  /** Restore: the sky already holds the constellation, the warm star and the tree. */
  private showSettled(): void {
    this.full.showAll(0.6);
    this.warmStar.intensity = 1;
    this.treeLevel.v = 1;
  }

  private wait(ms: number): Promise<void> {
    return new Promise((r) => this.time.delayedCall(ms, () => r()));
  }

  private get D(): number {
    return this.rig.D;
  }

  // ---------------------------------------------------------------- small overlooks
  private shootingStar(): void {
    // the shared random shooting stars (core/CosmicSky) wait a while after this one
    this.cosmicSky?.defer(20);
    const D = this.D;
    const px = Phaser.Math.Clamp(this.player.x - D, 120, 1160);
    if (this.reduced) {
      // no streak: one twinkling star simply brightens for a moment
      const t = this.twinkles.slice().sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
      if (t) this.tweens.add({ targets: t, base: 1, duration: 600, yoyo: true, hold: 1200 });
      return;
    }
    const side = px < 640 ? 1 : -1;
    const x0 = px + side * (220 + Math.random() * 200);
    const y0 = 40 + Math.random() * 80;
    const ang = Math.atan2(420 - y0, px - x0);
    const len = 240 + Math.random() * 100;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len * 0.7;
    const img = this.add
      .image(D + x0, y0, 'qm:streak')
      .setOrigin(0.98, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xf2f4ff)
      .setScale(0.2 / this.Q, 1 / this.Q)
      .setRotation(Math.atan2(y1 - y0, x1 - x0))
      .setAlpha(0)
      .setDepth(2.5);
    this.streaks.push({ img, x0, y0, x1, y1, t: 0, dur: 1.2 });
    audio.play('sfx', shootingHush((x0 - 640) / 640, (x1 - 640) / 640));
    services.overlay.caption(SKY_TEXT.capShooting, 3000);
  }

  private updateStreaks(dt: number, D: number): void {
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt / s.dur;
      const k = Math.min(1, s.t);
      const e = 1 - (1 - k) * (1 - k);
      s.img.setPosition(D + s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e);
      s.img.setScale(((0.2 + 0.8 * Math.sin(Math.PI * Math.min(1, k * 1.3))) * 1) / this.Q, 1 / this.Q);
      s.img.setAlpha(Math.sin(Math.PI * k) * 0.9);
      if (s.t >= 1) {
        s.img.destroy();
        this.streaks.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- loop
  protected sceneUpdate(dt: number): void {
    const D = this.D;
    const P = this.P;
    const reduced = this.reduced;

    if (!this.padOn && audio.ready && this.entered) this.padOn = !!audio.addBed('music', skyPad);

    // sky objects live in the fixed sky layer: follow the design window
    this.full.setOffset(D, 0);
    this.full.update(dt);
    if (this.small) {
      this.small.setOffset(D, 0);
      this.small.update(dt);
    }
    this.warmStar.setPosition(D + P.warmStar.x, P.warmStar.y);
    const tl = this.treeLevel.v;
    this.tree?.setPosition(D + P.tree.x, P.tree.y + 1).setAlpha(tl);
    this.treeGlow
      .setPosition(D + P.tree.x, P.tree.y - 26)
      .setScale(2.2 / this.Q, 1.4 / this.Q)
      .setAlpha(0.32 * tl * (reduced ? 1 : 0.9 + 0.1 * Math.sin(this.sceneTime * 0.9)));
    for (const t of this.twinkles) {
      t.t += dt * t.speed;
      const a = reduced ? t.base : t.base * (0.55 + 0.45 * Math.sin(t.t) * Math.sin(t.t * 0.37 + 2));
      t.img.setPosition(D + t.x, t.y).setAlpha(Math.max(0, a));
    }
    this.updateStreaks(dt, D);

    // a faint lure above the overlook while nothing has happened yet
    if (!this.found.resolved && !this.full.playing) {
      this.lureT += dt;
      const near = Math.abs(this.player.x - P.overlook.x) < 520;
      if (!this.full.starOn(0) || near) this.full.lure(0, near ? 0.3 + 0.12 * Math.sin(this.lureT * 1.6) : 0.12);
    }

    // walked past without stopping: the smaller version near the exit
    if (!this.found.resolved && this.player.x > this.passX && !this.transitioning) {
      this.passing = true;
      this.found.start('still');
    }

    // small overlooks: pausing there brings a shooting star (once each)
    P.smallOverlooks.forEach((o, i) => {
      if (this.smallUsed.has(i)) return;
      if (Math.abs(this.player.x - o.x) < 70 && this.stillness.stillFor > 3) {
        this.smallUsed.add(i);
        this.shootingStar();
      }
    });
  }

  protected override debugText(): string {
    return `${super.debugText()}\nconstellation ${this.found?.state}  passing ${this.passing} (x>${this.passX})  tree ${this.treeLevel.v.toFixed(2)}`;
  }
}
