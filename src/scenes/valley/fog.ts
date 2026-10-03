/**
 * The valley's mist: a soft, low-resolution screen-space layer drawn over the
 * landscape but under the characters (the traveller and the doubles are always
 * readable). It is luminous (v2.1 cosmic day: the haze of the sky's pale periwinkle
 * band, never grey). Three parts:
 *   - the general mist (heavier toward the middle distance), drifting banks;
 *   - clear pockets: a little around the traveller, around the stone (so the
 *     loop's landmark is always recognisable) and the clear patch around the
 *     quiet figure (it grows with each loop);
 *   - the low bank lying over the fourth path (the lower terrace, the stepping
 *     stones and the far bank). It is not erased by the pockets; it only thins when
 *     the traveller sits beside the quiet figure, in a slow wave from the seat.
 */
import Phaser from 'phaser';
import type { NetPt } from './net';

const RW = 320;
const RH = 180;
export const FOG_TINT = 0xf2f0ff;
const FOG_CSS = 'rgba(242,240,255,';

interface Bank {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  ph: number;
}

interface PathPuff extends Bank {
  /** distance along the fourth path from the seat (for the opening wave) */
  s: number;
}

export interface FogState {
  /** 0..1 general thinning after the reveal */
  lift: number;
  /** distance (px along the path) the opening wave has reached; Infinity = fully open */
  wave: number;
  /** clear patch around the quiet figure: radius in px */
  patch: number;
  /** the traveller's pocket radius */
  pocket: number;
}

export class ValleyFog {
  readonly rt: Phaser.GameObjects.RenderTexture;
  private banks: Bank[] = [];
  private puffs: PathPuff[] = [];
  private Q: number;

  /** crossX: where the fourth path reaches the stream (the bank beyond it gets taller puffs) */
  constructor(scene: Phaser.Scene, Q: number, truePath: NetPt[], worldW: number, crossX: number, depth = 45) {
    this.Q = Q;
    const tx = scene.textures;
    if (!tx.exists('valley:fogv')) {
      const t = tx.createCanvas('valley:fogv', 4, 64)!;
      const c = t.getContext();
      const g = c.createLinearGradient(0, 0, 0, 64);
      // design y 0..720: light high up, heaviest over the middle distance (≈ y 400-520), light over the walk area
      g.addColorStop(0, `${FOG_CSS}0.0)`);
      g.addColorStop(0.5, `${FOG_CSS}0.04)`);
      g.addColorStop(0.62, `${FOG_CSS}0.3)`);
      g.addColorStop(0.7, `${FOG_CSS}0.32)`);
      g.addColorStop(0.8, `${FOG_CSS}0.18)`);
      g.addColorStop(0.92, `${FOG_CSS}0.08)`);
      g.addColorStop(1, `${FOG_CSS}0.05)`);
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 64);
      t.refresh();
    }
    if (!tx.exists('valley:hole')) {
      const t = tx.createCanvas('valley:hole', 128, 128)!;
      const c = t.getContext();
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      t.refresh();
    }
    if (!tx.exists('valley:puff')) {
      // a soft round puff with a slightly brighter top (lying fog)
      const t = tx.createCanvas('valley:puff', 128, 128)!;
      const c = t.getContext();
      const g = c.createRadialGradient(64, 58, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.7)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      t.refresh();
    }
    this.rt = scene.add.renderTexture(0, 0, RW, RH).setOrigin(0, 0).setDepth(depth);

