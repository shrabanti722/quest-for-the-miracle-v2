/**
 * Runtime-painted lake textures (canvas 2D, seeded so they look the same every time):
 *
 *   lake:stars    the deep blue starfield / soft galaxy that lives *in the water*
 *                 (screen-space strip under the horizon, slightly wider than the view
 *                 for a little parallax; alpha ramps in below the horizon so the upper
 *                 water keeps the sunset reflection)
 *   lake:glitter  warm sun glitter on the upper water, under the low sun
 *   lake:pstar    one reflected star of the stepping-stone line (glint + halo)
 *   lake:stone0-2 broad, flat stepping stones (moss on top, dusk rim light from the left)
 *
 * All are painted at Q (stones at Q × oversample) and drawn at 1/Q scale.
 */
import Phaser from 'phaser';

export const STARS_SCROLL = 0.15;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number, Q: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * Q));
  c.height = Math.max(1, Math.ceil(h * Q));
  const ctx = c.getContext('2d')!;
  ctx.scale(Q, Q);
  return [c, ctx];
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(0.45, `rgba(${col},${a * 0.45})`);
  g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function glintStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, col = '255,255,255'): void {
  blob(ctx, x, y, r * 3.2, '150,170,255', 0.35 * a);
  ctx.save();
  ctx.globalAlpha = a;
  for (const [dx, dy, L] of [
    [1, 0, r * 5],
    [0, 1, r * 3.6],
  ] as const) {
    const g = ctx.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L);
    g.addColorStop(0, `rgba(${col},0)`);
    g.addColorStop(0.5, `rgba(${col},0.9)`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    if (dx) ctx.fillRect(x - L, y - r * 0.18, L * 2, r * 0.36);
    else ctx.fillRect(x - r * 0.18, y - L, r * 0.36, L * 2);
  }
  ctx.fillStyle = `rgba(${col},1)`;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Starfield strip: `w` × `h` design px (h = water band height). */
function paintStars(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const R = rng(7331);
  // deep blue body of the water, ramping in under the sunset reflection
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(26,28,84,0)');
  bg.addColorStop(0.1, 'rgba(30,30,96,0.3)');
  bg.addColorStop(0.3, 'rgba(20,26,92,0.85)');
  bg.addColorStop(0.6, 'rgba(12,18,70,0.97)');
  bg.addColorStop(1, 'rgba(7,10,44,1)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // soft galaxy: a band of glowing dust rising from lower left toward the right
  ctx.globalCompositeOperation = 'lighter';
  const band = (t: number) => ({ x: w * (0.08 + 0.9 * t), y: h * (1.02 - 0.62 * t + 0.12 * Math.sin(t * 5.5)) });
  for (let i = 0; i < 260; i++) {
    const t = R();
    const p = band(t);
    const off = (R() - 0.5) * 70;
    const r = 18 + R() * 46;
    const pick = R();
    const col = pick < 0.45 ? '92,110,230' : pick < 0.72 ? '150,104,214' : pick < 0.88 ? '205,180,255' : '240,140,200';
    blob(ctx, p.x + (R() - 0.5) * 30, p.y + off, r, col, 0.08 + R() * 0.1);
  }
  // brighter cores along the band
  for (let i = 0; i < 40; i++) {
    const p = band(0.15 + R() * 0.75);
    blob(ctx, p.x, p.y + (R() - 0.5) * 18, 10 + R() * 22, '225,215,255', 0.12 + R() * 0.12);
  }
  // dark dust lanes
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 40; i++) {
    const p = band(R());
    blob(ctx, p.x, p.y + (R() - 0.5) * 22, 8 + R() * 18, '8,10,36', 0.18 + R() * 0.15);
  }
  ctx.globalCompositeOperation = 'lighter';
  // stars: denser near the band
  const tones = ['255,255,255', '214,226,255', '190,205,255', '255,226,240', '255,244,226'];
  for (let i = 0; i < 2600; i++) {
    let x = R() * w;
    let y = R() * h;
    if (R() < 0.45) {
      const p = band(R());
      x = p.x + (R() - 0.5) * 60;
      y = p.y + (R() - 0.5) * 70;
    }
    const depth = y / h; // fewer, fainter near the horizon
    if (R() > 0.25 + depth) continue;
    const r = 0.4 + R() * R() * 1.0;
    ctx.fillStyle = `rgba(${tones[Math.floor(R() * tones.length)]},${(0.35 + R() * 0.6) * Math.min(1, depth * 1.6)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 170; i++) {
    const x = R() * w;
    const y = h * (0.25 + R() * 0.75);
    blob(ctx, x, y, 3 + R() * 3, '170,190,255', 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + R() * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) glintStar(ctx, R() * w, h * (0.3 + R() * 0.65), 1.3 + R() * 1.4, 0.85);
  ctx.globalCompositeOperation = 'destination-in';
  const m = ctx.createLinearGradient(0, 0, 0, h);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(0.08, 'rgba(0,0,0,0.15)');
  m.addColorStop(0.3, 'rgba(0,0,0,0.85)');
  m.addColorStop(0.5, 'rgba(0,0,0,1)');
  ctx.fillStyle = m;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

function paintGlitter(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const R = rng(99);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(R(), 1.5);
    const y = 2 + t * h * 0.55;
    const spread = 14 + t * w * 0.42;
    const x = w / 2 + (R() - 0.5) * 2 * spread * (0.4 + 0.6 * R());
    const L = 4 + t * 26 * R() + 3;
    const a = (1 - t) * (0.25 + R() * 0.5);
    const g = ctx.createLinearGradient(x - L, 0, x + L, 0);
    g.addColorStop(0, 'rgba(255,214,160,0)');
    g.addColorStop(0.5, `rgba(255,224,180,${a})`);
    g.addColorStop(1, 'rgba(255,214,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - L, y, L * 2, 0.8 + t * 1.4);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function paintStone(ctx: CanvasRenderingContext2D, seed: number, w: number, h: number): void {
  const R = rng(seed);
  const cx = w / 2;
  const rx = w * 0.38 * (0.92 + R() * 0.1);
  const ry = h * 0.26;
  const top = h * 0.36;
  // contact shadow on the water
  blob(ctx, cx + 6, top + ry * 1.6, rx * 1.15, '6,8,28', 0.55);
  // body: a broad, rounded slab
  const side = ctx.createLinearGradient(0, top, 0, top + ry * 2.1);
  side.addColorStop(0, '#4a4360');
  side.addColorStop(1, '#1d1a2c');
  ctx.fillStyle = side;
  ctx.beginPath();
  ctx.ellipse(cx, top + ry * 0.75, rx * 1.02, ry * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
  // flat top, lit from the left
  const g = ctx.createLinearGradient(cx - rx, top - ry, cx + rx, top + ry);
  g.addColorStop(0, '#8a7e96');
  g.addColorStop(0.45, '#5e566f');
  g.addColorStop(1, '#3a344c');
  ctx.fillStyle = g;
  ctx.beginPath();
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (R() - 0.5) * 0.08;
    const x = cx + Math.cos(a) * rx * k;
    const y = top + Math.sin(a) * ry * k;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  // moss patches
  for (let i = 0; i < 5; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R()) * 0.7;
    ctx.fillStyle = `rgba(${R() < 0.5 ? '64,78,58' : '86,98,68'},${0.5 + R() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * rx * d, top + Math.sin(a) * ry * d - 1, 5 + R() * 10, 2 + R() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // speckles
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R()) * 0.9;
    ctx.fillStyle = R() < 0.5 ? 'rgba(40,36,58,0.4)' : 'rgba(210,196,210,0.25)';
    ctx.fillRect(cx + Math.cos(a) * rx * d, top + Math.sin(a) * ry * d, 1.2, 1);
  }
  // warm rim light on the upper-left edge
  ctx.strokeStyle = 'rgba(244,206,190,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, top, rx * 0.98, ry * 0.95, 0, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  // wet line where it meets the water
  ctx.strokeStyle = 'rgba(200,190,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, top + ry * 0.85, rx * 1.0, ry * 1.1, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
}

export const STONE_W = 130;
export const STONE_H = 52;
/** y of the stone's top surface centre inside its texture (design px) */
export const STONE_TOP = STONE_H * 0.36;

export function makeLakeTextures(textures: Phaser.Textures.TextureManager, Q: number, waterTop: number, worldW: number, oversample: number): void {
  const h = 720 - waterTop;
  const w = Math.ceil(1280 + (worldW - 1280) * STARS_SCROLL);
  const add = (key: string, c: HTMLCanvasElement) => {
    if (textures.exists(key)) textures.remove(key);
    textures.addCanvas(key, c);
  };
  {
    const [c, ctx] = canvas(w, h, Q);
    paintStars(ctx, w, h);
    add('lake:stars', c);
  }
  {
    const [c, ctx] = canvas(260, h, Q);
    paintGlitter(ctx, 260, h);
    add('lake:glitter', c);
  }
  {
    const [c, ctx] = canvas(40, 40, Q);
    ctx.globalCompositeOperation = 'lighter';
    glintStar(ctx, 20, 20, 2.3, 1);
    blob(ctx, 20, 20, 9, '200,215,255', 0.35);
    add('lake:pstar', c);
  }
  for (let i = 0; i < 3; i++) {
    const [c, ctx] = canvas(STONE_W, STONE_H, Q * oversample);
    paintStone(ctx, 11 + i * 17, STONE_W, STONE_H);
    add(`lake:stone${i}`, c);
  }
}
