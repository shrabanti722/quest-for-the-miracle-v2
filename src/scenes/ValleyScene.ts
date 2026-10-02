/**
 * Valley of Doubt — not every thought is a path.
 *
 * Dusk, soft lavender fog. A visibility pocket around the traveller grows when
 * they are still and shrinks while they move. Walking deeper, pale copies of
 * the traveller peel off from their own body and stride confidently ahead,
 * each veering onto a different fork. Pushing on past the forks while doubt
 * remains: the fog closes to white, a soft whoosh, and the traveller is back
 * at the stone with the single ribbon. One double does not move: it sits on a
 * flat rock just off the path. Stand beside it, still, for ~3 s: it turns,
 * dissolves into the traveller, the doubles stop and fade, and the fog lifts
 * in a slow wave from the traveller outward, revealing the plain path that
 * was there all along, rising toward the open night plateau.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { fogWhoosh, ghostStep, mergeShimmer, peelBreath, resolveBloom, resolvedPad, resolvedWind } from '../audio/synths/valley';
import { tier } from '../core/GameState';
import { HintEscalation } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT, travellerKey } from '../core/Player';
import { save } from '../core/Save';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { WorldScene } from '../core/WorldScene';
import { VALLEY_TEXT } from '../data/text/valley';
import type { Pt } from '../data/worlds';

type ForkKey = 'up' | 'down' | 'up2' | 'straight';

export interface ValleyPoints {
  /** the loop landmark: mossy standing stone with one cloth ribbon */
  ribbonStone: Pt;
  /** where the traveller finds themselves after a loop */
  loopBack: Pt;
  /** the still double, on a flat rock just off the path */
  sitter: Pt;
  /** doubles begin to peel off past this x */
  doublesFrom: number;
  /** pushing east past this x while unsolved loops back */
  loopX: number;
  pathY: number;
  /** the main path rises gently by dy between x0..x1 */
  rise: { x0: number; x1: number; dy: number };
  forks: Record<ForkKey, Pt[]>;
  /** lights along the true way after the fog lifts */
  trueWay: Pt[];
}

const DEFAULT_POINTS: ValleyPoints = {
  ribbonStone: { x: 1000, y: 546 },
  loopBack: { x: 890, y: 598 },
  sitter: { x: 1560, y: 541 },
  doublesFrom: 640,
  loopX: 2760,
  pathY: 594,
  rise: { x0: 2850, x1: 3450, dy: 30 },
  forks: {
    up: [
      { x: 1990, y: 592 },
      { x: 2120, y: 572 },
      { x: 2250, y: 548 },
      { x: 2380, y: 530 },
      { x: 2500, y: 520 },
    ],
    down: [
      { x: 2110, y: 602 },
      { x: 2230, y: 626 },
      { x: 2350, y: 660 },
      { x: 2460, y: 700 },
      { x: 2540, y: 740 },
    ],
    up2: [
      { x: 2390, y: 590 },
      { x: 2510, y: 566 },
      { x: 2640, y: 540 },
      { x: 2780, y: 522 },
      { x: 2880, y: 514 },
    ],
    straight: [
      { x: 2520, y: 594 },
      { x: 2760, y: 594 },
      { x: 3000, y: 590 },
    ],
  },
  trueWay: [1800, 2040, 2280, 2520, 2760, 3000, 3240, 3480].map((x) => ({ x, y: 594 })),
};

/** white-violet fog */
const FOG = 0xe6e1f1;
const FOG_CSS = 'rgba(230,225,241,';
/** pale lavender of the doubles */
const GHOST = 0xf1edff;
/** fog render-texture resolution (fog is soft: a quarter of the design size is plenty) */
const RW = 320;
const RH = 180;
const KINDS: ForkKey[] = ['straight', 'up', 'down', 'up2', 'up', 'straight', 'down'];

interface Double {
  root: Phaser.GameObjects.Container;
  fill: Phaser.GameObjects.Image;
  detail: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  y: number;
  speed: number;
  phase: number;
  route: Pt[];
  idx: number;
  facing: number;
  born: number;
  /** current opacity multiplier (fades when dying) */
  vis: number;
  dying: boolean;
  /** stopped by the merge: stand, turn toward the traveller, fade */
  halted: boolean;
  lastStep: number;
  hint: boolean;
}

