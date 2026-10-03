/**
 * Petals on the mountain wind (v2.1: they replace v2's cloth ribbons; nothing built).
 *
 * A few flowering shrubs along the trail shed petals that stream left with the wind and
 * lift with each gust; they never touch the traveller. At the top of the descent a small
 * blossom tree does the same, until the summit is understood: then its petals swing round
 * against the wind, turn warm and luminous and flow down the trail toward the valley along
 * a faint wisp of warm light (`turn` 0 → 1). They keep flowing: the descent marker.
 */
import Phaser from 'phaser';

export interface PetalSource {
  x: number;
  y: number;
  /** crown radius (design px) */
  r: number;
}

interface Petal {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  spin: number;
  ph: number;
  size: number;
  /** follows the descent (the guide stream) */
  guide: boolean;
  /** arc length along the descent */
  s: number;
  /** lateral drift amplitude around the descent */
  off: number;
  speed: number;
  on: boolean;
}

const PINKS = [0xffd6ea, 0xffc4de, 0xffe8f3, 0xfff2f7];
const WARM = 0xfff0cc;

export class Petals {
  /** wind lift (the scene's windLift, ~0.2 calm .. ~1.2 in a gust) */
  wind = 0.3;
  /** 0 = streaming with the wind, 1 = flowing down toward the valley (the guide tree only) */
  turn = 0;
  private all: Petal[] = [];
  private acc: number[];
  private guideAcc = 0;
  private path: { x: number; y: number; s: number }[] = [];
  private len = 0;
  private wisp: Phaser.GameObjects.Graphics;
  private wispDrawn = -1;
  private t = 0;

  constructor(
    private scene: Phaser.Scene,
    private Q: number,
    private sources: PetalSource[],
    private guideSrc: PetalSource,
    descent: { x: number; y: number }[],
    private depth = 44.3,
  ) {
    this.acc = sources.map(() => Math.random());
    let s = 0;
    descent.forEach((p, i) => {
      if (i > 0) s += Math.hypot(p.x - descent[i - 1].x, p.y - descent[i - 1].y);
      this.path.push({ x: p.x, y: p.y, s });
    });
    this.len = s;
    this.wisp = scene.add.graphics().setDepth(49.4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
  }

  /** point and unit direction on the descent at arc length s */
  private at(s: number): { x: number; y: number; dx: number; dy: number } {
    const P = this.path;
    if (P.length < 2) return { x: this.guideSrc.x, y: this.guideSrc.y, dx: 1, dy: 0 };
    const c = Phaser.Math.Clamp(s, 0, this.len);
    let i = 0;
    while (i < P.length - 2 && P[i + 1].s < c) i++;
    const a = P[i];
    const b = P[i + 1];
    const seg = Math.max(1e-3, b.s - a.s);
    const u = (c - a.s) / seg;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, dx: (b.x - a.x) / seg, dy: (b.y - a.y) / seg };
  }

  private take(): Petal {
    let p = this.all.find((q) => !q.on);
    if (!p) {
      const img = this.scene.add.image(0, 0, 'common:petal').setDepth(this.depth);
      const glow = this.scene.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(WARM).setDepth(this.depth - 0.01);
      p = { img, glow, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, spin: 0, ph: 0, size: 1, guide: false, s: 0, off: 0, speed: 0, on: false };
      this.all.push(p);
    }
    p.on = true;
    p.age = 0;
    p.spin = (Math.random() - 0.5) * 2;
    p.ph = Math.random() * Math.PI * 2;
    return p;
  }

  private emitWind(src: PetalSource, w: number): void {
    const p = this.take();
    const a = Math.random() * Math.PI * 2;
    p.guide = false;
    p.x = src.x + Math.cos(a) * src.r * 0.8;
    p.y = src.y + Math.sin(a) * src.r * 0.45;
    p.vx = -(30 + 170 * w) * (0.7 + Math.random() * 0.6);
    p.vy = -10 - 30 * w * Math.random();
    p.life = 2.6 + Math.random() * 2.4;
    p.size = 0.5 + Math.random() * 0.4;
    p.img.setTint(PINKS[Math.floor(Math.random() * PINKS.length)]).setDepth(this.depth).setBlendMode(Phaser.BlendModes.NORMAL);
    p.glow.setVisible(false);
  }

  private emitGuide(reduced: boolean): void {
    const p = this.take();
    p.guide = true;
    p.s = Math.random() * 14;
    p.off = 6 + Math.random() * 14;
    p.speed = (reduced ? 26 : 52) * (0.8 + Math.random() * 0.45);
    p.life = 999;
    p.size = 0.55 + Math.random() * 0.35;
    p.img.setTint(WARM).setDepth(49.5).setBlendMode(Phaser.BlendModes.NORMAL);
    p.glow.setVisible(Math.random() < 0.55).setDepth(49.45);
    const s = this.at(p.s);
    p.x = s.x;
    p.y = s.y;
  }

