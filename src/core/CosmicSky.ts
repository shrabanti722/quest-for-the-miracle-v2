/**
 * The shared cosmic-day sky at runtime (v2.1, docs/CHANGES-v2.1.md §A, §C).
 *
 * Every WorldScene gets one by default (`cosmic` config on the scene; `false` opts out).
 * It lives in the sky layer's space (scrollFactor 0: sky-layer x = world x − D), between
 * the sky layer (depth 0) and the far layer (depth 10), so the land always covers it.
 *
 *   - twinkle: the brightest painted stars (layout.json `cosmic.stars`, written by
 *     tools/gen-art.py cosmic_sky()) breathe gently. Static with reduced motion.
 *   - shooting stars: a short soft streak in the upper sky every ~25–60 s (random), never
 *     over the chapter title (top left) or the pause button (top right), and only where the
 *     sky is open at that moment (a coarse skyline of the land layers, read once, keeps them
 *     from vanishing behind a pillar or a peak). None with reduced motion.
 *     `shootingStar()` triggers one now; `defer(s)` postpones the next random one (a scene
 *     with its own shooting stars calls it so the two never crowd each other).
 *
 * Silent: no sound and no caption (an ambient sight, like the twinkle).
 * `boost` (0..1) lets a scene make the stars twinkle up for a moment (the clearing's awakening).
 */
import Phaser from 'phaser';
import type { BuiltLayer } from './Parallax';
import { settings } from './Settings';

/** layout.json `cosmic` (tools/gen-art.py cosmic_sky() info). */
export interface CosmicInfo {
  /** y of the land line in the sky layer */
  horizon: number;
  /** height of the luminous band above the horizon */
  band?: number;
  /** brightest painted stars [x, y, r] in sky-layer px */
  stars?: [number, number, number][];
  /** the Milky Way's axis [x0, y0, x1, y1] */
  milky?: [number, number, number, number];
}

/** Per-scene configuration (WorldScene `cosmic`). */
export interface CosmicOpts {
  /** strength of the star twinkle, 0 = off (default 1) */
  twinkle?: number;
  /** random shooting stars (default true) */
  shootingStars?: boolean;
  /** seconds between random shooting stars (default [25, 60]) */
  every?: [number, number];
  /** seconds before the first one after entering the world (default [10, 30]) */
  first?: [number, number];
  /**
   * sky-layer area where streaks may start and end (default x 470–1160, y 26 – min(170, band top)):
   * high enough to stay clear of most land (pillars, peaks) and of the chapter title
   */
  area?: { x0: number; x1: number; y0: number; y1: number };
  /** display depth (default 2: above the sky layer, below the far layer) */
  depth?: number;
  /** streak tint (default a cool white) */
  tint?: number;
}

export interface ShootingStarOpts {
  /** start, in sky-layer px (default random inside the area) */
  x?: number;
  y?: number;
  /** 1 = toward the right, −1 = toward the left (default random, kept inside the area) */
  dir?: 1 | -1;
  /** length in px (default 150–240) */
  len?: number;
  /** seconds (default 1.1) */
  dur?: number;
}

interface Twinkler {
  img: Phaser.GameObjects.Image;
  base: number;
  phase: number;
  speed: number;
  /** resting scale */
  scale: number;
}