interface Bank {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  ph: number;
}

interface SkyStar {
  img: Phaser.GameObjects.Image;
  sx: number;
  sy: number;
  alpha: number;
  target: number;
  tw: number;
}

export class ValleyScene extends WorldScene {
  readonly world = 'valley' as const;
  readonly soundscape = 'valley' as const;
  override readonly stillThreshold = 3;

  private P!: ValleyPoints;
  private baseScale = 1;
  private solved = false;
  private merging = false;
  private looping = false;
  private loops = 0;
  private lingered = 0;
  private doublesSeen = false;
  private doubles: Double[] = [];
  private walked = 0;
  private nextGap = 90;
  private kindIdx = 0;
  private maxDoubles = 5;
  private calm = 0;
  /** fog density (before the lift) */
  private fog = 0.25;
  /** visibility pocket radius around the traveller (design px) */
  private pocket = 130;
  private lift = { v: 0 };
  private cover = { v: 0 };
  private night = { v: 0 };
  private fogRT!: Phaser.GameObjects.RenderTexture;
  private whiteout!: Phaser.GameObjects.Image;
  private nightImg!: Phaser.GameObjects.Image;
  private banks: Bank[] = [];
  private mistMotes: Mote[] = [];
  private stars: SkyStar[] = [];
  private wayLights: Mote[] = [];
  // the still one
  private sitter: Phaser.GameObjects.Container | null = null;
  private sitFill!: Phaser.GameObjects.Image;
  private sitDetail!: Phaser.GameObjects.Image;
  private sitGlow!: Phaser.GameObjects.Image;
  private sitPocket = 70;
  private nearStill = 0;
  private hints!: HintEscalation;
  private hintStage = 0;
  private hintDoubleTimer = 0;

  constructor() {
    super('Valley');
  }

  override init(data: object): void {
    super.init(data);
    this.solved = save.has('valley-path');
    this.merging = false;
    this.looping = false;
    this.loops = 0;
    this.lingered = 0;
    this.doublesSeen = false;
    this.doubles = [];
    this.walked = 0;
    this.nextGap = 90;
    this.kindIdx = 0;
    this.calm = 0;
    this.fog = 0.25;
    this.pocket = 130;
    this.lift = { v: this.solved ? 1 : 0 };
    this.cover = { v: 0 };
    this.night = { v: this.solved ? 1 : 0 };
    this.banks = [];
    this.mistMotes = [];
    this.stars = [];
    this.wayLights = [];
    this.sitter = null;
    this.nearStill = 0;
    this.hintStage = 0;
    this.hintDoubleTimer = 0;
  }

