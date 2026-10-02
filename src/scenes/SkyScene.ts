/**
 * World 5 — The Silent Sky (awareness). "Do almost nothing."
 *
 * A high plateau at night, the emptiest world. The UI fades. One bright light sits
 * on the eastern horizon — the obvious destination — but it lives in the sky layer,
 * so however far the traveller walks it never comes closer, and the plateau simply
 * ends at a cliff over a sea of cloud.
 *
 * Stillness: after ~3 s stars begin to emerge, one by one, then more and faster.
 * Moving pauses the emergence and dims the newest stars a little (the world waits).
 * Hints: a shooting star when the traveller pauses briefly; later a few stars bloom
 * when they slow; finally "There is nowhere to go."
 *
 * After enough stillness the stars drift down and gather into a wide, slowly
 * turning circle *around the traveller* — and the horizon light lifts and crosses
 * the sky to take its place in that circle (the destination comes to you). Clue.
 * Then, without walking anywhere, the sky pales, the stars fade into the light,
 * and the dawn carries the traveller to the Clearing.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { dawnSwell, shootingHush, skyDrone, starGlint } from '../audio/synths/sky';
import { loadWorld } from '../core/Assets';
import { BASE_ZOOM } from '../core/CameraRig';
import { gameState, SCENE_FOR_WORLD, tier, type WorldKey } from '../core/GameState';
import { HintEscalation } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { save } from '../core/Save';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { WorldScene, type WorldSceneData } from '../core/WorldScene';
import { SKY_TEXT } from '../data/text/sky';
import type { Pt } from '../data/worlds';

export interface SkyPoints {
  /** the unreachable light, in sky-layer (screen) coordinates */
  horizonLight: Pt;
  horizonY: number;
  /** the plateau's lip: back (far) point and front (near) point, world coords */
  edge: { xBack: number; yBack: number; xFront: number; yFront: number };
  /** galaxy axis in sky-layer coords (stars are a little denser along it) */
  galaxy: { x0: number; y0: number; x1: number; y1: number; width: number; bend?: number };
}

const DEFAULT_POINTS: SkyPoints = {
  horizonLight: { x: 1062, y: 419 },
  horizonY: 432,
  edge: { xBack: 2800, yBack: 508, xFront: 2652, yFront: 720 },
  galaxy: { x0: 60, y0: 470, x1: 1240, y1: -40, width: 70, bend: -46 },
};

/** Tunables (seconds unless noted). */
const EMERGE_AT = 3; // stillness before the first star
const GATHER_COUNT = 34; // stars that must have emerged...
const GATHER_STILL = 6; // ...and continuous stillness, before they gather
const LIGHT_LIFT_AT = 3.5; // into the gathering
const LIGHT_LIFT = 3.6;
const LIGHT_TRAVEL = 10;
const DAWN_AFTER_RING = 7;
const DAWN_LENGTH = 17;
const RING_SPIN = 0.028; // rad/s
const DAWN_VEIL = 'radial-gradient(120% 95% at 72% 62%, #fffaf0 0%, #ffe9d6 38%, #f9dbe2 70%, #e9dcf6 100%)';

type Phase = 'open' | 'gather' | 'ring' | 'dawn';
type StarMode = 'sky' | 'travel' | 'ring';

interface Star {
  img: Phaser.GameObjects.Image;
  spark: Phaser.GameObjects.Image | null;
  sx: number;
  sy: number;
  mag: number;
  /** displayed brightness (before twinkle / dawn) */
  a: number;
  target: number;
  dim: number;
  dimTarget: number;
  born: boolean;
  bornAt: number;
  tw: number;
  twSpeed: number;
  scale: number;
  mode: StarMode;
  // travel into the circle
  x0: number;
  y0: number;
  delay: number;
  dur: number;
  slot: number;
  bend: number;
  scale0: number;
  /** dawn: 1 → 0 */
  fade: number;
  fadeAt: number;
  /** stage-2 hint bloom */
  bloom: number;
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

/** Small deterministic PRNG so the star field is the same every visit. */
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

const ease = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Phaser.Math.Clamp(t, 0, 1));

export class SkyScene extends WorldScene {
  readonly world = 'sky' as const;
  readonly soundscape = 'sky' as const;
  override readonly stillThreshold = 3;

  private P!: SkyPoints;
  private phase: Phase = 'open';
  private stars: Star[] = [];
  private emerged = 0;
  private emergeTimer = 0;
  /** accumulated stillness past the onset (decays a little while moving) */
  private depthS = 0;
  private capStarsShown = false;
  private hints!: HintEscalation;
  private hintStage = 0;
  private hintShown = false;
  private walked = 0;
  private lastX = 0;
  private pauseShot = false;
  private shotCooldown = 0;
  private bloomCooldown = 0;
  private wasFast = false;
  private streaks: Streak[] = [];
  private arrivalMist: Mote[] = [];

