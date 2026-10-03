/**
 * The mountain wind, made visible (cosmetic only; it never moves the traveller):
 *   CloudWisps  thin luminous cloud wisps drifting left across the vista, faster in a gust
 *               (in a parallax plane between the near layer and the ground)
 *   Sprigs      pine-needle sprigs at the tips of the painted windswept pines, fluttering
 */
import Phaser from 'phaser';

export class CloudWisps {
  private list: { img: Phaser.GameObjects.Image; lx: number; ly: number; v: number; a: number; ph: number }[] = [];
  /** wrap span (layer px) */
  private span = 2000;

  constructor(
    scene: Phaser.Scene,
    Q: number,
    n: number,
    private sf = 0.55,
    depth = 35,
  ) {
    for (let i = 0; i < n; i++) {
      const img = scene.add
        .image(0, 0, 'common:mist')
        .setDepth(depth)
        .setTint(i % 3 === 0 ? 0xfff2e6 : 0xffe8e0)
        .setScale((1.1 + Math.random() * 1.2) / Q, (0.34 + Math.random() * 0.3) / Q)
        .setAlpha(0);
      this.list.push({
        img,
        lx: (i / n) * this.span - 300 + Math.random() * 120,
        ly: 388 + Math.random() * 190,
        v: 0.7 + Math.random() * 0.6,
        a: 0.14 + Math.random() * 0.16,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  /** D: the design window's left edge; wind 0..1 */
  update(dt: number, t: number, D: number, wind: number, reduced: boolean): void {
    const speed = (8 + 64 * wind) * (reduced ? 0.25 : 1);
    for (const w of this.list) {
      w.lx -= speed * w.v * dt;
      let sx = w.lx - D * this.sf;
      if (sx < -420) w.lx += this.span;
      else if (sx > this.span - 420) w.lx -= this.span;
      sx = w.lx - D * this.sf;
      // fade near the wrap edges so nothing pops
      const edge = Phaser.Math.Clamp((sx + 420) / 260, 0, 1) * Phaser.Math.Clamp((this.span - 420 - sx) / 260, 0, 1);
      const breathe = reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 0.4 + w.ph);
      w.img.setPosition(D + sx, w.ly + (reduced ? 0 : Math.sin(t * 0.3 + w.ph) * 4)).setAlpha(w.a * edge * breathe);
    }
  }
}

/** [x, y, scale]: the left tip of a pine's needle tier (world px) */
export type SprigDef = [number, number, number];

const NEEDLES = [0x2a6b5e, 0x3e9473, 0x7cc688];

export class Sprigs {
  private g: Phaser.GameObjects.Graphics;
  private list: { x: number; y: number; s: number; n: { a: number; l: number; c: number; ph: number }[] }[];

  constructor(scene: Phaser.Scene, defs: SprigDef[], depth = 44.6) {
    this.g = scene.add.graphics().setDepth(depth);
    this.list = defs.map(([x, y, s], i) => {
      const n = [];
      for (let k = 0; k < 7; k++) {
        const r = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
        const fr = r - Math.floor(r);
        n.push({ a: -0.55 + (k / 6) * 1.1 + (fr - 0.5) * 0.2, l: (7 + fr * 7) * s, c: NEEDLES[(k + i) % 3], ph: fr * 6 });
      }
      return { x, y, s, n };
    });
  }

  /** wind 0..1 */
  draw(t: number, wind: number, view: { x: number; w: number }, reduced: boolean): void {
    const g = this.g;
    g.clear();
    for (const sp of this.list) {
      if (sp.x < view.x - 40 || sp.x > view.x + view.w + 40) continue;
      for (const nd of sp.n) {
        const flutter = reduced ? 0 : Math.sin(t * (2 + wind * 9) + sp.x * 0.05 + nd.ph) * (0.05 + 0.3 * wind);
        // pointing left (downwind), pressed flatter in a gust
        const a = Math.PI + nd.a * (1 - 0.45 * wind) + flutter + 0.12 * wind;
        const x1 = sp.x + Math.cos(a) * nd.l;
        const y1 = sp.y + Math.sin(a) * nd.l * 0.8;
        g.lineStyle(1.4, nd.c, 0.95);
        g.beginPath();
        g.moveTo(sp.x + 3, sp.y);
        g.lineTo(x1, y1);
        g.strokePath();
      }
    }
  }
}