  /** The warm wisp along the descent, drawn as far as the turn has reached. */
  private drawWisp(k: number): void {
    const g = this.wisp;
    g.clear();
    if (k <= 0.01) return;
    const end = this.len * k;
    for (const [w, a] of [
      [16, 0.05],
      [6, 0.12],
      [1.6, 0.35],
    ] as [number, number][]) {
      g.lineStyle(w, 0xffe6b8, a);
      g.beginPath();
      const p0 = this.at(0);
      g.moveTo(p0.x, p0.y);
      for (let s = 10; s <= end; s += 10) {
        const q = this.at(s);
        g.lineTo(q.x, q.y + Math.sin(s / 38) * 4);
      }
      g.strokePath();
    }
    this.wispDrawn = k;
  }

  update(dt: number, view: { x: number; y: number; w: number; h: number }, reduced: boolean): void {
    this.t += dt;
    const w = Phaser.Math.Clamp((this.wind - 0.2) / 0.9, 0, 1);
    const slow = reduced ? 0.4 : 1;
    const near = (s: PetalSource) => s.x > view.x - 260 && s.x < view.x + view.w + 360;
    // ordinary shrubs: a trickle in calm air, a flurry in a gust
    this.sources.forEach((src, i) => {
      if (!near(src)) return;
      this.acc[i] += dt * (0.3 + 3.2 * w * w) * slow;
      while (this.acc[i] >= 1) {
        this.acc[i] -= 1;
        this.emitWind(src, w);
      }
    });
    // the guide tree: with the wind until it turns, then down toward the valley
    if (near(this.guideSrc) || this.turn > 0) {
      const toWind = (1 - this.turn) * (0.3 + 3.2 * w * w);
      const toPath = this.turn * (reduced ? 1.4 : 3.2);
      this.guideAcc += dt * (toWind + toPath) * (this.turn > 0 ? 1 : slow);
      while (this.guideAcc >= 1) {
        this.guideAcc -= 1;
        if (Math.random() < this.turn) this.emitGuide(reduced);
        else if (near(this.guideSrc)) this.emitWind(this.guideSrc, w);
      }
    }
    if (Math.abs(this.turn - this.wispDrawn) > 0.01) this.drawWisp(this.turn);
    this.wisp.setAlpha(this.turn * (reduced ? 0.85 : 0.75 + 0.25 * Math.sin(this.t * 0.9)));

    for (const p of this.all) {
      if (!p.on) continue;
      p.age += dt;
      let a: number;
      if (p.guide) {
        p.s += p.speed * dt;
        const q = this.at(p.s);
        const sway = Math.sin(this.t * 1.3 + p.ph) * p.off * (reduced ? 0.4 : 1);
        p.x = q.x - q.dy * sway;
        p.y = q.y + q.dx * sway + Math.sin(this.t * 2.1 + p.ph * 2) * 3;
        const u = p.s / Math.max(1, this.len);
        a = Math.min(1, p.age / 0.6) * (1 - Phaser.Math.Clamp((u - 0.8) / 0.2, 0, 1)) * 0.95;
        if (p.s >= this.len) p.on = false;
      } else {
        // carried left; lifts with the gust, then drifts down
        p.vx += (-(30 + 170 * w) - p.vx) * Math.min(1, dt * 0.9);
        p.vy += (16 - 34 * w - p.vy) * Math.min(1, dt * 0.7);
        const sway = Math.sin(p.age * 3.2 + p.ph) * 18;
        p.x += (p.vx + sway) * dt * slow;
        p.y += p.vy * dt * slow;
        a = Math.min(1, p.age / 0.3) * Phaser.Math.Clamp((p.life - p.age) / 1.0, 0, 1) * 0.92;
        if (p.age >= p.life) p.on = false;
      }
      const flip = 0.5 + 0.5 * Math.abs(Math.sin(p.age * 2.4 + p.spin * 3));
      p.img
        .setVisible(p.on)
        .setPosition(p.x, p.y)
        .setRotation(p.ph + p.age * p.spin * 2.2)
        .setScale(p.size / this.Q, (p.size * flip) / this.Q)
        .setAlpha(p.on ? a : 0);
      if (p.glow.visible) p.glow.setPosition(p.x, p.y).setScale(0.32 / this.Q).setAlpha(p.on && p.guide ? a * 0.5 : 0);
    }
  }

  destroy(): void {
    for (const p of this.all) {
      p.img.destroy();
      p.glow.destroy();
    }
    this.all = [];
    this.wisp.destroy();
  }
}