  // the light
  private light!: Phaser.GameObjects.Container;
  private lightGlow!: Phaser.GameObjects.Image;
  private lightCore!: Phaser.GameObjects.Image;
  private lightSpark!: Phaser.GameObjects.Image;
  private lightFlare!: Phaser.GameObjects.Image;
  private lightRefl!: Phaser.GameObjects.Image;
  private lightMode: 'sky' | 'lift' | 'travel' | 'ring' = 'sky';
  private lightT = 0;
  private lightFrom = { x: 0, y: 0 };
  private lightK = 1;
  private lightFade = 1;

  // the circle
  private ringN = 1;
  private ringRot = 0;
  private ringC = { x: 0, y: 0 };
  private ringR = { x: 200, y: 160 };
  private gatherT = 0;
  private ringT = 0;
  private ringHalo!: Phaser.GameObjects.Image;
  private glow = { v: 0 };
  private drone: Bed | null = null;

  // dawn
  private dawnT = 0;
  private dawnSky!: Phaser.GameObjects.Image;
  private dawnLow!: Phaser.GameObjects.Image;
  private dawnGrade!: Phaser.GameObjects.Image;
  private dawnLevel = 0;

  constructor() {
    super('Sky');
  }

  override init(data: WorldSceneData): void {
    super.init(data);
    this.phase = 'open';
    this.stars = [];
    this.streaks = [];
    this.arrivalMist = [];
    this.emerged = 0;
    this.emergeTimer = 0;
    this.depthS = 0;
    this.capStarsShown = false;
    this.hintStage = 0;
    this.hintShown = false;
    this.walked = 0;
    this.pauseShot = false;
    this.shotCooldown = 2;
    this.bloomCooldown = 0;
    this.wasFast = false;
    this.lightMode = 'sky';
    this.lightT = 0;
    this.lightK = 1;
    this.lightFade = 1;
    this.ringRot = 0;
    this.gatherT = 0;
    this.ringT = 0;
    this.glow = { v: 0 };
    this.drone = null;
    this.dawnT = 0;
    this.dawnLevel = 0;
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
  }

  // ---------------------------------------------------------------- setup
  protected setup(): void {
    const raw = (this.layout.points ?? {}) as Partial<SkyPoints>;
    this.P = {
      ...DEFAULT_POINTS,
      ...raw,
      horizonLight: { ...DEFAULT_POINTS.horizonLight, ...(raw.horizonLight ?? {}) },
      edge: { ...DEFAULT_POINTS.edge, ...(raw.edge ?? {}) },
      galaxy: { ...DEFAULT_POINTS.galaxy, ...(raw.galaxy ?? {}) },
    };
    this.exitOpen = false;
    this.vistaAllowed = true;
    this.makeTextures();

    // night light: almost no top wash, a deeper vignette
    this.wash.setAlpha(0.05);
    this.vignette.setAlpha(0.34);

    this.particles.wind = 6; // no petals here: nothing drifts but a little fog
    // the last of the valley's fog, thinning around the arrival point
    this.arrivalMist = this.particles.mist(this.layout.spawn.x + 160, 566, 5, 520, 1.3, 0.22, 56);
    for (const m of this.arrivalMist) {
      m.img.setTint(0x9a9ad2);
      m.converges = false;
    }

    this.buildStars();
    this.buildLight();

    this.ringHalo = this.add
      .image(0, 0, 'engine:ring')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xdfe4ff)
      .setAlpha(0)
      .setDepth(47);