interface Streak {
  img: Phaser.GameObjects.Image;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** Skyline cell size and the band of the sky it covers (design px). */
const SKY_CELL = 8;
const SKY_ROWS = 60; // 0..480 (shooting stars use the top ~180 px; landTop() reaches a low sun)

/**
 * A coarse skyline per land layer: for every 8 px column, the highest y (design px, within
 * the top 480 px) where the layer is opaque. Built once from the layer tiles (each tile is
 * drawn small into a scratch canvas, then read back).
 */
function buildSkyline(textures: Phaser.Textures.TextureManager, layer: BuiltLayer): Float32Array {
  const cols = Math.ceil(layer.def.width / SKY_CELL);
  const out = new Float32Array(cols).fill(9999);
  const scratch = document.createElement('canvas');
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  const sx = layer.def.width / layer.tex.width; // declared width / rasterized design width
  for (const t of layer.tex.tiles) {
    const src = textures.exists(t.key) ? (textures.get(t.key).getSourceImage() as CanvasImageSource & { width: number; height: number }) : null;
    if (!src) continue;
    const c0 = Math.floor((t.x * sx) / SKY_CELL);
    const n = Math.max(1, Math.round((t.w * sx) / SKY_CELL));
    scratch.width = n;
    scratch.height = SKY_ROWS;
    ctx.clearRect(0, 0, n, SKY_ROWS);
    // the tile's top 480 design px (of 720) scaled into n x 60 cells
    ctx.drawImage(src, 0, 0, src.width, (src.height * (SKY_ROWS * SKY_CELL)) / 720, 0, 0, n, SKY_ROWS);
    const px = ctx.getImageData(0, 0, n, SKY_ROWS).data;
    for (let c = 0; c < n && c0 + c < cols; c++) {
      for (let r = 0; r < SKY_ROWS; r++) {
        if (px[(r * n + c) * 4 + 3] > 110) {
          out[c0 + c] = r * SKY_CELL;
          break;
        }
      }
    }
  }
  return out;
}

/** Shared textures (created once per texture manager). */
function ensureTextures(textures: Phaser.Textures.TextureManager, Q: number): void {
  const mk = (key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) => {
    if (textures.exists(key)) return;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * Q);
    c.height = Math.ceil(h * Q);
    const ctx = c.getContext('2d')!;
    ctx.scale(Q, Q);
    paint(ctx);
    textures.addCanvas(key, c);
  };
  // a soft star glow with a faint four-point glint (24 design px)
  mk('cosmic:star', 24, 24, (ctx) => {
    const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.12, 'rgba(240,244,255,0.85)');
    g.addColorStop(0.35, 'rgba(210,220,255,0.22)');
    g.addColorStop(1, 'rgba(200,210,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 24, 24);
    ctx.translate(12, 12);
    for (const rot of [0, Math.PI / 2]) {
      ctx.save();
      ctx.rotate(rot);
      const l = ctx.createLinearGradient(-11, 0, 11, 0);
      l.addColorStop(0, 'rgba(255,255,255,0)');
      l.addColorStop(0.5, 'rgba(255,255,255,0.55)');
      l.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = l;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(0, -0.7, 11, 0);
      ctx.quadraticCurveTo(0, 0.7, -11, 0);
      ctx.fill();
      ctx.restore();
    }
  });
  // a shooting star's trail, head at the right (200 x 10 design px)
  mk('cosmic:streak', 200, 10, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 200, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(225,232,255,0.18)');
    g.addColorStop(0.93, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.quadraticCurveTo(130, 3.8, 196, 3.2);
    ctx.arc(196, 5, 1.8, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(130, 6.2, 0, 5);
    ctx.fill();
    const h = ctx.createRadialGradient(196, 5, 0, 196, 5, 5);
    h.addColorStop(0, 'rgba(255,255,255,0.9)');
    h.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = h;
    ctx.fillRect(186, 0, 14, 10);
  });
}

export class CosmicSky {
  readonly opts: Required<Omit<CosmicOpts, 'area'>> & { area: NonNullable<CosmicOpts['area']> };
  private root: Phaser.GameObjects.Container;
  private twinklers: Twinkler[] = [];
  private streaks: Streak[] = [];
  private next: number;
  private t = 0;
  /** land layers (set by WorldScene) and their skylines (built on first use) */
  land: BuiltLayer[] = [];
  private skylines: { sf: number; line: Float32Array }[] | null = null;
  private D = 0;
  /** 0..1: the stars twinkle up (brighter and a little larger), e.g. the clearing's awakening */
  boost = 0;
  /** how many shooting stars this sky has shown, and the last few paths (sky-layer px; dev checks) */
  shown = 0;
  readonly recent: [number, number, number, number][] = [];

  constructor(
    private scene: Phaser.Scene,
    readonly info: CosmicInfo | null,
    private Q: number,
    opts: CosmicOpts = {},
  ) {
    ensureTextures(scene.textures, Q);
    const top = info ? info.horizon - (info.band ?? 220) : 300;
    this.opts = {
      twinkle: opts.twinkle ?? 1,
      shootingStars: opts.shootingStars ?? true,
      every: opts.every ?? [25, 60],
      first: opts.first ?? [10, 30],
      area: opts.area ?? { x0: 470, x1: 1160, y0: 26, y1: Math.max(120, Math.min(170, top)) },
      depth: opts.depth ?? 2,
      tint: opts.tint ?? 0xf4f6ff,
    };
    this.root = scene.add.container(0, 0).setDepth(this.opts.depth);
    this.next = rnd(...this.opts.first);
    if (info?.stars && this.opts.twinkle > 0) {
      for (const [x, y, r] of info.stars) {
        const img = scene.add
          .image(x, y, 'cosmic:star')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale((r * 3.2) / 24 / Q)
          .setAlpha(0);
        this.root.add(img);
        this.twinklers.push({ img, base: 0.35 + 0.35 * Math.min(1, r / 1.8), phase: Math.random() * 10, speed: rnd(0.5, 1.3), scale: img.scaleX });
      }
    }
  }

  /** Build the skylines now (they are read back from the layer textures: a one-off cost). */
  prime(): void {
    this.lines();
  }

  private lines(): { sf: number; line: Float32Array }[] {
    if (!this.skylines) this.skylines = this.land.map((l) => ({ sf: l.def.scrollFactor, line: buildSkyline(this.scene.textures, l) }));
    return this.skylines;
  }

  /** Is the sky open at sky-layer point (x, y) right now (no land layer covers it)? */
  skyOpen(x: number, y: number, margin = 10): boolean {
    for (const { sf, line } of this.lines()) {
      // a layer is offset by D·(1 − sf): its local x for sky point x is x + D·sf
      const c = Math.floor((x + this.D * sf) / SKY_CELL);
      for (const k of [c - 1, c, c + 1]) {
        if (k >= 0 && k < line.length && line[k] <= y + margin) return false;
      }
    }
    return true;
  }

