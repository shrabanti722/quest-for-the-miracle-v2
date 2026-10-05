/**
 * The valley's fog (v1's valley, in the v2.1 cosmic-day light): a soft, low-resolution
 * screen-space layer drawn over the landscape AND the figures (they vanish into it as
 * they walk away), under the foreground. It is luminous periwinkle-ivory, lit, never grey
 * and never night; the upper sky (the Milky Way) stays clear.
 *
 *   - the general fog: a vertical profile (heavy over the land and the horizon, clear in the
 *     upper sky) whose density varies along the valley (`densAt(x)`: thicker where the paths
 *     run on into the fog), with drifting banks;
 *   - clear pockets: v1's visibility pocket around the traveller (it grows while they stand
 *     still and shrinks while they move or push on into the fog), around the stone (the
 *     loop's landmark always reads), the patch around the quiet figure (it grows with each
 *     loop) and small pockets around the walking doubles (glimpsed, fading with distance);
 *   - the low bank lying over the fourth path (rock ledges, the lower path, the stepping
 *     stones): only the lifting wave clears it;
 *   - the realization: a clear wave grows from the traveller outward (`wave`, a radius on the
 *     ground) while the whole fog thins (`lift`), leaving a light luminous haze;
 *   - a loop: `cover` closes the fog in to white (the scene adds a full-screen veil on top).
 */
import Phaser from 'phaser';
import type { NetPt } from './net';

const RW = 320;
const RH = 180;
/** the lit fog: periwinkle-ivory (the valley band's lower colours) */
export const FOG_TINT = 0xefeefd;
/** brighter drifting banks */
const BANK_TINT = 0xf8f6ff;
/** number of vertical strips the density is sampled in across the view */
const STRIPS = 24;

interface Bank {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  ph: number;
}

interface PathPuff extends Bank {
  /** puffs near the start of the fourth path are smaller (keep the quiet figure clear) */
  s: number;
}

export interface FogState {
  /** 0..1 how far the fog has lifted (the realization); 1 = the cleared valley */
  lift: number;
  /** radius (ground px) of the clear wave around `waveAt`; 0 = none; Infinity = all clear */
  wave: number;
  waveAt: NetPt;
  /** clear patch around the quiet figure: radius in px */
  patch: number;
  /** the traveller's pocket radius */
  pocket: number;
  /** 0..1 pushing on into the fog at the end of a path: thicker fog, a smaller pocket */
  press: number;
  /** 0..1 a loop's whiteout */
  cover: number;
}

export interface FogPockets {
  player: NetPt;
  stone: NetPt;
  quiet: NetPt;
  /** the walking doubles: feet, perspective scale, how clearly they show through (0..1) */
  figures: { x: number; y: number; k: number; a: number; bubble?: { x: number; y: number; a: number } }[];
}

export class ValleyFog {
  readonly rt: Phaser.GameObjects.RenderTexture;
  private banks: Bank[] = [];
  private puffs: PathPuff[] = [];
  private Q: number;