  // ------------------------------------------------------------------ setup
  protected setup(): void {
    const pts = (this.layout.points ?? {}) as Partial<ValleyPoints>;
    this.P = { ...DEFAULT_POINTS, ...pts, forks: { ...DEFAULT_POINTS.forks, ...(pts.forks ?? {}) } };
    const P = this.P;
    const Q = this.Q;
    this.baseScale = TRAVELLER_HEIGHT / (96 * Q * SPRITE_OVERSAMPLE);
    const reduced = settings.data.reducedMotion;
    const density = tier().particleDensity;
    this.maxDoubles = reduced ? 3 : density >= 1 ? 5 : density >= 0.7 ? 4 : 3;
    this.makeTextures();

    this.particles.wind = 6;

    // night arriving over the sky (between the sky and the far ranges)
    this.nightImg = this.add.image(0, 0, 'valley:nightv').setOrigin(0, 0).setDepth(1).setAlpha(0);
    // first stars, revealed when the fog lifts
    const rnd = new Phaser.Math.RandomDataGenerator(['valley-stars']);
    for (let i = 0; i < 44; i++) {
      const sx = Math.pow(rnd.frac(), 0.7) * 1280;
      const sy = 16 + Math.pow(rnd.frac(), 1.4) * 300;
      const img = this.add
        .image(0, 0, 'common:star')
        .setDepth(2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale((0.35 + rnd.frac() * 0.55) / Q)
        .setAlpha(0);
      this.stars.push({ img, sx, sy, alpha: 0, target: 0, tw: rnd.frac() * 6 });
    }

    // layered mist motes: behind the traveller, around them, in front of the fog
    const n = (k: number) => Math.max(1, Math.round(k * density));
    for (let x = 200; x < this.layout.width; x += 3600 / n(13)) {
      this.mistMotes.push(...this.particles.mist(x, 516 + Math.random() * 20, 1, 160, 1.5, 0.5, 44));
      this.mistMotes.push(...this.particles.mist(x + 130, 630 + Math.random() * 30, 1, 160, 1.3, 0.22, 57));
    }
    for (let x = 400; x < this.layout.width; x += 3600 / n(7)) {
      this.mistMotes.push(...this.particles.mist(x, 690, 1, 200, 1.8, 0.24, 97));
    }
    this.mistMotes.forEach((m) => {
      m.converges = false;
      m.img.setTint(0xf2eff8);
    });

    // fog banks (drawn into the fog texture): thicker around the forks, densest where the loop begins
    const fr = new Phaser.Math.RandomDataGenerator(['valley-banks']);
    for (let x = 500; x < this.layout.width; x += 220 + fr.frac() * 160) {
      const east = Phaser.Math.Clamp((x - 1800) / 1000, 0, 1);
      this.banks.push({ x, y: 480 + fr.frac() * 60, w: 520 + fr.frac() * 300, h: 150 + fr.frac() * 60, a: 0.25 + 0.5 * east, ph: fr.frac() * 6 });
      if (east > 0.2) this.banks.push({ x: x + 90, y: 610 + fr.frac() * 60, w: 560, h: 160, a: 0.3 * east, ph: fr.frac() * 6 });
    }

    // the fog itself: a low-res screen texture above the world, under the foreground
    this.fogRT = this.add.renderTexture(0, 0, RW, RH).setOrigin(0, 0).setDepth(95);
    // full cover for the loop
    this.whiteout = this.add.image(0, 0, 'valley:px').setOrigin(0, 0).setDepth(115).setTint(FOG).setAlpha(0);

    // the still one
    if (!this.solved) this.makeSitter();

    // after the fog lifts: small lights along the true way
    for (const p of P.trueWay) {
      const m = this.particles.orb(p.x, this.pathYAt(p.x) - 16, 0.24, 0xfff3e0, 45);
      m.baseAlpha = this.solved ? 0.35 : 0;
      m.converges = false;
      this.wayLights.push(m);
    }
    if (this.solved) {
      this.stars.forEach((s) => (s.target = s.alpha = 0.6 + 0.4 * Math.random()));
      this.mistMotes.forEach((m) => (m.baseAlpha = Math.min(m.baseAlpha, 0.1)));
      this.particles.fireflies(3150, 500, 6, 320, false, 52).forEach((m) => m.img.setTint(0xe8f0ff));
    }
    this.exitOpen = this.solved;

    this.hints = new HintEscalation(
      (stage) => {
        this.hintStage = stage;
        if (stage === 2) this.hintDoubleTimer = 0.5;
        if (stage === 3) services.overlay.hint(VALLEY_TEXT.sitBeside);
      },
      () => {
        this.hintStage = 0;
        services.overlay.hint(null);
      },
    );
  }

  private makeTextures(): void {
    const tx = this.textures;
    const canvas = (key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
      if (tx.exists(key)) return;
      const t = tx.createCanvas(key, w, h);
      if (!t) return;
      paint(t.getContext());
      t.refresh();
    };
    canvas('valley:px', 4, 4, (c) => {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 4, 4);
    });
    // vertical fog profile: heaviest at the horizon, lighter in the sky and over the near grass
    canvas('valley:fogv', 4, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, `${FOG_CSS}0.42)`);
      g.addColorStop(0.32, `${FOG_CSS}0.7)`);
      g.addColorStop(0.58, `${FOG_CSS}1)`);
      g.addColorStop(0.78, `${FOG_CSS}0.82)`);
      g.addColorStop(1, `${FOG_CSS}0.5)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 64);
    });
    canvas('valley:hole', 128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.88)');
      g.addColorStop(0.72, 'rgba(255,255,255,0.4)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    canvas('valley:nightv', 4, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, 'rgba(22,26,64,0.85)');
      g.addColorStop(0.35, 'rgba(30,34,78,0.5)');
      g.addColorStop(0.62, 'rgba(40,44,90,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 64);
    });
  }

  /** A traveller-shaped pale figure: tint-filled silhouette + a faint trace of the real frame + soft glow. */
  private ghostParts(frame: string, glowTint: number): { fill: Phaser.GameObjects.Image; detail: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image } {
    const glow = this.add
      .image(0, -22, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(glowTint)
      .setScale(1.1 / this.Q)
      .setAlpha(0);
    const fill = this.add
      .image(0, 0, travellerKey(frame))
      .setOrigin(0.5, 92 / 96)
      .setScale(this.baseScale)
      .setTintFill(GHOST)
      .setAlpha(0);
    const detail = this.add.image(0, 0, travellerKey(frame)).setOrigin(0.5, 92 / 96).setScale(this.baseScale).setAlpha(0);
    return { fill, detail, glow };
  }

  private makeSitter(): void {
    const s = this.P.sitter;
    const { fill, detail, glow } = this.ghostParts('sit', 0xfff1dc);
    glow.setY(-16);
    this.sitFill = fill.setAlpha(0.5);
    this.sitDetail = detail.setAlpha(0.3);
    this.sitGlow = glow.setAlpha(0.25);
    this.sitter = this.add.container(s.x, s.y, [glow, fill, detail]).setDepth(50 + (s.y - 540) / 1000);
  }

  // ------------------------------------------------------------------ geometry
  private riseAt(x: number): number {
    const r = this.P?.rise ?? DEFAULT_POINTS.rise;
    const t = Phaser.Math.Clamp((x - r.x0) / (r.x1 - r.x0), 0, 1);
    return r.dy * t * t * (3 - 2 * t);
  }

  private pathYAt(x: number): number {
    return (this.P?.pathY ?? 594) - this.riseAt(x);
  }

  protected override bandAt(x: number): [number, number] {
    const [a, b] = this.layout?.band ?? [548, 636];
    const r = this.riseAt(x);
    return [a - r, b - r];
  }

  protected material(x: number, y: number): Material {
    return Math.abs(y - this.pathYAt(x)) < 19 ? 'dirt' : 'grass';
  }

  private get nearSitter(): boolean {
    if (!this.sitter) return false;
    const s = this.P.sitter;
    return Math.hypot(this.player.x - s.x, this.player.y - s.y) < 120;
  }

  // ------------------------------------------------------------------ doubles
  private spawnDouble(route: Pt[], hint = false): void {
    const pl = this.player;
    const frame = pl.textureKey.replace('traveller:', '');
    const { fill, detail, glow } = this.ghostParts(frame, 0xd9d2ff);
    const root = this.add.container(pl.x, pl.y, [glow, fill, detail]).setDepth(50);
    const facing = Math.sign(route[0].x - pl.x) || pl.facing;
    this.doubles.push({
      root,
      fill,
      detail,
      glow,
      x: pl.x,
      y: pl.y,
      speed: Math.max(pl.speed, 60),
      phase: 0.5,
      route,
      idx: 0,
      facing,
      born: 0,
      vis: 1,
      dying: false,
      halted: false,
      lastStep: 0,
      hint,
    });
    audio.play('sfx', peelBreath(0));
    if (!this.doublesSeen) {
      this.doublesSeen = true;
      this.time.delayedCall(1400, () => !this.solved && services.overlay.caption(VALLEY_TEXT.capDoubles));
    }
  }

  /** A double peels off the traveller and takes the next fork. */
  private peel(): void {
    const pl = this.player;
    const kind = KINDS[this.kindIdx++ % KINDS.length];
    const fork = this.P.forks[kind];
    const ahead = fork.filter((p) => p.x > pl.x + 80);
    const route: Pt[] = [];
    const firstY = ahead[0]?.y ?? pl.y;
    route.push({ x: pl.x + 140, y: pl.y + (firstY - pl.y) * 0.25 });
    route.push(...ahead);
    if (!ahead.length) route.push({ x: pl.x + 700, y: pl.y + Phaser.Math.Between(-24, 24) });
    this.spawnDouble(route);
  }

  /** Stage-2 hint: a walking double passes right by the still one, who stays. */
  private hintDouble(): void {
    const s = this.P.sitter;
    const pl = this.player;
    const sy = s.y + 18;
    const route: Pt[] =
      pl.x < s.x
        ? [{ x: s.x - 60, y: sy }, { x: s.x + 70, y: sy - 2 }, ...this.P.forks.up]
        : [{ x: s.x + 60, y: sy }, { x: s.x - 70, y: sy + 2 }, { x: s.x - 520, y: this.P.pathY - 4 }];
    this.spawnDouble(route, true);
  }

  private updateDoubles(dt: number): void {
    const pl = this.player;
    const stillFor = this.stillness.stillFor;
    const reduced = settings.data.reducedMotion;
    for (let i = this.doubles.length - 1; i >= 0; i--) {
      const d = this.doubles[i];
      d.born = Math.min(1, d.born + dt / 0.8);
      // thoughts settle when the traveller is still
      if (!d.halted && !d.hint && stillFor > 3.5) d.dying = true;
      let v = 0;
      if (!d.halted && d.idx < d.route.length) {
        const t = d.route[d.idx];
        const dx = t.x - d.x;
        const dy = t.y - d.y;
        const dist = Math.hypot(dx, dy);
        // confident stride: faster than the traveller, easing up to speed
        const cruise = d.hint ? 120 : 175;
        d.speed += (cruise - d.speed) * Math.min(1, dt * 1.5);
        v = d.speed * (1 - (d.hint ? 0.15 : 0.85) * this.calm);
        if (dist < 8) d.idx++;
        else {
          const step = Math.min(dist, v * dt);
          d.x += (dx / dist) * step;
          d.y += (dy / dist) * step;
          if (Math.abs(dx) > 2) d.facing = Math.sign(dx);
        }
      } else if (!d.halted) d.dying = true;
      if (d.dying) d.vis = Math.max(0, d.vis - dt / (d.halted ? 2.6 : 1.6));
      if (d.vis <= 0) {
        d.root.destroy();
        this.doubles.splice(i, 1);
        continue;
      }
      // walk cycle (its own rhythm, slightly out of step with the traveller)
      let frame = 'idle';
      let bob = 0;
      if (v > 6) {
        d.phase += (v * dt) / 46;
        frame = `walk-${(Math.floor(d.phase * 4) % 4) + 1}`;
        if (!reduced) bob = -Math.abs(Math.sin(d.phase * Math.PI * 2)) * 1.6;
        const step = Math.floor(d.phase * 2);
        if (step !== d.lastStep) {
          d.lastStep = step;
          const far = Phaser.Math.Clamp(1 - Math.abs(d.x - pl.x) / 900, 0, 1);
          const gain = 0.03 * far * d.vis * d.born * (1 - 0.7 * this.calm);
          if (gain > 0.002) audio.play('sfx', ghostStep(Phaser.Math.Clamp((d.x - pl.x) / 500, -1, 1), gain));
        }
      }
      const key = travellerKey(frame);
      // perspective: smaller as the fork climbs into the back fog, larger toward the viewer
      const k = Phaser.Math.Clamp(1 + (d.y - this.pathYAt(d.x)) * 0.0045, 0.55, 1.25);
      const a = d.born * d.vis * (1 - (d.hint ? 0.1 : 0.55) * this.calm);
      d.fill.setTexture(key).setFlipX(d.facing < 0).setScale(this.baseScale * k).setY(bob).setAlpha(0.6 * a);
      d.detail.setTexture(key).setFlipX(d.facing < 0).setScale(this.baseScale * k).setY(bob).setAlpha(0.26 * a);
      d.glow.setAlpha(0.16 * a).setScale((1.1 * k) / this.Q);
      d.root.setPosition(d.x, d.y).setDepth(50 + (d.y - 540) / 1000 - 0.0005);
    }
  }

  private haltDoubles(): void {
    for (const d of this.doubles) {
      d.halted = true;
      d.dying = true;
      d.facing = Math.sign(this.player.x - d.x) || d.facing;
    }
  }

  // ------------------------------------------------------------------ the loop
  private startLoop(): void {
    this.looping = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.hint(null);
    audio.play('sfx', fogWhoosh);
    this.tweens.add({
      targets: this.cover,
      v: 1,
      duration: 1900,
      ease: 'Sine.easeIn',
      onComplete: () => this.teleport(),
    });
  }

  private teleport(): void {
    const P = this.P;
    for (const d of this.doubles) d.root.destroy();
    this.doubles = [];
    const pl = this.player;
    pl.x = P.loopBack.x;
    pl.y = this.clampBandY(P.loopBack.y, P.loopBack.x);
    pl.vx = pl.vy = 0;
    pl.facing = 1;
    this.rig.lookAhead = 0;
    this.rig.snapTo(pl.x);
    this.parallax.update(this.rig.D);
    this.stillness.reset();
    this.walked = 0;
    this.nextGap = 200;
    this.fog = 0.5;
    this.pocket = 110;
    this.loops++;
    this.time.delayedCall(700, () => {
      this.tweens.add({ targets: this.cover, v: 0, duration: 2800, ease: 'Sine.easeOut', onComplete: () => (this.looping = false) });
      this.time.delayedCall(900, () => {
        if (this.transitioning) return;
        this.inputState.enabled = true;
        services.touch.enabled = true;
      });
      if (this.loops === 2) this.time.delayedCall(1600, () => services.overlay.caption(VALLEY_TEXT.loop));
    });
  }

  // ------------------------------------------------------------------ the still one
  private startMerge(): void {
    if (!this.sitter) return;
    this.merging = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.hint(null);
    const sit = this.sitter;
    const pl = this.player;
    const towardLeft = pl.x < sit.x;
    audio.play('music', mergeShimmer);
    // 1. it turns its head toward the traveller
    if (towardLeft) {
      this.tweens.add({
        targets: sit,
        scaleX: 0.06,
        duration: 320,
        ease: 'Sine.easeIn',
        onComplete: () => {
          this.sitFill.setFlipX(true);
          this.sitDetail.setFlipX(true);
          this.tweens.add({ targets: sit, scaleX: 1, duration: 380, ease: 'Sine.easeOut' });
        },
      });
    } else {
      this.tweens.add({ targets: sit, scaleY: 0.96, angle: -4, duration: 420, yoyo: true, ease: 'Sine.easeInOut' });
    }
    this.tweens.add({ targets: this.sitGlow, alpha: 0.7, scale: 1.8 / this.Q, duration: 1400, delay: 500, ease: 'Sine.easeInOut' });
    // 2. it softly dissolves into the traveller
    this.time.delayedCall(1300, () => {
      this.tweens.add({ targets: sit, x: pl.x, y: pl.y, duration: 2200, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: [this.sitFill, this.sitDetail], alpha: 0, duration: 2200, ease: 'Sine.easeIn' });
      this.tweens.add({ targets: this.sitGlow, alpha: 0, duration: 2600, ease: 'Sine.easeIn' });
      const g = { v: 0 };
      this.tweens.add({ targets: g, v: 0.75, duration: 2200, ease: 'Sine.easeIn', onUpdate: () => pl.setGlow(g.v) });
    });
    // 3. the traveller sits; a quiet ring of light; the walking doubles stop and fade
    this.time.delayedCall(3500, () => {
      sit.destroy();
      this.sitter = null;
      pl.sitting = true;
      this.lightRing(pl.x, pl.y - 24, 7, 3600, 60, 0xfff4e6).setAlpha(0.34);
      this.time.delayedCall(500, () => this.lightRing(pl.x, pl.y - 24, 4.5, 3000, 60, 0xece6ff).setAlpha(0.28));
      this.haltDoubles();
      const g = { v: 0.75 };
      this.tweens.add({ targets: g, v: 0.18, duration: 5000, ease: 'Sine.easeOut', onUpdate: () => pl.setGlow(g.v) });
      // the valley's unresolved pad lets go; a consonant chord blooms
      audio.setSoundscape('silence');
      audio.play('music', resolveBloom);
      audio.addBed('ambience', resolvedWind);
      this.time.delayedCall(5000, () => audio.addBed('music', resolvedPad));
    });
    // 4. the fog lifts in a slow wave from the traveller outward
    this.time.delayedCall(3900, () => this.liftFog());
    this.time.delayedCall(11500, () => {
      this.merging = false;
      this.solved = true;
      save.discover('valley-path'); // v2: persisted (world agent: convert to a Discovery)
      this.exitOpen = true;
      void services.overlay.clue(VALLEY_TEXT.clue);
      if (this.transitioning) return;
      this.inputState.enabled = true;
      services.touch.enabled = true;
    });
  }

  private liftFog(): void {
    const pl = this.player;
    this.tweens.add({ targets: this.lift, v: 1, duration: 8000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.night, v: 1, duration: 14000, ease: 'Sine.easeInOut' });
    this.lightRing(pl.x, pl.y - 24, 14, 7000, 60, 0xf6f2ff).setAlpha(0.16);
    this.time.delayedCall(1200, () => services.overlay.caption(VALLEY_TEXT.capFogLifts, 5000));
    for (const m of this.mistMotes) {
      const dir = m.ax < pl.x ? -1 : 1;
      this.tweens.add({
        targets: m,
        ax: m.ax + dir * (120 + Math.random() * 160),
        baseAlpha: Math.min(m.baseAlpha, 0.1),
        alpha: Math.min(m.alpha, 0.1),
        duration: 7000 + Math.random() * 3000,
        ease: 'Sine.easeInOut',
      });
    }
    this.stars.forEach((s, i) => this.time.delayedCall(2500 + i * 220, () => (s.target = 0.55 + 0.45 * Math.random())));
    this.wayLights.forEach((m, i) => this.time.delayedCall(3000 + i * 450, () => (m.baseAlpha = 0.35)));
    this.time.delayedCall(6000, () => this.particles.fireflies(3150, 500, 6, 320, false, 52).forEach((m) => m.img.setTint(0xe8f0ff)));
  }

  // ------------------------------------------------------------------ loop
  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const pl = this.player;
    const st = this.stillness;
    const busy = this.merging || this.looping;

    this.calm += ((this.solved ? 1 : st.t) - this.calm) * Math.min(1, dt * 1.5);

    // fog density follows the traveller deeper into the valley
    const x = pl.x;
    const sm = (a: number, b: number) => Phaser.Math.Clamp((x - a) / (b - a), 0, 1);
    const target = 0.2 + 0.32 * sm(250, 1200) + 0.14 * sm(1850, 2450) + 0.34 * sm(P.loopX - 420, P.loopX);
    this.fog += (target - this.fog) * Math.min(1, dt * 0.8);
    // the pocket: wide when still, small while moving ("fog briefly parts around a still character")
    const moving = pl.speed > 8;
    const pTarget = moving ? 120 : 130 + 170 * st.t + Math.min(80, Math.max(0, st.stillFor - this.stillThreshold) * 20);
    this.pocket += (pTarget - this.pocket) * Math.min(1, dt * (moving ? 1.2 : 0.6));

    if (!this.solved && !busy) {
      // the loop
      if (x > P.loopX) this.startLoop();
      // peel-offs: more the more the traveller moves
      else if (x > P.doublesFrom && pl.speed > 50) {
        this.walked += pl.speed * dt;
        const active = this.doubles.filter((d) => !d.dying && !d.hint).length;
        if (this.walked > this.nextGap && active < this.maxDoubles) {
          this.walked = 0;
          this.nextGap = Phaser.Math.Between(230, 360);
          this.peel();
        }
      }
      if (x > P.sitter.x + 250) this.lingered += dt;
      // the still one: stand beside it, still, for ~3 s
      if (this.nearSitter && st.isStill) {
        this.nearStill = st.stillFor;
        if (st.stillFor >= 3) this.startMerge();
      } else this.nearStill = 0;
    }

    // hints, once the traveller has looped or lingered among the forks
    const armed = this.loops > 0 || this.lingered > 40;
    this.hints.update(dt, armed && !this.solved && !busy && !!this.sitter, this.solved);
    if (this.hintStage >= 2 && !busy && !this.solved) {
      this.hintDoubleTimer -= dt;
      if (this.hintDoubleTimer <= 0) {
        this.hintDoubleTimer = 10;
        if (Math.abs(pl.x - P.sitter.x) < 900) this.hintDouble();
      }
    }

    this.updateDoubles(dt);
    this.updateSitter(dt);
    this.updateSky(dt);
    this.drawFog();
  }

  private updateSitter(_dt: number): void {
    if (!this.sitter || this.merging) return;
    const t = this.sceneTime;
    const near = Phaser.Math.Clamp(this.nearStill / 3, 0, 1);
    const pulse = this.hintStage >= 1 ? 0.18 * (0.5 + 0.5 * Math.sin(t * 2.1)) : 0;
    const breathe = 0.04 * Math.sin(t * 1.1);
    this.sitGlow.setAlpha(0.22 + breathe + pulse + 0.35 * near).setScale((1.1 + 0.6 * near + pulse) / this.Q);
    this.sitFill.setAlpha(0.48 + 0.15 * near);
    this.sitDetail.setAlpha(0.28 + 0.1 * near);
    this.sitFill.setScale(this.baseScale, this.baseScale * (1 + 0.012 * Math.sin(t * 1.5)));
    this.sitDetail.setScale(this.baseScale, this.baseScale * (1 + 0.012 * Math.sin(t * 1.5)));
    this.sitPocket = 70 + 60 * near + 40 * pulse / 0.18;
  }

  private updateSky(dt: number): void {
    const D = this.rig.D;
    this.nightImg.setPosition(D, 0).setDisplaySize(1280, 720).setAlpha(0.42 * this.night.v);
    const reduced = settings.data.reducedMotion;
    for (const s of this.stars) {
      s.alpha += (s.target - s.alpha) * Math.min(1, dt * 0.8);
      const tw = reduced ? 1 : 0.75 + 0.25 * Math.sin(this.sceneTime * 1.6 + s.tw);
      s.img.setPosition(D + s.sx, s.sy).setAlpha(s.alpha * tw);
    }
  }

  private drawFog(): void {
    const v = this.rig.view();
    const rt = this.fogRT;
    rt.setPosition(v.x, v.y).setScale(v.w / RW, v.h / RH);
    this.pin(this.whiteout, v);
    this.whiteout.setAlpha(this.cover.v);
    rt.clear();
    const lift = this.lift.v;
    const dens = Math.min(1, this.fog * (1 - 0.94 * lift) + this.cover.v);
    if (dens < 0.01) return;
    const k = RW / v.w; // fog texels per design px
    const rx = (wx: number) => (wx - v.x) * k;
    const ry = (wy: number) => (wy - v.y) * k;
    rt.stamp('valley:fogv', undefined, 0, 0, { originX: 0, originY: 0, scaleX: RW / 4, scaleY: RH / 64, alpha: dens });
    // drifting banks
    const bankK = (1 - lift) * Math.min(1, this.fog * 1.4);
    if (bankK > 0.01) {
      const mw = 512 * this.Q;
      const mh = 160 * this.Q;
      for (const b of this.banks) {
        const bx = b.x + Math.sin(this.sceneTime * 0.06 + b.ph) * 50;
        if (bx + b.w / 2 < v.x || bx - b.w / 2 > v.x + v.w) continue;
        rt.stamp('common:mist', undefined, rx(bx), ry(b.y), { scaleX: (b.w * k) / mw, scaleY: (b.h * k) / mh, alpha: b.a * bankK, tint: FOG });
      }
    }
    // pockets of clear air: around the traveller, and around the still one
    const cut = 1 - this.cover.v;
    if (cut < 0.01) return;
    const pl = this.player;
    const r = Phaser.Math.Linear(this.pocket, 2400, lift * lift);
    rt.stamp('valley:hole', undefined, rx(pl.x), ry(pl.y - 26), { scaleX: (2.5 * r * k) / 128, scaleY: (1.7 * r * k) / 128, alpha: 0.94 * cut, erase: true });
    if (this.sitter) {
      const s = this.sitter;
      const sr = this.sitPocket;
      rt.stamp('valley:hole', undefined, rx(s.x), ry(s.y - 20), { scaleX: (2.2 * sr * k) / 128, scaleY: (1.8 * sr * k) / 128, alpha: 0.7 * cut, erase: true });
    }
  }

  protected override debugText(): string {
    const live = this.doubles.length;
    return `${super.debugText()}\nfog ${this.fog.toFixed(2)} pocket ${this.pocket.toFixed(0)} lift ${this.lift.v.toFixed(2)} cover ${this.cover.v.toFixed(2)}\ndoubles ${live} loops ${this.loops} hint ${this.hintStage} nearStill ${this.nearStill.toFixed(1)} solved ${this.solved}`;
  }
}
