/**
 * Small engine-side details of the Mountain of Echoes:
 *   Tufts          grass tufts along the trail edges that bend with the wind (foliage)
 *   LongShadow     the traveller's long low-sun shadow (cool violet), falling left, away from the sun
 *   Threads        a faint glow over the sparse cyan mineral threads painted in the rocks
 */
import Phaser from 'phaser';
import type { Player } from '../../core/Player';

// alpine grass in cosmic day: fresh, lit greens with a warm tip now and then
const BLADE_COLS = [0x9ad27a, 0x5eae68, 0x3f8460, 0xd8eea0];

/** [x, y, scale, side(0 back / 1 front)] */
export type TuftDef = [number, number, number, number];

export class Tufts {
  /** tufts right of `x` are drawn at alpha `a` (the summit's far side, while cloud hides it) */
  beyond = { x: Infinity, a: 1 };
  private back: Phaser.GameObjects.Graphics;
  private front: Phaser.GameObjects.Graphics;
  private list: { x: number; y: number; s: number; blades: { dx: number; h: number; c: number; ph: number }[]; front: boolean }[];

  constructor(scene: Phaser.Scene, defs: TuftDef[]) {
    this.back = scene.add.graphics().setDepth(44.5);
    this.front = scene.add.graphics().setDepth(51.5);
    this.list = defs.map(([x, y, s, side], i) => {
      const n = 4 + (i % 3);
      const blades = [];
      for (let k = 0; k < n; k++) {
        const r = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
        const fr = r - Math.floor(r);
        blades.push({ dx: (k - (n - 1) / 2) * 2.2 + (fr - 0.5) * 2, h: (7 + fr * 6) * s, c: BLADE_COLS[(i + k) % BLADE_COLS.length], ph: fr * 6 });
      }
      return { x, y, s, blades, front: side === 1 };
    });
  }

  /** wind 0..1; t scene time */
  draw(t: number, wind: number, view: { x: number; w: number }): void {
    this.back.clear();
    this.front.clear();
    for (const tf of this.list) {
      if (tf.x < view.x - 30 || tf.x > view.x + view.w + 30) continue;
      const fade = tf.x > this.beyond.x ? this.beyond.a : 1;
      if (fade < 0.02) continue;
      const g = tf.front ? this.front : this.back;
      for (const b of tf.blades) {
        const sway = Math.sin(t * (1.6 + wind * 4) + tf.x * 0.04 + b.ph) * (0.08 + 0.22 * wind);
        const lean = -(0.12 + 0.75 * wind) + sway; // downwind = left
        const x0 = tf.x + b.dx;
        const y0 = tf.y;
        const mx = x0 + lean * b.h * 0.35;
        const my = y0 - b.h * 0.55;
        const tx = x0 + lean * b.h;
        const ty = y0 - b.h * Math.cos(Math.min(1.2, Math.abs(lean)) * 0.8);
        g.lineStyle(1.3, b.c, 0.95 * fade);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(mx, my);
        g.lineTo(tx, ty);
        g.strokePath();
      }
    }
  }
}

export class LongShadow {
  readonly img: Phaser.GameObjects.Image;
  /** 0..1 extra depth (the reveal deepens it a little) */
  boost = 0;
  private base: number;

  constructor(scene: Phaser.Scene, private player: Player, baseScale: number) {
    this.base = baseScale;
    this.img = scene.add
      .image(player.x, player.y, player.textureKey)
      .setOrigin(0.5, 92 / 96)
      .setTint(0x2e2a62)
      .setAlpha(0.26)
      .setDepth(49.6);
  }

  /** dropLeft: how much the ground falls per px going left (positive = lower on the left). */
  update(dropLeft: number): void {
    const p = this.player;
    const phi = Math.atan(Phaser.Math.Clamp(dropLeft, -0.6, 0.6));
    this.img
      .setTexture(p.textureKey)
      .setFlipX(p.facing < 0)
      .setPosition(p.x, p.y + 1)
      .setRotation(-Math.PI / 2 - phi)
      .setScale(this.base * (0.34 + 0.04 * this.boost), this.base * (1.45 + 0.35 * this.boost))
      .setAlpha(0.28 + 0.1 * this.boost);
  }
}

export class Threads {
  /** 0..1 extra brightness (reveal) */
  boost = 0;
  private g: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor(scene: Phaser.Scene, lines: [number, number][][]) {
    this.g = scene.add.graphics().setDepth(41).setBlendMode(Phaser.BlendModes.ADD);
    for (const pts of lines) {
      if (pts.length < 2) continue;
      for (const [w, a] of [
        [5, 0.1],
        [2.2, 0.28],
        [1, 0.6],
      ] as [number, number][]) {
        this.g.lineStyle(w, 0x8fe9ff, a);
        this.g.beginPath();
        this.g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i][0], pts[i][1]);
        this.g.strokePath();
      }
    }
  }

  update(dt: number, reduced: boolean): void {
    this.t += dt;
    const breathe = reduced ? 0 : 0.12 * Math.sin(this.t * 0.7);
    this.g.setAlpha(Phaser.Math.Clamp(0.42 + breathe + 0.58 * this.boost, 0, 1));
  }
}