    // dawn layers (invisible until the end)
    this.dawnSky = this.add.image(0, 0, 'sky:dawn').setOrigin(0, 0).setDepth(6).setAlpha(0);
    this.dawnLow = this.add
      .image(0, 0, 'sky:glow')
      .setDepth(21)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffc49a)
      .setAlpha(0);
    this.dawnGrade = this.add
      .image(0, 0, '__WHITE')
      .setOrigin(0, 0)
      .setDepth(109)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffc8a0)
      .setAlpha(0);

    this.hints = new HintEscalation(
      (stage) => (this.hintStage = stage),
      () => {
        this.hintStage = 0;
        if (this.hintShown) services.overlay.hint(null);
        this.hintShown = false;
      },
    );

    this.stillness.on('still:end', () => this.onMoveAgain());
    this.lastX = this.player.x;
  }

  protected override onEnter(): void {
    // the UI fades (the Clearing restores it)
    services.overlay.setHudVisible(false);
    this.stillness.reset();
  }

  protected material(): Material {
    return 'grass';
  }

  // ---------------------------------------------------------------- textures
  private makeTextures(): void {
    const Q = this.Q;
    const mk = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) => {
      if (this.textures.exists(key)) return;
      const c = document.createElement('canvas');
      c.width = Math.round(w * Q);
      c.height = Math.round(h * Q);
      const ctx = c.getContext('2d')!;
      ctx.scale(Q, Q);
      paint(ctx);
      this.textures.addCanvas(key, c);
    };
    // a star: a tight bright core inside a soft halo (32 design px)
    mk('sky:dot', 32, 32, (ctx) => {
      const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.07, 'rgba(255,255,255,1)');
      g.addColorStop(0.13, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.28, 'rgba(255,255,255,0.13)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.03)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
    });
    // a shooting star's trail, head at the right
    mk('sky:streak', 180, 12, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 180, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.6, 'rgba(230,236,255,0.25)');
      g.addColorStop(0.94, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(120, 4.4, 176, 3.6);
      ctx.arc(176, 6, 2.4, -Math.PI / 2, Math.PI / 2);
      ctx.quadraticCurveTo(120, 7.6, 0, 6);
      ctx.fill();
    });
    // dawn sky: pale blue overhead, rose and gold at the horizon (sky-layer sized)
    mk('sky:dawn', 8, 360, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 360);
      g.addColorStop(0, 'rgba(152,174,230,0.9)');
      g.addColorStop(0.26, 'rgba(195,194,238,0.95)');
      g.addColorStop(0.44, 'rgba(238,206,228,1)');
      g.addColorStop(0.54, 'rgba(255,214,198,1)');
      g.addColorStop(0.59, 'rgba(255,232,196,1)');
      g.addColorStop(0.61, 'rgba(255,240,214,1)');
      g.addColorStop(1, 'rgba(255,240,214,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 8, 360);
    });
    // a soft elliptical glow (dawn on the cloud sea)
    mk('sky:glow', 128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    });
  }

  // ---------------------------------------------------------------- stars
  private buildStars(): void {
    const P = this.P;
    const rnd = mulberry32(51515);
    const n = Math.round(250 * tier().particleDensity);
    const gx = P.galaxy;
    const gl = Math.hypot(gx.x1 - gx.x0, gx.y1 - gx.y0);
    const gnx = -(gx.y1 - gx.y0) / gl;
    const gny = (gx.x1 - gx.x0) / gl;
    const top = 14;
    const bottom = P.horizonY - 24;
    const pts: { x: number; y: number }[] = [];
    // best-of-k candidates: an even, natural scatter, a little denser along the galaxy
    while (pts.length < n) {
      let best: { x: number; y: number } | null = null;
      let bestScore = -1;
      for (let k = 0; k < 7; k++) {
        const x = 12 + rnd() * (1280 - 24);
        const y = top + rnd() * (bottom - top);
        if (Math.hypot(x - P.horizonLight.x, (y - P.horizonLight.y) * 1.6) < 70) continue;
        const along = Phaser.Math.Clamp(((x - gx.x0) * gny - (y - gx.y0) * gnx) / gl, 0, 1);
        const dg = Math.abs((x - gx.x0) * gnx + (y - gx.y0) * gny - (gx.bend ?? 0) * Math.sin(Math.PI * along));
        const w = 0.55 + 0.9 * Math.exp(-((dg / (gx.width * 1.6)) ** 2));
        let dmin = 1e9;
        for (const p of pts) dmin = Math.min(dmin, Math.hypot(p.x - x, p.y - y));
        const score = Math.min(dmin, 90) * w * (0.75 + 0.5 * rnd());
        if (score > bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
      if (best) pts.push(best);
    }
    const tints = [0xffffff, 0xffffff, 0xe4eaff, 0xdde3ff, 0xfff1dc, 0xffe6ee];
    const stars: Star[] = pts.map((p) => {
      const mag = Math.pow(rnd(), 2.3);
      const scale = 0.62 + mag * 0.95;
      const img = this.add
        .image(p.x, p.y, 'sky:dot')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(tints[Math.floor(rnd() * tints.length)])
        .setScale(scale / this.Q)
        .setAlpha(0)
        .setDepth(2);
      const spark =
        mag > 0.9
          ? this.add
              .image(p.x, p.y, 'common:star')
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale((0.9 + mag * 0.7) / this.Q)
              .setAlpha(0)
              .setDepth(2)
          : null;
      return {
        img,
        spark,
        sx: p.x,
        sy: p.y,
        mag,
        a: 0,
        target: 0,
        dim: 1,
        dimTarget: 1,
        born: false,
        bornAt: 0,
        tw: rnd() * Math.PI * 2,
        twSpeed: 0.6 + rnd() * 1.8,
        scale,
        mode: 'sky',
        x0: 0,
        y0: 0,
        delay: 0,
        dur: 1,
        slot: 0,
        bend: 0,
        scale0: scale,
        fade: 1,
        fadeAt: 0,
        bloom: 0,
      };
    });
    // the first to appear are the brightest (as at real nightfall), the rest at random
    const byMag = [...stars].sort((a, b) => b.mag - a.mag);
    const first = byMag.slice(0, 12);
    const rest = byMag.slice(12);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    for (let i = first.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [first[i], first[j]] = [first[j], first[i]];
    }
    this.stars = [...first, ...rest];
  }

  private emergeNext(): void {
    const s = this.stars[this.emerged];
    if (!s) return;
    this.emerged++;
    s.born = true;
    s.bornAt = this.sceneTime;
    s.target = 0.42 + 0.58 * s.mag;
    s.dim = s.dimTarget = 1;
    // a barely-audible glint for the first few, then only now and then
    if (this.emerged <= 8 || Math.random() < 0.12) {
      audio.play('sfx', starGlint((s.sx - 640) / 700, this.emerged <= 8 ? 0.007 : 0.004, this.emerged));
    }
    if (!this.capStarsShown) {
      this.capStarsShown = true;
      this.skyCaption(SKY_TEXT.capStars);
    }
  }

  /** Moving again: emergence pauses and the newest stars dim a little. */
  private onMoveAgain(): void {
    if (this.phase !== 'open' || this.emerged === 0) return;
    const newest = Math.ceil(this.emerged * 0.35);
    for (let i = this.emerged - newest; i < this.emerged; i++) this.stars[i].dimTarget = 0.45;
  }

  // ---------------------------------------------------------------- the light
  private buildLight(): void {
    const Q = this.Q;
    this.lightGlow = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe2c4).setAlpha(0.5);
    this.lightFlare = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffead2).setAlpha(0.32);
    this.lightSpark = this.add.image(0, 0, 'common:star').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff4e4).setAlpha(0.75);
    this.lightCore = this.add.image(0, 0, 'sky:dot').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfffaf0).setAlpha(1);
    this.light = this.add.container(0, 0, [this.lightGlow, this.lightFlare, this.lightSpark, this.lightCore]).setDepth(5);
    this.lightRefl = this.add
      .image(0, 0, 'sky:glow')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffd9bc)
      .setScale(3.6 / Q, 0.28 / Q)
      .setAlpha(0.2)
      .setDepth(11);
  }

  private layoutLight(): void {
    const Q = this.Q;
    const k = this.lightK;
    const breathe = 1 + 0.06 * Math.sin(this.sceneTime * 0.9);
    this.lightGlow.setScale((1.7 * k * breathe) / Q);
    this.lightFlare.setScale((5.5 * k) / Q, (0.1 * k + 0.02) / Q);
    this.lightSpark.setScale((2.3 * k * breathe) / Q);
    this.lightCore.setScale((1.5 * Math.max(0.75, k)) / Q);
    this.lightGlow.setAlpha(0.5 * this.lightFade * (0.9 + 0.1 * breathe));
    this.lightFlare.setAlpha(0.32 * this.lightFade * Math.min(1, k));
    this.lightSpark.setAlpha(0.75 * this.lightFade);
    this.lightCore.setAlpha(this.lightFade);
  }

  // ---------------------------------------------------------------- loop
  protected sceneUpdate(dt: number): void {
    const D = this.rig.D;
    const still = this.stillness.stillFor;
    const moving = this.player.speed > 6 || this.inputState.active;
    this.walked += Math.abs(this.player.x - this.lastX);
    this.lastX = this.player.x;
    this.shotCooldown -= dt;
    this.bloomCooldown -= dt;

    if (!gameState.begun) {
      // behind the title screen (dev entry): the world just waits
    } else if (this.phase === 'open') this.updateOpen(dt, still, moving);
    else if (this.phase === 'gather') this.updateGather(dt);
    else if (this.phase === 'ring') this.updateRing(dt);
    else this.updateDawn(dt);

    // Particles.count() never returns 0, so a settings change would conjure one petal; none here
    (this.particles as unknown as { petalTarget: number }).petalTarget = 0;

    this.drawStars(dt, D);
    this.drawLight(dt, D);
    this.updateStreaks(dt, D);

    // the arrival mist thins away once the traveller sets out
    if (this.arrivalMist.length && (this.sceneTime > 9 || this.player.x > this.layout.spawn.x + 500)) {
      this.arrivalMist.forEach((m) => (m.dying = true));
      this.arrivalMist = [];
    }

    // halo + traveller glow
    this.player.setGlow(this.glow.v);
    if (this.phase !== 'open') {
      const sc = this.ringR.x / 115 / this.Q;
      this.ringHalo.setPosition(this.ringC.x, this.ringC.y).setScale(sc, (sc * this.ringR.y) / this.ringR.x);
      this.ringHalo.rotation = 0;
    }

    // dawn overlays follow the sky layer / the view
    this.dawnSky.setPosition(D - 2, 0).setDisplaySize(1284, 720);
    this.dawnLow.setPosition(D + this.P.horizonLight.x - 120, this.P.horizonY + 14);
    this.dawnLow.setScale(14 / this.Q, 2.2 / this.Q);
    this.pin(this.dawnGrade, this.rig.view());
  }

  private updateOpen(dt: number, still: number, moving: boolean): void {
    // hints: the whole plateau is the puzzle; the line of text waits until it has been explored
    this.hints.update(dt, true, still >= EMERGE_AT);
    if (this.hintStage >= 3 && !this.hintShown && (this.walked > 900 || this.sceneTime > 45)) {
      this.hintShown = true;
      services.overlay.hint(SKY_TEXT.hint);
    }

    if (still >= EMERGE_AT) {
      if (this.depthS === 0 && this.emergeTimer > 0.4) this.emergeTimer = 0.4;
      this.depthS += dt;
      this.emergeTimer -= dt;
      if (this.emergeTimer <= 0 && this.emerged < this.stars.length) {
        this.emergeNext();
        this.emergeTimer = Math.max(0.12, 1.5 * Math.exp(-this.depthS / 4));
      }
      // the dimmed stars return as soon as the traveller is still again
      for (let i = 0; i < this.emerged; i++) this.stars[i].dimTarget = 1;
      if (this.emerged >= GATHER_COUNT && still >= GATHER_STILL) this.startGather();
    } else {
      if (moving) this.depthS = Math.max(0, this.depthS - dt * 0.5);
      this.emergeTimer = Math.min(this.emergeTimer, 0.6);
    }

    // world cue (stage 1): a shooting star when the traveller pauses briefly
    if (!this.stillness.isStill) this.pauseShot = false;
    if (this.hintStage >= 1 && this.walked > 80 && still > 1.1 && still < EMERGE_AT && !this.pauseShot && this.shotCooldown <= 0) {
      this.pauseShot = true;
      this.shotCooldown = 7;
      this.shootingStar();
    }
    // stronger cue (stage 2): a few stars bloom for a moment when the traveller slows
    const sp = this.player.speed / this.player.maxSpeed;
    if (sp > 0.8) this.wasFast = true;
    if (this.wasFast && sp < 0.45) {
      this.wasFast = false;
      if (this.hintStage >= 2 && this.bloomCooldown <= 0) {
        this.bloomCooldown = 5;
        this.bloomNear();
      }
    }
  }

  private bloomNear(): void {
    const px = this.player.x - this.rig.D;
    const free = this.stars.filter((s) => !s.born && Math.abs(s.sx - px) < 420 && s.sy < 330);
    for (let i = 0; i < Math.min(4, free.length); i++) {
      const s = free[Math.floor(Math.random() * free.length)];
      s.bloom = 1;
    }
  }

  private shootingStar(): void {
    const D = this.rig.D;
    const px = Phaser.Math.Clamp(this.player.x - D, 80, 1200);
    if (this.reduced) {
      // no streak: one star simply brightens above the traveller for a moment
      const near = this.stars.filter((s) => !s.born).sort((a, b) => Math.abs(a.sx - px) - Math.abs(b.sx - px))[0];
      if (near) near.bloom = 1.4;
      return;
    }
    // it falls toward the traveller, from whichever side has more sky
    const side = px < 640 ? 1 : -1;
    const x0 = px + side * (260 + Math.random() * 220);
    const y0 = 50 + Math.random() * 90;
    const ang = Math.atan2(560 - y0, px - x0);
    const len = 260 + Math.random() * 120;
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len * 0.75;
    const img = this.add
      .image(D + x0, y0, 'sky:streak')
      .setOrigin(0.98, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xf2f4ff)
      .setScale(0.2 / this.Q, 1 / this.Q)
      .setRotation(Math.atan2(y1 - y0, x1 - x0))
      .setAlpha(0)
      .setDepth(3);
    this.streaks.push({ img, x0, y0, x1, y1, t: 0, dur: 1.15 });
    audio.play('sfx', shootingHush((x0 - 640) / 640, (x1 - 640) / 640));
  }

  private updateStreaks(dt: number, D: number): void {
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt / s.dur;
      const e = 1 - Math.pow(1 - Math.min(1, s.t), 2);
      s.img.setPosition(D + s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e);
      s.img.setScale((0.25 + 0.75 * Math.sin(Math.min(1, s.t) * Math.PI)) / this.Q, 1 / this.Q);
      s.img.setAlpha(0.85 * Math.sin(Math.min(1, s.t) * Math.PI));
      if (s.t >= 1) {
        s.img.destroy();
        this.streaks.splice(i, 1);
      }
    }
  }

  private drawStars(dt: number, D: number): void {
    const time = this.sceneTime;
    const Q = this.Q;
    const reduced = this.reduced;
    for (const s of this.stars) {
      s.dim += (s.dimTarget - s.dim) * Math.min(1, dt * 0.8);
      const rate = s.born ? 0.55 : 1.2;
      s.a += (s.target - s.a) * Math.min(1, dt * rate);
      if (s.bloom > 0) s.bloom = Math.max(0, s.bloom - dt * 0.35);
      const bloomA = Math.sin(Math.min(1, s.bloom) * Math.PI) * 0.65;
      const twk = reduced ? 1 : 0.82 + 0.18 * Math.sin(time * s.twSpeed + s.tw);
      let x = D + s.sx;
      let y = s.sy;
      let scale = s.scale;
      if (s.mode !== 'sky') {
        const p = this.ringPos(s.slot);
        if (s.mode === 'travel') {
          const local = Math.max(0, (this.gatherT - s.delay) / s.dur);
          if (reduced) {
            // cross-fade: out of the sky, into the circle
            const k = Phaser.Math.Clamp(local, 0, 1);
            x = k < 0.5 ? s.x0 : p.x;
            y = k < 0.5 ? s.y0 : p.y;
            const fadeK = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2;
            s.img.setAlpha(Math.max(0, fadeK) * s.a * s.fade);
            s.img.setPosition(x, y).setScale(s.scale0 / Q);
            if (s.spark) s.spark.setPosition(x, y).setAlpha(Math.max(0, fadeK) * s.a * 0.6 * s.fade);
            if (local >= 1) s.mode = 'ring';
            continue;
          }
          const e = ease(local);
          // a gentle swirl: every star bends the same way, like water round a drain
          const mx = (s.x0 + p.x) / 2;
          const my = (s.y0 + p.y) / 2;
          const dx = p.x - s.x0;
          const dy = p.y - s.y0;
          const cx = mx - dy * s.bend;
          const cy = my + dx * s.bend;
          const u = 1 - e;
          x = u * u * s.x0 + 2 * u * e * cx + e * e * p.x;
          y = u * u * s.y0 + 2 * u * e * cy + e * e * p.y;
          scale = s.scale0 + (this.ringScale(s) - s.scale0) * e;
          if (local >= 1) s.mode = 'ring';
        } else {
          x = p.x;
          y = p.y;
          scale = this.ringScale(s);
        }
      }
      const alpha = (s.a * s.dim + bloomA) * twk * s.fade;
      s.img.setPosition(x, y).setScale(scale / Q).setAlpha(alpha);
      if (s.spark) {
        s.spark.setPosition(x, y).setAlpha(alpha * (s.mode === 'sky' ? 0.4 : 0.32));
        s.spark.setScale(((0.9 + s.mag * 0.7) * (scale / s.scale0)) / Q);
      }
    }
  }

  private ringScale(s: Star): number {
    return 0.9 + s.mag * 0.9;
  }

  /** World position of ring slot i (slot 0 belongs to the horizon light). */
  private ringPos(i: number): { x: number; y: number } {
    const a = -Math.PI / 4 + (i / this.ringN) * Math.PI * 2 + this.ringRot;
    const br = 1 + 0.012 * Math.sin(this.sceneTime * 0.6 + i);
    return { x: this.ringC.x + Math.cos(a) * this.ringR.x * br, y: this.ringC.y + Math.sin(a) * this.ringR.y * br };
  }

  // ---------------------------------------------------------------- the gathering
  private startGather(): void {
    this.phase = 'gather';
    this.gatherT = 0;
    const reduced = this.reduced;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.hint(null);
    this.hints.update(0, false, true);
    this.vistaAllowed = false;
    this.player.sitting = true;
    this.rig.targetZ = reduced ? BASE_ZOOM : 1.2;
    this.rig.targetFocus = reduced ? 0.4 : 1;
    void loadWorld(this.textures, 'clearing', this.Q, tier().maxTextureSize);

    audio.signature('faint');
    this.drone = audio.addBed('music', skyDrone);
    this.drone?.setLevel?.(0.02);

    // the circle: centred on the traveller (only nudged in from the very edge of the world)
    const rx = 210;
    const cy = this.player.y - 46;
    const ry = Math.min(168, 712 - cy);
    const cx = Phaser.Math.Clamp(this.player.x, rx - 70, this.layout.width - rx + 70);
    this.ringC = { x: cx, y: cy };
    this.ringR = { x: rx, y: ry };

    const members = this.stars.slice(0, Math.min(this.emerged, 47));
    this.ringN = members.length + 1;
    const D = this.rig.D;
    const base = -Math.PI / 4;
    const rel = (s: Star) => {
      let a = Math.atan2(s.sy - cy, D + s.sx - cx) - base;
      while (a <= 0) a += Math.PI * 2;
      while (a > Math.PI * 2) a -= Math.PI * 2;
      return a;
    };
    const sorted = [...members].sort((a, b) => rel(a) - rel(b));
    sorted.forEach((s, i) => {
      s.mode = 'travel';
      s.x0 = D + s.sx;
      s.y0 = s.sy;
      s.slot = i + 1;
      s.dim = s.dimTarget = 1;
      s.target = Math.max(s.target, 0.7 + 0.3 * s.mag);
      s.img.setDepth(48);
      s.spark?.setDepth(48);
      s.bend = 0.22 + Math.random() * 0.12;
      s.dur = reduced ? 3.5 : 8.5 + Math.random() * 3;
      s.delay = (i / sorted.length) * 4.5 + Math.random() * 1.2;
      s.scale0 = s.scale;
    });
    // the sky keeps filling while they gather
    this.emergeTimer = 0.3;
  }

  private updateGather(dt: number): void {
    this.gatherT += dt;
    this.ringRot += dt * (this.reduced ? 0 : RING_SPIN);
    this.keepFilling(dt);
    this.glow.v = Math.min(0.22, this.glow.v + dt * 0.02);

    // the horizon light lifts, then crosses the sky to take its place
    const t = this.gatherT;
    if (this.lightMode === 'sky' && t >= LIGHT_LIFT_AT) {
      this.lightMode = 'lift';
      this.lightT = 0;
      this.lightFrom = { x: this.rig.D + this.P.horizonLight.x, y: this.P.horizonLight.y };
      this.light.setDepth(48);
      audio.play('sfx', starGlint((this.P.horizonLight.x - 640) / 640, 0.009, 3));
    }
    const allIn = this.stars.every((s) => s.mode !== 'travel');
    if (this.lightMode === 'ring' && allIn) this.formRing();
  }

  private keepFilling(dt: number): void {
    this.emergeTimer -= dt;
    if (this.emergeTimer <= 0 && this.emerged < this.stars.length) {
      this.emergeNext();
      this.emergeTimer = 0.16;
    }
  }

  private drawLight(dt: number, D: number): void {
    const H = this.P.horizonLight;
    if (this.lightMode === 'sky') {
      this.light.setPosition(D + H.x, H.y);
      this.lightRefl.setPosition(D + H.x, this.P.horizonY + 9).setAlpha(0.2 * this.lightFade);
    } else if (this.lightMode === 'lift') {
      this.lightT += dt / LIGHT_LIFT;
      const e = ease(this.lightT);
      this.light.setPosition(this.lightFrom.x, this.lightFrom.y - 46 * e);
      this.lightK = 1 + 0.25 * Math.sin(e * Math.PI);
      this.lightRefl.setPosition(D + H.x, this.P.horizonY + 9).setAlpha(0.2 * (1 - e));
      if (this.lightT >= 1) {
        this.lightMode = 'travel';
        this.lightT = 0;
        this.lightFrom = { x: this.light.x, y: this.light.y };
      }
    } else if (this.lightMode === 'travel') {
      this.lightT += dt / (this.reduced ? 4 : LIGHT_TRAVEL);
      const e = ease(this.lightT);
      const p = this.ringPos(0);
      if (this.reduced) {
        const k = Phaser.Math.Clamp(this.lightT, 0, 1);
        this.light.setPosition(k < 0.5 ? this.lightFrom.x : p.x, k < 0.5 ? this.lightFrom.y : p.y);
        this.lightFade = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2;
      } else {
        // a high, slow arc across the sky
        const cx = (this.lightFrom.x + p.x) / 2;
        const cy = Math.min(this.lightFrom.y, p.y) - 170;
        const u = 1 - e;
        this.light.setPosition(u * u * this.lightFrom.x + 2 * u * e * cx + e * e * p.x, u * u * this.lightFrom.y + 2 * u * e * cy + e * e * p.y);
      }
      this.lightK = 1 + (0.62 - 1) * e;
      if (this.lightT >= 1) {
        this.lightMode = 'ring';
        this.lightFade = 1;
      }
    } else {
      const p = this.ringPos(0);
      this.light.setPosition(p.x, p.y);
    }
    this.layoutLight();
  }

  // ---------------------------------------------------------------- the circle
  private formRing(): void {
    this.phase = 'ring';
    this.ringT = 0;
    save.discover('sky-constellation'); // v2: persisted (world agent: convert to a Discovery)
    this.tweens.add({ targets: this.ringHalo, alpha: 0.1, duration: 4000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.glow, v: 0.42, duration: 5000, ease: 'Sine.easeInOut' });
    this.drone?.setLevel?.(0.032);
    // one soft pulse from the traveller out to the circle
    if (!this.reduced) this.lightRing(this.player.x, this.player.y - 22, 3.4, 3800, 47, 0xe8ecff);
    void services.overlay.clue(SKY_TEXT.clue);
  }

  private updateRing(dt: number): void {
    this.ringT += dt;
    this.ringRot += dt * (this.reduced ? 0 : RING_SPIN);
    this.keepFilling(dt);
    if (this.ringT >= DAWN_AFTER_RING) this.startDawn();
  }

  // ---------------------------------------------------------------- dawn
  private startDawn(): void {
    this.phase = 'dawn';
    this.dawnT = 0;
    this.skyCaption(SKY_TEXT.capDawn, 5000);
    audio.play('music', dawnSwell);
    this.drone?.setLevel?.(0.012);
    // the sky stars fade into the light first, then the circle, one by one, the light last
    const sky = this.stars.filter((s) => s.mode === 'sky');
    for (const s of sky) s.fadeAt = 2 + Math.random() * 9;
    const ring = this.stars.filter((s) => s.mode !== 'sky').sort((a, b) => a.slot - b.slot);
    ring.forEach((s, i) => (s.fadeAt = 6 + (i / Math.max(1, ring.length)) * 7 + Math.random() * 0.6));
  }

  private updateDawn(dt: number): void {
    this.dawnT += dt;
    this.ringRot += dt * (this.reduced ? 0 : RING_SPIN * 0.8);
    const t = this.dawnT;
    // the horizon pales first, then the whole sky
    this.dawnLevel = ease(t / (DAWN_LENGTH * 0.85));
    this.dawnLow.setAlpha(0.55 * ease(t / 7));
    this.dawnSky.setAlpha(0.95 * ease((t - 1.5) / (DAWN_LENGTH * 0.8)));
    this.dawnGrade.setAlpha(0.2 * this.dawnLevel);
    this.vignette.setAlpha(0.34 - 0.2 * this.dawnLevel);
    this.ringHalo.setAlpha(0.1 * (1 - ease((t - 8) / 6)));
    for (const s of this.stars) {
      if (t > s.fadeAt) s.fade = Math.max(0, s.fade - dt / 2.2);
    }
    // the light is the last to go: it opens into the dawn
    if (t > 12.5) {
      const k = ease((t - 12.5) / 4.5);
      this.lightK = 0.62 + 0.7 * k;
      this.lightFade = 1 - k;
    }
    this.glow.v = 0.42 + 0.25 * this.dawnLevel;
    if (t >= DAWN_LENGTH && !this.transitioning) this.goTo('clearing');
  }

  /** The traveller arrives at the Clearing by being still: the dawn itself is the way. */
  override goTo(next: WorldKey, data: WorldSceneData = {}): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.prompt(null);
    services.overlay.hint(null);
    audio.setSoundscape('silence');
    void services.overlay.veilIn(4500, DAWN_VEIL).then(() => {
      this.scene.start(SCENE_FOR_WORLD[next], data);
    });
  }

  // ---------------------------------------------------------------- captions
  /**
   * The HUD is hidden in this world, which also silences Overlay.caption(); these two
   * captions are part of the world's accessibility, so they are shown directly.
   */
  private skyCaption(text: string, ms = 4500): void {
    if (!settings.data.captions) return;
    const box = document.getElementById('captions');
    if (!box) return;
    box.style.opacity = '1';
    const c = document.createElement('div');
    c.className = 'cap';
    c.textContent = `[ ${text} ]`;
    box.appendChild(c);
    requestAnimationFrame(() => c.classList.add('show'));
    const live = document.querySelector('#ui > .sr-only');
    if (live) live.textContent = text;
    window.setTimeout(() => {
      c.classList.remove('show');
      window.setTimeout(() => c.remove(), 1200);
    }, ms);
  }

  // ---------------------------------------------------------------- walking
  private edgeX(y: number): number {
    const e = this.P.edge;
    return e.xBack + ((e.xFront - e.xBack) * (y - e.yBack)) / (e.yFront - e.yBack);
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    // the plateau ends at the lip; the light stays exactly as far away as ever
    const maxX = this.edgeX(c.y) - 44;
    if (c.x > maxX) c.x = maxX;
    return c;
  }

  protected override debugText(): string {
    return `${super.debugText()}\nphase ${this.phase}  stars ${this.emerged}/${this.stars.length}  depth ${this.depthS.toFixed(1)}  hint ${this.hintStage}  light ${this.lightMode}`;
  }
}