  constructor(scene: Phaser.Scene, Q: number, truePath: NetPt[], worldW: number, crossX: number, depth = 95) {
    this.Q = Q;
    const tx = scene.textures;
    const canvas = (key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
      if (tx.exists(key)) return;
      const t = tx.createCanvas(key, w, h);
      if (!t) return;
      paint(t.getContext());
      t.refresh();
    };
    const css = (r: number, g: number, b: number) => (a: number) => `rgba(${r},${g},${b},${a})`;
    const fog = css(234, 233, 251);
    // the fog's vertical profile in design y 0..720: the upper sky clear, the horizon band and the
    // middle distance heaviest, the near meadow a little lighter
    canvas('valley:fogv2', 4, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      const stops: [number, number][] = [
        [0, 0],
        [0.2, 0],
        [0.3, 0.14],
        [0.4, 0.55],
        [0.5, 0.9],
        [0.6, 0.98],
        [0.72, 0.97],
        [0.82, 0.92],
        [0.92, 0.86],
        [1, 0.82],
      ];
      for (const [o, a] of stops) g.addColorStop(o, fog(a));
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 128);
    });
    // the cleared valley's light haze (the v2.1 look): over the middle distance, light on the walk
    canvas('valley:hazev', 4, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, fog(0));
      g.addColorStop(0.5, fog(0.04));
      g.addColorStop(0.62, fog(0.28));
      g.addColorStop(0.7, fog(0.3));
      g.addColorStop(0.8, fog(0.14));
      g.addColorStop(0.92, fog(0.05));
      g.addColorStop(1, fog(0.04));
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
    // the lifting wave: clear inside, a soft but readable front
    canvas('valley:wave', 128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.72, 'rgba(255,255,255,1)');
      g.addColorStop(0.88, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    canvas('valley:puff', 128, 128, (c) => {
      // a soft round puff with a slightly brighter top (lying fog)
      const g = c.createRadialGradient(64, 58, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.7)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    this.rt = scene.add.renderTexture(0, 0, RW, RH).setOrigin(0, 0).setDepth(depth);

    // drifting banks over the middle distance and the paths
    const r = new Phaser.Math.RandomDataGenerator(['valley-fog']);
    for (let x = 120; x < worldW + 200; x += 170 + r.frac() * 140) {
      this.banks.push({ x, y: 470 + r.frac() * 50, w: 460 + r.frac() * 320, h: 110 + r.frac() * 60, a: 0.4 + 0.25 * r.frac(), ph: r.frac() * 6 });
      if (r.frac() < 0.65) this.banks.push({ x: x + 90, y: 560 + r.frac() * 70, w: 420 + r.frac() * 200, h: 100 + r.frac() * 40, a: 0.3 + 0.15 * r.frac(), ph: r.frac() * 6 });
    }
    // the bank over the fourth path: soft heaped puffs along it
    let s = 0;
    for (let i = 0; i < truePath.length - 1; i++) {
      const a = truePath[i];
      const b = truePath[i + 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 0; d < L; d += 48) {
        const t = d / L;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const near = Phaser.Math.Clamp((s + d) / 160, 0.45, 1);
        const n = 2;
        for (let j = 0; j < n; j++) {
          const w = (110 + r.frac() * 130) * near;
          this.puffs.push({
            x: x + 12 + (r.frac() - 0.3) * 50,
            y: y - 6 + (r.frac() - 0.5) * 36 + (j === 1 ? 14 : 0),
            w,
            h: w * (0.32 + r.frac() * 0.14),
            a: 0.72 + r.frac() * 0.26,
            ph: r.frac() * 6,
            s: s + d,
          });
        }
        if (x > crossX + 45 && r.frac() < 0.5) {
          const w = 160 + r.frac() * 160;
          this.puffs.push({ x: x + (r.frac() - 0.5) * 80, y: y - 34 - r.frac() * 36, w, h: w * 0.36, a: 0.6, ph: r.frac() * 6, s: s + d });
        }
      }
      s += L;
    }
  }

  draw(view: { x: number; y: number; w: number; h: number }, time: number, st: FogState, pk: FogPockets, reduced: boolean, densAt: (x: number) => number): void {
    const rt = this.rt;
    rt.setPosition(view.x, view.y).setScale(view.w / RW, view.h / RH);
    rt.clear();
    const k = RW / view.w; // texels per design px (x)
    // y has its own scale: the view's aspect follows the screen (mobile first), not always 16:9
    const ky = RH / view.h;
    const rx = (wx: number) => (wx - view.x) * k;
    const ry = (wy: number) => (wy - view.y) * ky;
    const lift = st.lift;
    const cover = st.cover;
    const open = 1 - cover;
    const drift = reduced ? 0 : 1;
    const y0 = ry(0);
    const yh = ry(720) - y0;

    // everything is drawn in a few batches (one capture + blit each): painting, then erasing
    // the pockets, painting the path's bank, erasing the wave, painting the haze
    let mode: 0 | 1 | 2 = 0; // 0 none, 1 paint, 2 erase
    const batch = (m: 1 | 2) => {
      if (mode === m) return;
      if (mode) rt.endDraw(mode === 2);
      rt.beginDraw();
      mode = m;
    };
    const stamp = (key: string, x: number, y: number, cfg: Phaser.Types.Textures.StampConfig) => rt.stamp(key, undefined, x, y, { ...cfg, skipBatch: true });
    const hole = (x: number, y: number, rw: number, rh: number, a: number, key = 'valley:hole') => {
      if (a < 0.01 || rw < 1) return;
      batch(2);
      stamp(key, rx(x), ry(y), { scaleX: (2 * rw * k) / 128, scaleY: (2 * rh * ky) / 128, alpha: Math.min(1, a) });
    };

    // 1. the general fog, sampled in strips (its density varies along the valley). While the
    //    wave runs, the fog it has not reached yet stays (thinning a little); the rest of it goes
    //    when the wave is done (by then far outside the view). Without a wave it simply thins.
    const waving = st.wave > 0 && st.wave !== Infinity;
    const thin = waving ? 0.35 * lift : lift;
    const fogK = (1 - thin) * (1 - cover) + cover;
    if (fogK > 0.005) {
      batch(1);
      const sw = RW / STRIPS;
      for (let i = 0; i < STRIPS; i++) {
        const wx = view.x + ((i + 0.5) * sw) / k;
        const a = Math.min(1, densAt(wx) * (1 + 0.6 * cover)) * fogK;
        if (a < 0.005) continue;
        stamp('valley:fogv2', i * sw, y0, { originX: 0, originY: 0, scaleX: sw / 4, scaleY: yh / 128, alpha: a });
      }
    }

    // 2. drifting banks (they part outward from the wave's centre as the fog lifts)
    const mw = 512 * this.Q;
    const mh = 160 * this.Q;
    const bankK = (1 - thin) * (1 - 0.3 * cover);
    if (bankK > 0.01) {
      batch(1);
      for (const b of this.banks) {
        const bx = b.x + Math.sin(time * 0.05 + b.ph) * 60 * drift + lift * 220 * Math.sign(b.x - st.waveAt.x);
        if (bx + b.w / 2 < view.x || bx - b.w / 2 > view.x + view.w) continue;
        stamp('common:mist', rx(bx), ry(b.y), { scaleX: (b.w * k) / mw, scaleY: (b.h * ky) / mh, alpha: b.a * bankK, tint: BANK_TINT });
      }
    }

    // 3. clear pockets
    const pl = pk.player;
    const pr = st.pocket * (1 - 0.55 * st.press);
    hole(pl.x, pl.y - 26, pr * 1.3, pr * 0.9, 0.95 * open);
    hole(pk.stone.x, pk.stone.y - 150, 118, 175, (0.56 - 0.3 * st.press) * open);
    if (st.patch > 1) hole(pk.quiet.x - 8, pk.quiet.y - 30, st.patch * 1.45, st.patch * 1.15, 0.95 * open);
    for (const f of pk.figures) {
      hole(f.x, f.y - 22 * f.k, 38 * f.k, 50 * f.k, f.a * open);
      // its thought bubble (offset from the feet, design units) shows through with it
      const b = f.bubble;
      if (b && b.a > 0.01) hole(f.x + b.x * f.k, f.y + b.y * f.k, 30 * f.k, 24 * f.k, f.a * b.a * open);
    }

    // 4. the low bank over the fourth path (not cleared by the pockets; the wave clears it)
    const wave = st.wave;
    if (wave !== Infinity && lift < 0.995) {
      for (const p of this.puffs) {
        let a = p.a * (1 - thin);
        if (wave > 0) {
          const d = Math.hypot(p.x - st.waveAt.x, (p.y - st.waveAt.y) * 1.8);
          a *= 1 - Phaser.Math.Clamp((wave - d) / 200, 0, 1);
        }
        if (a < 0.01) continue;
        const px = p.x + Math.sin(time * 0.07 + p.ph) * 10 * drift;
        if (px + p.w / 2 < view.x || px - p.w / 2 > view.x + view.w) continue;
        batch(1);
        stamp('valley:puff', rx(px), ry(p.y), { scaleX: (p.w * k) / 128, scaleY: (p.h * ky) / 128, alpha: a, tint: FOG_TINT });
      }
    }

    // 5. the lifting wave from the traveller outward
    if (wave > 0 && wave !== Infinity) hole(st.waveAt.x, st.waveAt.y - 30, wave, wave * 0.56, 1, 'valley:wave');

    // 6. the cleared valley's light haze (it settles in as the fog lifts); the traveller keeps a
    //    wide clear pocket in it
    if (lift > 0.005) {
      batch(1);
      stamp('valley:hazev', 0, y0, { originX: 0, originY: 0, scaleX: RW / 4, scaleY: yh / 64, alpha: lift * (1 - cover) });
      hole(pl.x, pl.y - 30, 260, 170, 0.8 * lift * open);
    }
    if (mode) rt.endDraw(mode === 2);
  }

  destroy(): void {
    this.rt.destroy();
  }
}
