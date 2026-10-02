/** Canvas2D drawing helpers for procedural placeholder art. */

export type Ctx = CanvasRenderingContext2D;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

export function vgrad(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, stops: [number, string][]): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

export function radial(ctx: Ctx, x: number, y: number, r: number, stops: [number, string][]): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Rolling hill silhouette filled down to `bottom`. */
export function hills(
  ctx: Ctx,
  x0: number,
  x1: number,
  baseY: number,
  amp: number,
  wave: number,
  fill: string | CanvasGradient,
  seed: number,
  bottom = 720,
): void {
  const r = rng(seed);
  const p1 = r() * 10;
  const p2 = r() * 10;
  const p3 = r() * 10;
  ctx.beginPath();
  ctx.moveTo(x0 - 20, bottom);
  for (let x = x0 - 20; x <= x1 + 20; x += 8) {
    const y =
      baseY -
      amp * (0.55 * Math.sin(x / wave + p1) + 0.3 * Math.sin(x / (wave * 0.43) + p2) + 0.15 * Math.sin(x / (wave * 0.17) + p3));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(x1 + 20, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Soft cumulus made of overlapping circles. */
export function cloud(ctx: Ctx, x: number, y: number, w: number, color: string, alpha: number, seed: number): void {
  const r = rng(seed);
  ctx.fillStyle = rgba(color, alpha);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const cx = x + (t - 0.5) * w;
    const rad = w * (0.12 + 0.12 * Math.sin(t * Math.PI)) * (0.8 + r() * 0.4);
    ctx.beginPath();
    ctx.arc(cx, y - rad * 0.3 + r() * 6, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Tall rounded rock spire (like the reference's distant pillars). */
export function spire(ctx: Ctx, x: number, baseY: number, w: number, h: number, fill: string, light: string): void {
  const top = baseY - h;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, baseY);
  ctx.bezierCurveTo(x - w * 0.55, baseY - h * 0.5, x - w * 0.42, top + w * 0.2, x - w * 0.18, top + 4);
  ctx.quadraticCurveTo(x, top - 6, x + w * 0.22, top + 6);
  ctx.bezierCurveTo(x + w * 0.45, top + w * 0.3, x + w * 0.58, baseY - h * 0.45, x + w / 2, baseY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  // lit face
  ctx.beginPath();
  ctx.moveTo(x - w * 0.12, top + 8);
  ctx.bezierCurveTo(x - w * 0.36, top + h * 0.3, x - w * 0.4, baseY - h * 0.3, x - w * 0.3, baseY);
  ctx.lineTo(x - w * 0.48, baseY);
  ctx.bezierCurveTo(x - w * 0.52, baseY - h * 0.5, x - w * 0.4, top + w * 0.2, x - w * 0.12, top + 8);
  ctx.fillStyle = light;
  ctx.fill();
}

/** Bonsai-like pine with flat cloud pads. */
export function pine(ctx: Ctx, x: number, baseY: number, h: number, trunk: string, pads: string, padLight: string, seed: number): void {
  const r = rng(seed);
  const lean = (r() - 0.5) * h * 0.35;
  ctx.strokeStyle = trunk;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x - lean * 0.6, baseY - h * 0.35, x + lean * 1.2, baseY - h * 0.65, x + lean, baseY - h);
  ctx.stroke();
  const padsN = 3 + Math.floor(r() * 3);
  for (let i = 0; i < padsN; i++) {
    const t = 0.45 + (i / padsN) * 0.6;
    const px = x + lean * t + (r() - 0.5) * h * 0.55;
    const py = baseY - h * t;
    const pw = h * (0.22 + r() * 0.16) * (1.1 - t * 0.4);
    // branch
    ctx.lineWidth = Math.max(1, h * 0.02);
    ctx.beginPath();
    ctx.moveTo(x + lean * t, py + 6);
    ctx.quadraticCurveTo((x + lean * t + px) / 2, py + 8, px, py + 2);
    ctx.stroke();
    padShape(ctx, px, py, pw, pw * 0.32, pads, padLight);
  }
}

function padShape(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, light: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.25, y - h * 0.25, w * 0.28, h * 0.45, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.2, y - h * 0.3, w * 0.25, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x - w * 0.12, y - h * 0.38, w * 0.3, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Blossom tree: curving trunk, a few branches, clustered pink canopy. */
export function blossomTree(
  ctx: Ctx,
  x: number,
  baseY: number,
  h: number,
  trunk: string,
  cols: string[],
  seed: number,
  spread = 1,
): void {
  const r = rng(seed);
  const lean = (r() - 0.5) * h * 0.3;
  ctx.strokeStyle = trunk;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2.5, h * 0.06);
  const topX = x + lean;
  const topY = baseY - h * 0.72;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.bezierCurveTo(x + lean * 0.2, baseY - h * 0.3, x + lean * 1.1, baseY - h * 0.5, topX, topY);
  ctx.stroke();
  const branches = 3 + Math.floor(r() * 2);
  const ends: [number, number][] = [[topX, topY - h * 0.1]];
  ctx.lineWidth = Math.max(1.5, h * 0.028);
  for (let i = 0; i < branches; i++) {
    const t = 0.45 + r() * 0.4;
    const bx = x + lean * t;
    const by = baseY - h * 0.72 * t;
    const dir = i % 2 ? 1 : -1;
    const ex = bx + dir * h * (0.25 + r() * 0.25) * spread;
    const ey = by - h * (0.15 + r() * 0.2);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo((bx + ex) / 2, by - 4, ex, ey);
    ctx.stroke();
    ends.push([ex, ey]);
  }
  for (const [ex, ey] of ends) {
    const n = 9;
    for (let k = 0; k < n; k++) {
      const c = cols[Math.floor(r() * cols.length)];
      ctx.fillStyle = c;
      const rad = h * (0.08 + r() * 0.07) * spread;
      ctx.beginPath();
      ctx.arc(ex + (r() - 0.5) * h * 0.32 * spread, ey + (r() - 0.6) * h * 0.18, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // highlights
  ctx.fillStyle = 'rgba(255,240,250,0.35)';
  for (const [ex, ey] of ends) {
    ctx.beginPath();
    ctx.arc(ex - h * 0.05, ey - h * 0.07, h * 0.06 * spread, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function rock(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, light: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.bezierCurveTo(x - w / 2, y - h * 0.8, x - w * 0.25, y - h, x + w * 0.05, y - h);
  ctx.bezierCurveTo(x + w * 0.4, y - h, x + w / 2, y - h * 0.6, x + w / 2, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x - w * 0.12, y - h * 0.72, w * 0.25, h * 0.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

export function grass(ctx: Ctx, x0: number, x1: number, y: number, jitter: number, color: string, density: number, height: number, seed: number): void {
  const r = rng(seed);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const n = Math.floor((x1 - x0) * density);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const yy = y + (r() - 0.5) * jitter;
    const hh = height * (0.5 + r());
    const bend = (r() - 0.3) * hh * 0.5;
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + bend * 0.3, yy - hh * 0.6, x + bend, yy - hh);
  }
  ctx.stroke();
}

export function flowers(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, cols: string[], n: number, size: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = cols[Math.floor(r() * cols.length)];
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    ctx.beginPath();
    ctx.arc(x, y, size * (0.6 + r() * 0.8), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Seeded list of x positions spread across [0, W] with jitter. */
export function scatter(W: number, spacing: number, seed: number, margin = 0): number[] {
  const r = rng(seed);
  const out: number[] = [];
  for (let x = margin + r() * spacing * 0.5; x < W - margin; x += spacing * (0.6 + r() * 0.8)) out.push(x);
  return out;
}

export function inRange(x: number, x0: number, x1: number, pad: number): boolean {
  return x > x0 - pad && x < x1 + pad;
}