  /**
   * The top of the land at sky-layer x right now (design px, 8 px steps; 9999 = open sky down
   * to y 480), e.g. to tell when a low sun has sunk behind a near rise.
   */
  landTop(x: number): number {
    let top = 9999;
    for (const { sf, line } of this.lines()) {
      const c = Math.floor((x + this.D * sf) / SKY_CELL);
      if (c >= 0 && c < line.length) top = Math.min(top, line[c]);
    }
    return top;
  }

  /** Postpone the next random shooting star by at least `seconds`. */
  defer(seconds: number): void {
    this.next = Math.max(this.next, seconds);
  }

  /**
   * A shooting star now (sky-layer coords). Without a given start it picks a path through
   * open sky. Returns false with reduced motion, when one is already crossing, or when no
   * open path was found. Resets the random timer on success.
   */
  shootingStar(o: ShootingStarOpts = {}): boolean {
    if (settings.data.reducedMotion || this.streaks.length) return false;
    const A = this.opts.area;
    const pick = () => {
      const len = o.len ?? rnd(150, 230);
      const ang = rnd(0.28, 0.48); // radians below the horizontal
      const dx = Math.cos(ang) * len;
      const dy = Math.sin(ang) * len;
      let dir = o.dir ?? (Math.random() < 0.5 ? -1 : 1);
      // keep the whole streak inside the area (flip the direction if it would leave it)
      let x0 = o.x ?? rnd(A.x0, A.x1);
      if (o.dir === undefined && (dir > 0 ? x0 + dx > A.x1 : x0 - dx < A.x0)) dir = -dir as 1 | -1;
      x0 = Phaser.Math.Clamp(x0, dir > 0 ? A.x0 : A.x0 + dx, dir > 0 ? A.x1 - dx : A.x1);
      const y0 = Phaser.Math.Clamp(o.y ?? rnd(A.y0, A.y1 - dy), A.y0, Math.max(A.y0, A.y1 - dy));
      return { x0, y0, x1: x0 + dir * dx, y1: y0 + dy };
    };
    const given = o.x !== undefined && o.y !== undefined;
    let path: ReturnType<typeof pick> | null = null;
    for (let i = 0; i < (given ? 1 : 14) && !path; i++) {
      const p = pick();
      let open = true;
      // the trail behind the head too (it reaches back ~200 px along the path)
      for (let k = 0; k <= 6 && open && !given; k++) {
        const u = k / 6;
        open = this.skyOpen(p.x0 + (p.x1 - p.x0) * u, p.y0 + (p.y1 - p.y0) * u);
      }
      if (open) path = p;
    }
    if (!path) return false;
    const { x0, y0, x1, y1 } = path;
    const img = this.scene.add
      .image(x0, y0, 'cosmic:streak')
      .setOrigin(0.98, 0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(this.opts.tint)
      .setRotation(Math.atan2(y1 - y0, x1 - x0))
      .setAlpha(0);
    this.root.add(img);
    this.streaks.push({ img, x0, y0, x1, y1, t: 0, dur: o.dur ?? 1.1 });
    this.next = rnd(...this.opts.every);
    this.shown++;
    this.recent.push([Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]);
    if (this.recent.length > 12) this.recent.shift();
    return true;
  }

  /** Call every frame with the parallax design-window left edge (rig.D). */
  update(dt: number, D: number): void {
    this.t += dt;
    this.D = D;
    this.root.x = D;
    const reduced = settings.data.reducedMotion;
    const k = this.opts.twinkle;
    for (const s of this.twinklers) {
      s.phase += dt * s.speed * (reduced ? 0 : 1);
      // a slow breath with an occasional quicker glint
      const breath = 0.5 + 0.5 * Math.sin(s.phase * 1.3);
      const glint = Math.pow(Math.max(0, Math.sin(s.phase * 0.37 + 1.7)), 12);
      const a = reduced ? 0.7 : 0.45 + 0.4 * breath + 0.5 * glint;
      s.img.setAlpha(Math.min(1, s.base * a * k * (1 + 1.3 * this.boost)));
      s.img.setScale(s.scale * (1 + 0.45 * this.boost * (reduced ? 1 : 0.75 + 0.25 * breath)));
    }
    if (this.opts.shootingStars) {
      this.next -= dt;
      if (this.next <= 0) {
        // no open sky right now (or reduced motion): look again a little later
        if (!this.shootingStar()) this.next = rnd(5, 9);
      }
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt / s.dur;
      const u = Math.min(1, s.t);
      const e = 1 - (1 - u) * (1 - u);
      s.img.setPosition(s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e);
      // the trail grows, then shortens as it fades
      s.img.setScale((0.15 + 0.85 * Math.sin(Math.PI * Math.min(1, u * 1.25))) / this.Q, 1 / this.Q);
      s.img.setAlpha(Math.sin(Math.PI * u) * 0.85);
      if (s.t >= 1 || reduced) {
        s.img.destroy();
        this.streaks.splice(i, 1);
      }
    }
  }

  destroy(): void {
    this.land = [];
    this.skylines = null;
    this.root.destroy();
    this.twinklers = [];
    this.streaks = [];
  }
}
