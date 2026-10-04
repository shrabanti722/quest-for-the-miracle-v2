/**
 * The journey constellation (GDD §6 "The Silent Sky"): abstract shapes that loosely
 * trace the route in the journey's order (owner, 4 October 2026: forest → lake → valley →
 * mountain) — a branching forest form, the lake's curve, the valley's loop, a peak — drawn
 * star by star with fine lines and ending in the warm ivory star.
 * Not a map and not a quiz: nothing is clickable.
 *
 * Used by SkyScene (in the sky, full size; a smaller copy near the exit) and by
 * ClearingScene (echoed for a moment by the pool's reflected stars).
 *
 *   const c = new Constellation(scene, Q, { points: transform(JOURNEY_STARS, ...), depth: 3 });
 *   await c.play({ segDur: 0.36, reduced, onStar: (i) => ... });   // star by star
 *   c.showAll(0.6);  c.level = 0.4;  c.setOffset(D, 0);  c.update(dt) every frame
 *
 * The owner calls update(dt) from its scene update, so pausing the scene pauses it.
 */
import Phaser from 'phaser';
import { settings } from '../../core/Settings';

export interface Pt {
  x: number;
  y: number;
}

/** Sky-layer coordinates (1280 × 720), matching tools/art/sky_parts.py JOURNEY_STARS. */
export const JOURNEY_STARS: Pt[] = [
  // a branching forest form
  { x: 150, y: 252 }, { x: 178, y: 190 }, { x: 142, y: 138 }, { x: 194, y: 118 }, { x: 236, y: 160 },
  // the lake's curve
  { x: 284, y: 214 }, { x: 346, y: 248 }, { x: 410, y: 254 }, { x: 468, y: 232 },
  // the valley's loop (entered from the lake; it closes on itself)
  { x: 514, y: 248 }, { x: 560, y: 280 }, { x: 622, y: 296 }, { x: 666, y: 262 }, { x: 644, y: 218 }, { x: 588, y: 222 },
  // a peak (the mountain), out of the loop
  { x: 726, y: 196 }, { x: 790, y: 272 },
  // on toward the warm star
  { x: 874, y: 336 }, { x: 962, y: 380 },
];

/** Drawing order: each segment's end star appears when the line reaches it. */
export const JOURNEY_SEGMENTS: [number, number][] = [
  [0, 1], [1, 2], [1, 3], [1, 4],
  [4, 5], [5, 6], [6, 7], [7, 8],
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 10],
  [12, 15], [15, 16],
  [16, 17], [17, 18],
];

/** Segment groups for the reduced-motion fades (forest, lake, valley, peak, the way on). */
const GROUPS = [4, 8, 15, 17, 19];

export const WARM_INDEX = JOURNEY_STARS.length - 1;
/** Slightly brighter anchor stars: the fork, the loop, the peak. */
const BRIGHT = new Set([1, 12, 15]);

/** Scale `pts` by (sx, sy) about `about`, then move `about` to `to` (sy < 0 mirrors). */
export function transform(pts: Pt[], about: Pt, to: Pt, sx: number, sy = sx): Pt[] {
  return pts.map((p) => ({ x: to.x + (p.x - about.x) * sx, y: to.y + (p.y - about.y) * sy }));
}