    // drifting banks in the middle distance and along the back paths
    const r = new Phaser.Math.RandomDataGenerator(['valley-fog']);
    for (let x = 200; x < worldW; x += 200 + r.frac() * 160) {
      this.banks.push({ x, y: 470 + r.frac() * 40, w: 420 + r.frac() * 300, h: 90 + r.frac() * 50, a: 0.34 + 0.2 * r.frac(), ph: r.frac() * 6 });
      if (r.frac() < 0.5) this.banks.push({ x: x + 80, y: 520 + r.frac() * 30, w: 360, h: 70, a: 0.22, ph: r.frac() * 6 });
    }
    // the bank over the fourth path: soft heaped puffs along it, over the lower terrace and the far bank
    let s = 0;
    for (let i = 0; i < truePath.length - 1; i++) {
      const a = truePath[i];
      const b = truePath[i + 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 0; d < L; d += 34) {
        const t = d / L;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const n = x > truePath[0].x + 90 ? 3 : 2;
        for (let j = 0; j < n; j++) {
          const w = 90 + r.frac() * 120;
          this.puffs.push({
            x: x + (r.frac() - 0.5) * 50,
            y: y - 6 + (r.frac() - 0.5) * 36 + (j === 2 ? 30 : 0),
            w,
            h: w * (0.32 + r.frac() * 0.14),
            a: 0.72 + r.frac() * 0.26,
            ph: r.frac() * 6,
            s: s + d + j * 10,
          });
        }
        if (x > crossX + 45 && r.frac() < 0.6) {
          const w = 160 + r.frac() * 160;
          this.puffs.push({ x: x + (r.frac() - 0.5) * 80, y: y - 34 - r.frac() * 36, w, h: w * 0.36, a: 0.6, ph: r.frac() * 6, s: s + d + 30 });
        }
      }
      s += L;
    }
  }

  /** total length of the fourth path's bank (for the opening wave) */
  get pathLength(): number {
    return this.puffs.length ? this.puffs[this.puffs.length - 1].s + 60 : 0;
  }

  draw(
    view: { x: number; y: number; w: number; h: number },
    time: number,
    st: FogState,
    pockets: { player: NetPt; stone: NetPt; quiet: NetPt },
    reduced: boolean,
  ): void {
    const rt = this.rt;
    rt.setPosition(view.x, view.y).setScale(view.w / RW, view.h / RH);
    rt.clear();
    const k = RW / view.w; // texels per design px
    const rx = (wx: number) => (wx - view.x) * k;
    const ry = (wy: number) => (wy - view.y) * k;
    const lift = st.lift;
    const mw = 512 * this.Q;
    const mh = 160 * this.Q;
    // general mist: the vertical profile is in design y, so map it to the view
    const y0 = ry(0);
    const y1 = ry(720);
    rt.stamp('valley:fogv', undefined, 0, y0, { originX: 0, originY: 0, scaleX: RW / 4, scaleY: (y1 - y0) / 64, alpha: 1 - 0.42 * lift });
    const drift = reduced ? 0 : 1;
    const bankK = 1 - 0.5 * lift;
    for (const b of this.banks) {
      const bx = b.x + Math.sin(time * 0.05 + b.ph) * 60 * drift + lift * 140 * Math.sign(b.x - pockets.quiet.x);
      if (bx + b.w / 2 < view.x || bx - b.w / 2 > view.x + view.w) continue;
      rt.stamp('common:mist', undefined, rx(bx), ry(b.y), { scaleX: (b.w * k) / mw, scaleY: (b.h * k) / mh, alpha: b.a * bankK, tint: FOG_TINT });
    }
    // clear pockets in the general mist
    const hole = (x: number, y: number, rw: number, rh: number, a: number) =>
      rt.stamp('valley:hole', undefined, rx(x), ry(y), { scaleX: (2 * rw * k) / 128, scaleY: (2 * rh * k) / 128, alpha: a, erase: true });
    hole(pockets.stone.x, pockets.stone.y - 90, 150, 150, 0.7);
    hole(pockets.player.x, pockets.player.y - 24, st.pocket * 1.3, st.pocket * 0.8, 0.75);
    if (st.patch > 1) hole(pockets.quiet.x, pockets.quiet.y - 10, st.patch * 1.6, st.patch * 0.75, 0.92);
    // the low bank over the fourth path (not cleared by the pockets)
    for (const p of this.puffs) {
      let a = p.a;
      if (st.wave !== Infinity) {
        const f = Phaser.Math.Clamp((st.wave - p.s) / 260, 0, 1);
        a *= 1 - f;
      } else a = 0;
      if (a < 0.01) continue;
      const px = p.x + Math.sin(time * 0.07 + p.ph) * 10 * drift;
      if (px + p.w / 2 < view.x || px - p.w / 2 > view.x + view.w) continue;
      rt.stamp('valley:puff', undefined, rx(px), ry(p.y), { scaleX: (p.w * k) / 128, scaleY: (p.h * k) / 128, alpha: a, tint: FOG_TINT });
    }
  }

  destroy(): void {
    this.rt.destroy();
  }
}
