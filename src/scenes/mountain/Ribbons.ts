/**
 * Wind ribbons tied to pole tips. They stream left with the wind (from the sun
 * side) and lift with each gust; they never affect the traveller.
 *
 * One ribbon at the summit pole is special: after the reveal it swings round and
 * points down toward the valley, against the wind, and stays that way (`turn`).
 */
import Phaser from 'phaser';

const COLS = [0xf3e6cf, 0xe0a86a, 0xd98f7e, 0x9fb3d1, 0xeed9a0];
const GUIDE_COL = 0xfff1cf;

export function lerpColor(a: number, b: number, t: number): number {
  const ch = (s: number) => {
    const x = (a >> s) & 255;
    const y = (b >> s) & 255;
    return Math.round(x + (y - x) * t) << s;
  };
  return ch(16) | ch(8) | ch(0);
}

interface Ribbon {
  x: number;
  y: number;
  len: number;
  w: number;
  col: number;
  ph: number;
  lift: number;
  guide: boolean;
}

export class Ribbons {
  /** 0..1 wind lift for every ordinary ribbon */
  wind = 0.3;
  /** 0 = streaming with the wind, 1 = turned toward the valley (the guide ribbon only) */
  turn = 0;
  private list: Ribbon[] = [];
  private g: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Graphics;
  private pts: Phaser.Math.Vector2[] = [];

  constructor(scene: Phaser.Scene, poles: { x: number; y: number }[], guidePole: { x: number; y: number }) {
    this.g = scene.add.graphics().setDepth(44);
    this.glow = scene.add.graphics().setDepth(43.9).setBlendMode(Phaser.BlendModes.ADD);
    poles.forEach((c, ci) => {
      for (let i = 0; i < 3; i++) {
        this.list.push({
          x: c.x + (i - 1) * 0.8,
          y: c.y + 1 + i * 2.6,
          len: 24 + ((ci * 7 + i * 11) % 14),
          w: 4.2 - i * 0.5,
          col: COLS[(ci + i * 2) % COLS.length],
          ph: ci * 1.7 + i * 2.3,
          lift: 0.3,
          guide: false,
        });
      }
    });
    // the summit pole: two short ribbons and the long cream one that will turn
    this.list.push({ x: guidePole.x, y: guidePole.y + 6, len: 26, w: 3.6, col: COLS[2], ph: 4.1, lift: 0.3, guide: false });
    this.list.push({ x: guidePole.x, y: guidePole.y + 9, len: 22, w: 3.2, col: COLS[3], ph: 5.3, lift: 0.3, guide: false });
    this.list.push({ x: guidePole.x + 0.5, y: guidePole.y + 1, len: 50, w: 5, col: COLS[0], ph: 0.7, lift: 0.3, guide: true });
  }

  draw(t: number, view: { x: number; w: number }): void {
    const g = this.g;
    g.clear();
    this.glow.clear();
    for (const r of this.list) {
      if (r.x < view.x - 80 || r.x > view.x + view.w + 80) continue;
      r.lift += (this.wind - r.lift) * 0.08;
      const lift = r.lift;
      const n = 9;
      const seg = r.len / n;
      // hanging (down, a little downwind) .. streaming (left, slightly up)
      let base = Phaser.Math.Linear(Math.PI / 2 + 0.25, Math.PI - 0.1, Math.min(1, lift));
      let amp = 0.06 + 0.42 * lift;
      let freq = 1.2 + 9 * lift;
      let col = r.col;
      if (r.guide && this.turn > 0) {
        // swings through hanging to point down the descent, rippling gently
        const k = Phaser.Math.Easing.Sine.InOut(this.turn);
        base = Phaser.Math.Linear(base, 0.42, k);
        amp = Phaser.Math.Linear(amp, 0.12, k);
        freq = Phaser.Math.Linear(freq, 2.4, k);
        col = lerpColor(r.col, GUIDE_COL, k);
      }
      let x = r.x;
      let y = r.y;
      const L: [number, number][] = [];
      const R: [number, number][] = [];
      const mid: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const a = base + Math.sin(t * freq - i * 0.9 + r.ph) * amp * (0.3 + u);
        const w = r.w * (1 - 0.6 * u);
        const nxv = -Math.sin(a);
        const nyv = Math.cos(a);
        L.push([x + nxv * w * 0.5, y + nyv * w * 0.5]);
        R.push([x - nxv * w * 0.5, y - nyv * w * 0.5]);
        mid.push([x, y]);
        x += Math.cos(a) * seg;
        y += Math.sin(a) * seg;
      }
      this.pts.length = 0;
      for (const [px, py] of L) this.pts.push(new Phaser.Math.Vector2(px, py));
      for (let i = R.length - 1; i >= 0; i--) this.pts.push(new Phaser.Math.Vector2(R[i][0], R[i][1]));
      g.fillStyle(col, 0.95);
      g.fillPoints(this.pts, true);
      // a darker underside line gives the cloth some body
      g.lineStyle(1, 0x5a4048, 0.25);
      g.beginPath();
      g.moveTo(R[0][0], R[0][1]);
      for (let i = 1; i < R.length; i++) g.lineTo(R[i][0], R[i][1]);
      g.strokePath();
      if (r.guide && this.turn > 0.05) {
        this.glow.lineStyle(6, 0xffe2ad, 0.22 * this.turn);
        this.glow.beginPath();
        this.glow.moveTo(mid[0][0], mid[0][1]);
        for (let i = 1; i < mid.length; i++) this.glow.lineTo(mid[i][0], mid[i][1]);
        this.glow.strokePath();
      }
    }
  }
}
