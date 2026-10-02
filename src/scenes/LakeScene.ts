/**
 * Lake of Reflections — settle the water. (v1 scene, minimally converted in v2
 * Phase 1: the reveal is the Discovery 'lake-settle'; the lake agent reworks it.)
 *
 * The path ends at the shore. Movement disturbs the water (ripples at the
 * feet); the reflection (sky/far/mid flipped into the water band under a
 * ripple PostFX) is unreadable while disturbed and sharpens as it settles.
 * After ≥ 4 s of stillness on the shore, stars appear *in the reflection*
 * forming a line, then stepping stones surface with a glow. Cross to the exit.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { VISTA_ZOOM } from '../core/CameraRig';
import { Discovery } from '../core/Discovery';
import { HintEscalation } from '../core/Interactables';
import { SPRITE_OVERSAMPLE } from '../core/Player';
import { RipplePipeline } from '../core/RipplePipeline';
import { services } from '../core/services';
import { WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { LAKE_TEXT } from '../data/text/lake';
import type { LakePoints, Pt } from '../data/worlds';

interface Stone {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  y: number;
}

interface ReflStar {
  x: number;
  y: number;
  alpha: number;
  target: number;
  scale: number;
  tw: number;
}

export class LakeScene extends WorldScene {
  readonly world = 'lake' as const;
  readonly soundscape = 'lake' as const;
  override readonly stillThreshold = 4;

  private P!: LakePoints;
  private waterTop = 470;
  private axis = 470;
  private farBank = 2500;
  private rt!: Phaser.GameObjects.RenderTexture;
  private stamp!: Phaser.GameObjects.Image;
  private ripple: RipplePipeline | null = null;
  private sunrays!: Phaser.GameObjects.Image;
  private stones: Stone[] = [];
  private stars: ReflStar[] = [];
  private disturbance = 0.4;
  private rippleTimer = 0;
  private ambientRippleTimer = 0;
  private stonesUp = false;
  private revealStarted = false;
  private calmedCaption = false;
  private wasAgitated = false;
  private hints!: HintEscalation;
  private hintStage = 0;
  private hopAir = false;

  constructor() {
    super('Lake');
  }

  override init(data: object): void {
    super.init(data);
    this.stones = [];
    this.stars = [];
    this.disturbance = 0.4;
    this.stonesUp = false;
    this.revealStarted = false;
    this.calmedCaption = false;
    this.wasAgitated = false;
    this.hintStage = 0;
    this.ripple = null;
  }

  protected setup(): void {
    this.P = this.layout.points as unknown as LakePoints;
    const P = this.P;
    this.waterTop = P.waterTop;
    this.axis = P.reflectionAxisY ?? P.waterTop;
    const last = P.stones[P.stones.length - 1];
    this.farBank = (last?.x ?? P.shore.x1 + 800) + 90;
    this.vistaAllowed = true;

    if (P.npc) this.addNpc(P.npc.x, P.npc.y, LAKE_TEXT.npc);
    this.particles.wind = 16;
    this.particles.setPetals(14);
    this.particles.fireflies(this.farBank + 200, 520, 5, 160, false, 38);

    // golden light
    this.sunrays = this.add.image(0, 0, 'common:sunrays').setOrigin(0, 0).setDepth(105).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.28);

    // reflection render texture covering the water band of the design window
    const Q = this.Q;
    const h = Math.max(8, 720 - this.waterTop);
    this.rt = this.add.renderTexture(0, this.waterTop, Math.ceil(1280 * Q), Math.ceil(h * Q)).setOrigin(0, 0).setScale(1 / Q).setDepth(36).setAlpha(0.62);
    this.stamp = this.make.image({ x: 0, y: 0, key: '__WHITE', add: false }).setOrigin(0, 0);
    if (this.game.renderer.type === Phaser.WEBGL) {
      this.rt.setPostPipeline(RipplePipeline);
      const pp = this.rt.getPostPipeline(RipplePipeline);
      this.ripple = (Array.isArray(pp) ? pp[0] : pp) as RipplePipeline;
    }

    // reflected star line: one star above each stone, in the water's sky
    P.stones.forEach((s, i) => {
      const f = i / Math.max(1, P.stones.length - 1);
      this.stars.push({ x: s.x, y: this.waterTop + 24 + f * 22 + Math.sin(i * 1.7) * 6, alpha: 0, target: 0, scale: 1.5 + (i % 3) * 0.3, tw: Math.random() * 6 });
    });

    // stepping stones (sunken until revealed)
    const ss = 1.25 / (Q * SPRITE_OVERSAMPLE);
    P.stones.forEach((p: Pt, i) => {
      const glow = this.add
        .image(p.x, p.y - 4, 'common:orb')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xfff1cc)
        .setScale(1.7 / Q, 0.6 / Q)
        .setAlpha(0)
        .setDepth(41);
      const img = this.add
        .image(p.x, this.stonesUp ? p.y : p.y + 16, 'common:stone')
        .setOrigin(0.5, 0.55)
        .setScale(ss)
        .setDepth(42 + i * 0.001)
        .setAlpha(this.stonesUp ? 1 : 0);
      this.stones.push({ img, glow, x: p.x, y: p.y });
    });
    this.exitOpen = true;

    new Discovery(this, {
      id: 'lake-settle',
      zone: { x0: P.shore.x0, x1: P.shore.x1 + 30 },
      verb: LINES.verbs.sit,
      verbAt: { x: (P.shore.x0 + P.shore.x1) / 2 + 60, y: this.bandMid(P.shore.x1), r: 170 },
      name: LAKE_TEXT.shoreName,
      hint: LAKE_TEXT.hint,
      onStart: (how) => {
        if (how !== 'still') this.player.sitting = true;
        return this.revealPath();
      },
      restore: () => {
        this.stonesUp = true;
        this.revealStarted = true;
        this.calmedCaption = true;
        this.stones.forEach((st) => st.img.setPosition(st.x, st.y).setAlpha(1));
        this.stars.forEach((s) => (s.target = s.alpha = 0.9));
      },
    });

    // world cues only (the text hint and Show the way come from the Discovery)
    this.hints = new HintEscalation(
      (stage) => (this.hintStage = stage),
      () => (this.hintStage = 0),
    );
  }

  private stoneY(x: number): number {
    const S = this.P.stones;
    if (!S.length) return 590;
    if (x <= S[0].x) return S[0].y;
    for (let i = 0; i < S.length - 1; i++) {
      if (x <= S[i + 1].x) {
        const f = (x - S[i].x) / (S[i + 1].x - S[i].x);
        return S[i].y + (S[i + 1].y - S[i].y) * f;
      }
    }
    return S[S.length - 1].y;
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    const x1 = this.P.shore.x1;
    if (!this.stonesUp) {
      if (c.x > x1) c.x = Math.max(Math.min(px, x1), Math.min(c.x, x1));
      return c;
    }
    // over the water only the stone line is walkable; the band narrows toward it
    const S = this.P.stones;
    const start = (S[0]?.x ?? x1) - 90;
    const end = this.farBank - 40;
    if (c.x > start - 80 && c.x < end + 60) {
      const sy = this.stoneY(c.x);
      const k = c.x < start ? (c.x - (start - 80)) / 80 : c.x > end ? 1 - (c.x - end) / 60 : 1;
      const halfBand = Phaser.Math.Linear(45, 7, Phaser.Math.Clamp(k, 0, 1));
      c.y = Phaser.Math.Clamp(c.y, sy - halfBand, sy + halfBand);
    }
    return c;
  }

  protected material(x: number): Material {
    const P = this.P;
    if (x < P.shore.x0) return 'dirt';
    if (x <= P.shore.x1 + 20) return x > P.shore.x0 + 160 ? 'water' : 'sand';
    if (x < this.farBank - 30) return 'stone';
    return 'grass';
  }

  private get onShore(): boolean {
    return this.player.x >= this.P.shore.x0 && this.player.x <= this.P.shore.x1 + 30;
  }

  private get nearWater(): boolean {
    return this.player.x > this.P.shore.x0 - 160 && this.player.x < this.farBank + 60;
  }

  /** The reveal (Discovery onStart): stars within a second, stones after; resolves when crossable. */
  private revealPath(): Promise<void> {
    this.revealStarted = true;
    this.disturbance = Math.min(this.disturbance, 0.3);
    services.overlay.hint(null);
    this.time.delayedCall(400, () => this.motif('soft', this.player.x + 300));
    this.rig.targetZ = VISTA_ZOOM;
    if (!this.calmedCaption) {
      this.calmedCaption = true;
      services.overlay.caption(LAKE_TEXT.capWaterStill);
    }
    const n = this.stars.length;
    this.stars.forEach((s, i) =>
      this.time.delayedCall(i * 480, () => {
        s.target = 0.95;
        audio.trailBell(Phaser.Math.Clamp((s.x - this.player.x) / 800, -1, 1), 0.02);
      }),
    );
    const t0 = n * 480 + 900;
    this.stones.forEach((st, i) =>
      this.time.delayedCall(t0 + i * 420, () => {
        this.tweens.add({ targets: st.img, y: st.y, alpha: 1, duration: 1800, ease: 'Sine.easeOut' });
        this.tweens.add({ targets: st.glow, alpha: 0.85, duration: 700, yoyo: true, hold: 900, ease: 'Sine.easeInOut' });
        this.spawnRipple(st.x, st.y + 4, 1.6, 0.7);
        audio.stone(i, Phaser.Math.Clamp((st.x - this.player.x) / 800, -1, 1));
      }),
    );
    const total = t0 + this.stones.length * 420 + 600;
    this.time.delayedCall(total, () => {
      this.stonesUp = true;
      services.overlay.caption(LAKE_TEXT.capStones);
      void services.overlay.clue(LAKE_TEXT.clue);
    });
    return new Promise((r) => this.time.delayedCall(total + 50, r));
  }

  private spawnRipple(x: number, y: number, maxScale = 1.3, alpha = 0.55): void {
    const r = this.add
      .image(x, y, 'common:ripple')
      .setDepth(46)
      .setAlpha(alpha)
      .setScale(0.25 / this.Q)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: r, scale: maxScale / this.Q, alpha: 0, duration: 1700, ease: 'Sine.easeOut', onComplete: () => r.destroy() });
  }

  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const sp = this.player.speed / this.player.maxSpeed;
    const moving = this.player.speed > 6;
    if (moving) this.disturbance = Math.min(1.2, this.disturbance + dt * sp * (this.nearWater ? 0.9 : 0.22));
    else this.disturbance = Math.max(0, this.disturbance - dt * 0.3);
    if (this.disturbance > 0.5 && this.onShore) this.wasAgitated = true;
    if (this.wasAgitated && !this.calmedCaption && this.disturbance < 0.08 && this.onShore) {
      this.calmedCaption = true;
      services.overlay.caption(LAKE_TEXT.capWaterStill);
    }
    audio.setWaterAgitation(Math.min(1, this.disturbance));
    this.hints.update(dt, this.onShore, this.revealStarted);

    // ripples at the feet when wading or on the stones
    const wading = this.player.x > P.shore.x0 + 140 && this.player.x < this.farBank - 20;
    if (moving && wading) {
      this.rippleTimer -= dt;
      if (this.rippleTimer <= 0) {
        this.rippleTimer = 0.26;
        this.spawnRipple(this.player.x - this.player.facing * 6, this.player.y + 2, 1.2, 0.5);
      }
    }
    // the surface keeps shivering while disturbed
    this.ambientRippleTimer -= dt;
    if (this.ambientRippleTimer <= 0) {
      this.ambientRippleTimer = 0.9 - Math.min(0.6, this.disturbance * 0.5);
      if (this.disturbance > 0.2) {
        const v = this.rig.view();
        const x0 = Math.max(v.x, P.shore.x1 + 20);
        const x1 = Math.min(v.x + v.w, this.farBank - 40);
        if (x1 > x0) this.spawnRipple(x0 + Math.random() * (x1 - x0), this.waterTop + 30 + Math.random() * (700 - this.waterTop - 30), 1 + Math.random(), 0.25 + this.disturbance * 0.25);
      }
    }

    // stronger world cue (12 s): stars flicker in the reflection whenever it calms
    for (const s of this.stars) {
      if (!this.revealStarted) s.target = this.hintStage >= 2 && this.disturbance < 0.35 ? 0.35 * Math.max(0, Math.sin(this.sceneTime * 1.3 + s.tw)) : 0;
      s.alpha += (s.target - s.alpha) * Math.min(1, dt * 1.5);
    }

    this.updateHop(dt);
    this.pin(this.sunrays, this.rig.view());
    this.drawReflection();
  }

  /** Hop between stepping stones; never come to rest over open water. */
  private updateHop(dt: number): void {
    const pl = this.player;
    pl.hop = 0;
    if (!this.stonesUp) return;
    const P = this.P;
    const pts = [P.shore.x1 - 10, ...P.stones.map((s) => s.x), this.farBank];
    const x = pl.x;
    if (x <= pts[0] || x >= pts[pts.length - 1]) return;
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1]) i++;
    const a = pts[i];
    const b = pts[i + 1];
    const land = 28; // half-width of a stone's footing
    const span = Math.max(1, b - a - land * 2);
    const f = Phaser.Math.Clamp((x - a - land) / span, 0, 1);
    const gap = b - a;
    pl.hop = Math.sin(f * Math.PI) * Math.min(18, gap * 0.08);
    // landing ripple + tap
    const wasAir = this.hopAir;
    this.hopAir = f > 0 && f < 1;
    if (wasAir && !this.hopAir) {
      const sx = f >= 1 ? b : a;
      this.spawnRipple(sx, this.stoneY(sx) + 4, 1.3, 0.5);
    }
    // settle onto the nearest stone if the traveller stops mid-hop
    if (!this.inputState.active && this.hopAir) {
      const target = f < 0.5 ? a + land - 2 : b - land + 2;
      pl.x += (target - pl.x) * Math.min(1, dt * 5);
    }
  }

  private drawReflection(): void {
    const Q = this.Q;
    const D = this.rig.D;
    const rt = this.rt;
    rt.x = D;
    rt.clear();
    rt.beginDraw();
    const stamp = this.stamp;
    stamp.setFlipY(true);
    for (const key of ['sky', 'far', 'mid']) {
      const layer = this.parallax.get(key);
      if (!layer) continue;
      const h = layer.def.height ?? 720;
      const y = (2 * this.axis - h - this.waterTop) * Q;
      for (const img of layer.images) {
        const left = layer.container.x + img.x - D;
        const w = img.displayWidth;
        if (left > 1280 || left + w < 0) continue;
        stamp.setTexture(img.texture.key);
        stamp.setScale(img.scaleX * Q, img.scaleY * Q);
        rt.batchDraw(stamp, left * Q, y);
      }
    }
    // stars live *in* the reflection, so they ripple with it
    stamp.setFlipY(false);
    stamp.setBlendMode(Phaser.BlendModes.ADD);
    for (const s of this.stars) {
      if (s.alpha < 0.01) continue;
      const tw = 0.8 + 0.2 * Math.sin(this.sceneTime * 2 + s.tw);
      // soft halo, then the star itself (texture sizes: orb 64, star 16 design px)
      stamp.setTexture('common:orb');
      stamp.setAlpha(s.alpha * tw * 0.35);
      stamp.setScale(0.55 * s.scale / 1.5);
      const hr = 32 * 0.55 * s.scale / 1.5;
      rt.batchDraw(stamp, (s.x - D - hr) * Q, (s.y - this.waterTop - hr) * Q);
      stamp.setTexture('common:star');
      stamp.setAlpha(s.alpha * tw);
      stamp.setScale(s.scale);
      rt.batchDraw(stamp, (s.x - D - 8 * s.scale) * Q, (s.y - this.waterTop - 8 * s.scale) * Q);
    }
    stamp.setAlpha(1);
    stamp.setBlendMode(Phaser.BlendModes.NORMAL);
    rt.endDraw();

    // readability follows the water: sharper and a little brighter as it settles
    const calm = 1 - Math.min(1, this.disturbance);
    rt.setAlpha(0.45 + 0.3 * calm);
    if (this.ripple) {
      this.ripple.strength = Math.min(1.2, this.disturbance * 1.1);
      const top = (360 + (this.waterTop - this.rig.cy) * this.rig.z) / 720;
      const bottom = (360 + (720 - this.rig.cy) * this.rig.z) / 720;
      this.ripple.top = top;
      this.ripple.bottom = bottom;
    }
  }

  protected override debugText(): string {
    return `${super.debugText()}\ndisturbance ${this.disturbance.toFixed(2)}  shore ${this.onShore}  stones ${this.stonesUp}`;
  }
}
