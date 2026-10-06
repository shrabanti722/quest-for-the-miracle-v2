/**
 * The traveller: a small puppet built from SVG frames (idle, walk-1..4, sit,
 * glow) with procedural bob / sway / breathing. Feet are the origin.
 */
import Phaser from 'phaser';

export const TRAVELLER_FRAMES = ['idle', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'sit', 'glow'] as const;
export const travellerKey = (f: string) => `traveller:${f}`;
/** On-screen height of the traveller in design px (GDD: tiny against the world). */
export const TRAVELLER_HEIGHT = 46;
/** Textures are rasterized at this multiple of Q for crispness when the camera zooms in. */
export const SPRITE_OVERSAMPLE = 1.5;

/**
 * Phones (owner, 6 Oct 2026: "the characters are too small"): the traveller, the older traveller and
 * the valley's copies are drawn larger on a small touch screen, on top of the closer phone framing
 * (viewport.m): ×1.5 up to a 430 px short side, easing to ×1 at 640 px (tablets, desktop: ×1).
 * Applied as the scale of each character's container, so glows, shadows and bubbles grow with them.
 * `?cs=<1..2>` overrides it (testing).
 */
export const CHAR_SCALE = charScale();

function charScale(): number {
  if (typeof window === 'undefined') return 1;
  const q = Number(new URLSearchParams(window.location.search).get('cs'));
  if (q >= 1 && q <= 2) return q;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  if (!coarse) return 1;
  const short = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  return 1 + 0.5 * Math.min(1, Math.max(0, (640 - short) / 210));
}

export interface Constraint {
  (x: number, y: number, prevX: number, prevY: number): { x: number; y: number };
}

export class Player extends Phaser.Events.EventEmitter {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing = 1;
  /** how long the traveller has drifted against their facing without input (s) */
  private driftT = 0;
  maxSpeed = 150;
  frozen = false;
  sitting = false;
  /** visual-only vertical offset (e.g. hopping between stepping stones) */
  hop = 0;
  readonly root: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  readonly halo: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private phase = 0;
  private lastStep = 0;
  private time = 0;
  private baseScale: number;
  private glowLevel = 0;
  private Q: number;
  constrain: Constraint = (x, y) => ({ x, y });

  constructor(scene: Phaser.Scene, x: number, y: number, Q: number) {
    super();
    this.x = x;
    this.y = y;
    this.Q = Q;
    // frames are 96 tall in the art's own units, rasterized at 96*Q*SPRITE_OVERSAMPLE px
    this.baseScale = TRAVELLER_HEIGHT / (96 * Q * SPRITE_OVERSAMPLE);
    this.shadow = scene.add.image(0, 0, 'engine:shadow').setScale(0.55 / Q, 0.55 / Q).setAlpha(0.7);
    this.halo = scene.add
      .image(0, -22, 'engine:glowdisc')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setScale(0.3 / Q);
    this.body = scene.add.image(0, 0, travellerKey('idle')).setOrigin(0.5, 92 / 96).setScale(this.baseScale);
    this.glow = scene.add
      .image(0, 0, travellerKey('glow'))
      .setOrigin(0.5, 92 / 96)
      .setScale(this.baseScale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    this.root = scene.add.container(x, y, [this.shadow, this.halo, this.body, this.glow]);
    this.root.setDepth(50).setScale(CHAR_SCALE);
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy);
  }

  setGlow(v: number): void {
    this.glowLevel = v;
  }

  update(dt: number, move: { x: number; y: number }): void {
    this.time += dt;
    const ix = this.frozen ? 0 : move.x;
    const iy = this.frozen ? 0 : move.y;
    // gentle acceleration; vertical movement is slower (shallow band)
    const tx = ix * this.maxSpeed;
    const ty = iy * this.maxSpeed * 0.5;
    const k = 1 - Math.exp(-dt * (ix || iy ? 7 : 9));
    this.vx += (tx - this.vx) * k;
    this.vy += (ty - this.vy) * k;
    if (!ix && Math.abs(this.vx) < 1.5) this.vx = 0;
    if (!iy && Math.abs(this.vy) < 1.5) this.vy = 0;

    const px = this.x;
    const py = this.y;
    const c = this.constrain(this.x + this.vx * dt, this.y + this.vy * dt, px, py);
    // adopt the constrained velocity so pushing into a wall reads as stillness
    if (dt > 0) {
      this.vx = (c.x - px) / dt;
      this.vy = (c.y - py) / dt;
    }
    this.x = c.x;
    this.y = c.y;
    // Facing follows the walking intent, not the velocity: a gust pushing the traveller back while
    // they walk into it must not flip them every frame. Without input, a sustained drift turns them.
    if (Math.abs(ix) > 0.15) {
      this.facing = Math.sign(ix);
      this.driftT = 0;
    } else if (Math.abs(this.vx) > 30 && Math.sign(this.vx) !== this.facing) {
      this.driftT += dt;
      if (this.driftT > 0.25) this.facing = Math.sign(this.vx);
    } else this.driftT = 0;
    if (this.speed > 6) this.sitting = false;

    // walk cycle
    const sp = this.speed;
    let frame = 'idle';
    let bob = 0;
    let rot = 0;
    let breathe = 1;
    if (sp > 6) {
      this.phase += (sp * dt) / 44; // one full cycle every ~44 px
      const f = Math.floor(this.phase * 4) % 4;
      frame = `walk-${f + 1}`;
      bob = -Math.abs(Math.sin(this.phase * Math.PI * 2)) * 1.6;
      rot = (this.vx / this.maxSpeed) * 0.05 + Math.sin(this.phase * Math.PI * 2) * 0.025;
      const step = Math.floor(this.phase * 2);
      if (step !== this.lastStep) {
        this.lastStep = step;
        this.emit('step', Math.min(1, sp / this.maxSpeed));
      }
    } else {
      frame = this.sitting ? 'sit' : 'idle';
      breathe = 1 + Math.sin(this.time * 1.7) * 0.012;
      rot = Math.sin(this.time * 0.8) * 0.01;
    }
    this.body.setTexture(travellerKey(frame));
    this.body.setFlipX(this.facing < 0);
    this.body.setScale(this.baseScale, this.baseScale * breathe);
    this.body.y = bob - this.hop;
    this.body.rotation = rot;
    this.glow.setTexture(travellerKey('glow'));
    this.glow.setFlipX(this.facing < 0);
    this.glow.y = bob - this.hop;
    this.halo.y = -22 - this.hop;
    this.shadow.setAlpha(0.7 - Math.min(0.4, this.hop / 40));
    this.glow.setScale(this.baseScale * (1 + this.glowLevel * 0.15 + Math.sin(this.time * 1.3) * 0.03 * this.glowLevel));
    this.glow.setAlpha(this.glowLevel);
    this.halo.setAlpha(this.glowLevel * 0.55);
    this.halo.setScale((0.3 + this.glowLevel * 0.45) / this.Q);
    this.root.setPosition(this.x, this.y);
    this.root.setDepth(50 + (this.y - 540) / 1000);
  }

  /** Mirror of the current frame, for reflections. */
  get textureKey(): string {
    return this.body.texture.key;
  }
}