/** Soft star textures shared by the sky and the clearing (canvas, made once). */
export function ensureStarTextures(scene: Phaser.Scene, Q: number): void {
  const mk = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const c = document.createElement('canvas');
    c.width = Math.round(w * Q);
    c.height = Math.round(h * Q);
    const ctx = c.getContext('2d')!;
    ctx.scale(Q, Q);
    paint(ctx);
    scene.textures.addCanvas(key, c);
  };
  // a star: tight bright core inside a soft halo (32 design px)
  mk('qm:dot', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.07, 'rgba(255,255,255,1)');
    g.addColorStop(0.14, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.03)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
  // a four-point sparkle (24 design px)
  mk('qm:spark', 24, 24, (ctx) => {
    ctx.translate(12, 12);
    for (const rot of [0, Math.PI / 2]) {
      ctx.save();
      ctx.rotate(rot);
      const g = ctx.createLinearGradient(-12, 0, 12, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(0, -1.1, 12, 0);
      ctx.quadraticCurveTo(0, 1.1, -12, 0);
      ctx.fill();
      ctx.restore();
    }
  });
  // a shooting star's trail, head at the right
  mk('qm:streak', 180, 12, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 180, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(230,236,255,0.25)');
    g.addColorStop(0.94, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(120, 4.4, 176, 3.6);
    ctx.arc(176, 6, 2.4, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(120, 7.6, 0, 6);
    ctx.fill();
  });
}

export interface ConstellationOpts {
  points: Pt[];
  segments?: [number, number][];
  depth?: number;
  /** star size multiplier (1 = sky size) */
  starScale?: number;
  lineWidth?: number;
  lineColor?: number;
  lineAlpha?: number;
  starTint?: number;
  /** star indices not drawn by this constellation (e.g. the warm star, drawn as a WarmLight) */
  skip?: number[];
}

export interface PlayOpts {
  /** seconds per segment when drawing */
  segDur?: number;
  reduced?: boolean;
  onStar?: (i: number) => void;
}

interface StarImg {
  dot: Phaser.GameObjects.Image;
  spark: Phaser.GameObjects.Image | null;
  a: number;
  target: number;
  tw: number;
  twSpeed: number;
  size: number;
}

export class Constellation {
  /** overall brightness multiplier (tween it) */
  level = 1;
  readonly points: Pt[];
  readonly segments: [number, number][];
  private Q: number;
  private gfx: Phaser.GameObjects.Graphics;
  private stars: (StarImg | null)[];
  private segP: number[];
  private mode: 'draw' | 'fade' = 'draw';
  private ox = 0;
  private oy = 0;
  private opts: Required<Omit<ConstellationOpts, 'points' | 'segments' | 'skip'>>;
  private run: { t: number; dur: number; reduced: boolean; onStar?: (i: number) => void; resolve: () => void } | null = null;

  constructor(scene: Phaser.Scene, Q: number, o: ConstellationOpts) {
    this.Q = Q;
    this.points = o.points;
    this.segments = o.segments ?? JOURNEY_SEGMENTS;
    this.opts = {
      depth: o.depth ?? 3,
      starScale: o.starScale ?? 1,
      lineWidth: o.lineWidth ?? 1.1,
      lineColor: o.lineColor ?? 0xcfe0ff,
      lineAlpha: o.lineAlpha ?? 0.5,
      starTint: o.starTint ?? 0xf2f6ff,
    };
    ensureStarTextures(scene, Q);
    const skip = new Set(o.skip ?? []);
    const d = this.opts.depth;
    this.gfx = scene.add.graphics().setDepth(d).setBlendMode(Phaser.BlendModes.ADD);
    this.stars = this.points.map((p, i) => {
      if (skip.has(i)) return null;
      const size = (BRIGHT.has(i) ? 1.35 : 1) * this.opts.starScale;
      const dot = scene.add
        .image(p.x, p.y, 'qm:dot')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(this.opts.starTint)
        .setDepth(d + 0.01)
        .setAlpha(0);
      const spark =
        size >= 1 && this.opts.starScale >= 0.7
          ? scene.add.image(p.x, p.y, 'qm:spark').setBlendMode(Phaser.BlendModes.ADD).setTint(this.opts.starTint).setDepth(d + 0.02).setAlpha(0)
          : null;
      return { dot, spark, a: 0, target: 0, tw: Math.random() * 10, twSpeed: 0.8 + Math.random() * 1.4, size };
    });
    this.segP = this.segments.map(() => 0);
  }

  /** Where local (0,0) sits in the world (e.g. the camera's design-window edge D for the sky). */
  setOffset(x: number, y: number): void {
    this.ox = x;
    this.oy = y;
  }

  /** Is a star already lit (or being lit)? */
  starOn(i: number): boolean {
    return (this.stars[i]?.target ?? 0) > 0;
  }

  /** Light one star on its own (a faint lure before the reveal). */
  lure(i: number, a: number): void {
    const s = this.stars[i];
    if (s && !this.run) s.target = Math.max(0, a);
  }

  /** Draw star by star (or fade group by group in reduced motion). Resolves when complete. */
  play(o: PlayOpts = {}): Promise<void> {
    const reduced = o.reduced ?? settings.data.reducedMotion;
    this.mode = reduced ? 'fade' : 'draw';
    return new Promise((resolve) => {
      this.run = { t: 0, dur: reduced ? 1.3 : (o.segDur ?? 0.36), reduced, onStar: o.onStar, resolve };
      const first = this.segments[0][0];
      if (this.stars[first]) this.stars[first]!.target = 1;
      o.onStar?.(first);
    });
  }

  /** Everything visible at once (restore, skip). */
  showAll(level = 1): void {
    if (this.run) {
      const r = this.run;
      this.run = null;
      r.resolve();
    }
    this.mode = 'draw';
    this.segP = this.segments.map(() => 1);
    for (const s of this.stars) if (s) s.target = 1;
    this.level = level;
  }

  get playing(): boolean {
    return !!this.run;
  }

  update(dt: number): void {
    const r = this.run;
    if (r) {
      r.t += dt;
      if (r.reduced) {
        // group fades: each group fades in over 0.8 s, one after another
        let g0 = 0;
        GROUPS.forEach((g1, gi) => {
          const k = Phaser.Math.Clamp((r.t - gi * r.dur) / 0.8, 0, 1);
          for (let s = g0; s < g1; s++) {
            const was = this.segP[s];
            this.segP[s] = k;
            if (was === 0 && k > 0) this.reach(this.segments[s][1], r);
          }
          g0 = g1;
        });
        if (r.t >= (GROUPS.length - 1) * r.dur + 0.8) this.finish();
      } else {
        const n = this.segments.length;
        const pos = Math.min(n, r.t / r.dur);
        for (let s = 0; s < n; s++) {
          const was = this.segP[s];
          const k = Phaser.Math.Clamp(pos - s, 0, 1);
          this.segP[s] = k;
          if (was < 1 && k >= 1) this.reach(this.segments[s][1], r);
        }
        if (pos >= n) this.finish();
      }
    }
    const reduced = settings.data.reducedMotion;
    // stars
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (!s) continue;
      s.a += (s.target - s.a) * (1 - Math.exp(-dt * 5));
      s.tw += dt * s.twSpeed;
      const twk = reduced ? 1 : 0.86 + 0.14 * Math.sin(s.tw * 2.1) * Math.sin(s.tw * 0.7 + 1);
      const p = this.points[i];
      const a = Math.min(1, s.a * this.level * twk);
      const sc = (0.95 * s.size) / this.Q;
      s.dot.setPosition(this.ox + p.x, this.oy + p.y).setAlpha(a).setScale(sc);
      s.spark?.setPosition(this.ox + p.x, this.oy + p.y).setAlpha(a * 0.55).setScale((0.75 * s.size) / this.Q);
    }
    // lines
    const g = this.gfx;
    g.clear();
    const lw = this.opts.lineWidth;
    for (let k = 0; k < this.segments.length; k++) {
      const pk = this.segP[k];
      if (pk <= 0) continue;
      const [ia, ib] = this.segments[k];
      const a = this.points[ia];
      const b = this.points[ib];
      // leave a small gap around each star so the lines read as fine and drawn
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const gap = Math.min(5 * this.opts.starScale + 1, len * 0.2) / len;
      const t1 = this.mode === 'draw' ? Math.max(gap, Math.min(1 - gap, pk)) : 1 - gap;
      const al = this.opts.lineAlpha * this.level * (this.mode === 'fade' ? pk : 1);
      if (al <= 0.003 || t1 <= gap) continue;
      g.lineStyle(lw, this.opts.lineColor, al);
      g.lineBetween(this.ox + a.x + dx * gap, this.oy + a.y + dy * gap, this.ox + a.x + dx * t1, this.oy + a.y + dy * t1);
    }
  }

  private reach(i: number, r: NonNullable<Constellation['run']>): void {
    const s = this.stars[i];
    if (s && s.target === 0) {
      s.target = 1;
      s.a = Math.max(s.a, 0.15);
    }
    r.onStar?.(i);
  }

  private finish(): void {
    const r = this.run;
    this.run = null;
    this.segP = this.segments.map(() => 1);
    r?.resolve();
  }

  destroy(): void {
    this.gfx.destroy();
    for (const s of this.stars) {
      s?.dot.destroy();
      s?.spark?.destroy();
    }
  }
}
