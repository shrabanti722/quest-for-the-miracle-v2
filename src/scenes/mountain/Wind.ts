/**
 * The mountain wind, made visible:
 *   CloudWisps  thin luminous cloud wisps drifting left across the vista, faster in a gust
 *               (in a parallax plane between the near layer and the ground)
 *   Sprigs      pine-needle sprigs at the tips of the painted windswept pines, fluttering
 *   Streaks     v2.2: dust and fine grit streaking left across the view as a gust gathers and
 *               blows (the telegraph and the gust itself; the scene pushes the traveller)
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

/** Soft horizontal streak (dust carried by the wind), head at the left: made once per game. */
function ensureStreakTexture(scene: Phaser.Scene, Q: number): void {
  if (scene.textures.exists('qm:mtstreak')) return;
  const w = Math.round(150 * Q);
  const h = Math.max(6, Math.round(9 * Q));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.05, 'rgba(255,255,252,1)');
  g.addColorStop(0.4, 'rgba(255,250,242,0.7)');
  g.addColorStop(1, 'rgba(255,244,232,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w / 2, h / 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  scene.textures.addCanvas('qm:mtstreak', c);
}

interface Streak {
  img: Phaser.GameObjects.Image;
  vx: number;
  life: number;
  max: number;
  a: number;
  wob: number;
  fleck: boolean;
  spin: number;
}

const GUST_PETALS = [0xffd6ea, 0xffc4de, 0xffe8f3];

/**
 * Dust and grit streaking left across the view in a gust (in front of the land, behind the HUD).
 * `level` 0..1: the gathering wind (a few) up to the full gust (many). Reduced motion: fewer and slower.
 */
export class Streaks {
  private list: Streak[] = [];
  private acc = 0;

  constructor(
    private scene: Phaser.Scene,
    private Q: number,
    private density = 1,
  ) {
    ensureStreakTexture(scene, Q);
  }

  update(dt: number, level: number, view: { x: number; y: number; w: number; h: number }, aroundY: number, reduced: boolean): void {
    const k = reduced ? 0.3 : 1;
    this.acc += dt * level * level * 26 * this.density * k;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.spawn(level, view, aroundY, reduced);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.life += dt;
      const t = s.life / s.max;
      s.img.x += s.vx * dt;
      s.img.y += Math.sin(s.life * 3 + s.wob) * (s.fleck ? 18 : 5) * dt;
      if (s.spin) s.img.rotation += s.spin * dt;
      const env = Math.min(1, t * 6) * Math.min(1, (1 - t) * 4);
      s.img.setAlpha(s.a * env);
      if (t >= 1 || s.img.x < view.x - 200) {
        s.img.destroy();
        this.list.splice(i, 1);
      }
    }
  }

  private spawn(level: number, view: { x: number; y: number; w: number; h: number }, aroundY: number, reduced: boolean): void {
    const r = Math.random();
    const kind = r < 0.28 ? 'fleck' : r < 0.5 ? 'petal' : r < 0.62 ? 'drift' : 'streak';
    const y = Phaser.Math.Clamp(aroundY - 210 + Math.random() * 300, view.y + 20, view.y + view.h - 20);
    const key = kind === 'fleck' ? 'common:orb' : kind === 'petal' ? 'common:petal' : kind === 'drift' ? 'common:mist' : 'qm:mtstreak';
    const img = this.scene.add
      .image(view.x + view.w + 30 + Math.random() * 140, y, key)
      .setDepth(Math.random() < 0.3 ? 92 : 47.5)
      .setAlpha(0);
    let spin = 0;
    if (kind === 'fleck') img.setScale((0.08 + Math.random() * 0.08) / this.Q).setTint(0xfffaf2);
    else if (kind === 'petal') {
      img.setScale((0.5 + Math.random() * 0.35) / this.Q).setTint(GUST_PETALS[Math.floor(Math.random() * GUST_PETALS.length)]).setRotation(Math.random() * 6);
      spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5) * (reduced ? 0.3 : 1);
    } else if (kind === 'drift') img.setScale((0.5 + Math.random() * 0.4) / this.Q, (0.28 + Math.random() * 0.16) / this.Q).setTint(0xfff4ea);
    else img.setScale((0.6 + Math.random() * 0.8) / this.Q, (0.9 + Math.random() * 0.6) / this.Q).setTint(0xffffff);
    const speed = kind === 'fleck' ? 440 : kind === 'petal' ? 400 : kind === 'drift' ? 520 : 860;
    const vx = -speed * (0.6 + 0.5 * level) * (0.75 + Math.random() * 0.5) * (reduced ? 0.45 : 1);
    const a = kind === 'fleck' || kind === 'petal' ? 0.95 : kind === 'drift' ? 0.3 + Math.random() * 0.14 : 0.55 + Math.random() * 0.3;
    this.list.push({ img, vx, life: 0, max: (view.w + 360) / -vx, a: a * (0.55 + 0.45 * level), wob: Math.random() * 6, fleck: kind !== 'streak', spin });
  }

  destroy(): void {
    this.list.forEach((s) => s.img.destroy());
    this.list = [];
  }
}
