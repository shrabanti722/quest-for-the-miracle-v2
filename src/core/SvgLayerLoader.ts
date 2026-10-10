/**
 * Rasterizes SVG art (or a procedural Canvas2D painter, for placeholders) into
 * one or more horizontal texture tiles at quality Q.
 *
 * Wide layers are sliced with the "viewBox trick": each tile is the same SVG
 * with its root viewBox narrowed to a horizontal window, so no tile exceeds the
 * renderer's max texture size.
 */
import Phaser from 'phaser';

export interface Tile {
  key: string;
  /** left edge in design px */
  x: number;
  /** width in design px */
  w: number;
}

export interface TiledTexture {
  width: number;
  height: number;
  tiles: Tile[];
  source: 'svg' | 'placeholder';
}

export type Painter = (ctx: CanvasRenderingContext2D, x0: number, x1: number) => void;

/**
 * Called between the heavy synchronous steps of a rasterization (draw into a canvas, upload to the
 * GPU): a background load waits for the next frame here, so a world loading during play never
 * stalls a frame for long (see Assets.loadWorld).
 */
export type Pace = () => Promise<void>;

const cache = new Map<string, TiledTexture>();

/** `?art=0` forces the procedural placeholders (to test the no-art path). */
export const placeholdersOnly = (): boolean => new URLSearchParams(location.search).get('art') === '0';

/** Returns the SVG text, or null when the file is missing or is not an SVG. */
export async function fetchSvg(url: string): Promise<string | null> {
  if (placeholdersOnly()) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const text = await res.text();
    const head = text.slice(0, 600).toLowerCase();
    if (!head.includes('<svg')) return null; // dev-server fallback returns index.html
    return text;
  } catch {
    return null;
  }
}

interface RootInfo {
  vbX: number;
  vbY: number;
  vbW: number;
  vbH: number;
}

function parseRoot(svg: string, fallbackW: number, fallbackH: number): { tag: string; info: RootInfo } | null {
  const m = svg.match(/<svg\b[^>]*>/i);
  if (!m) return null;
  const tag = m[0];
  const attr = (name: string): string | null => {
    const r = new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag);
    return r ? r[1] : null;
  };
  const vb = attr('viewBox');
  let info: RootInfo;
  if (vb) {
    const [vbX, vbY, vbW, vbH] = vb.split(/[\s,]+/).map(Number);
    info = { vbX, vbY, vbW, vbH };
  } else {
    const w = parseFloat(attr('width') ?? '') || fallbackW;
    const h = parseFloat(attr('height') ?? '') || fallbackH;
    info = { vbX: 0, vbY: 0, vbW: w, vbH: h };
  }
  return { tag, info };
}

function withRoot(svg: string, tag: string, attrs: Record<string, string>): string {
  let t = tag.replace(/\s(width|height|viewBox|preserveAspectRatio)\s*=\s*["'][^"']*["']/gi, '');
  if (!/xmlns\s*=/.test(t)) t = t.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const extra = Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('');
  t = t.replace(/\/?>$/, (end) => `${extra}${end}`);
  return svg.replace(tag, t);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image decode failed: ${url.slice(0, 64)}`));
    img.src = url;
  }).then(async (img) => {
    // decode ahead of drawImage where the browser can (off the main thread), so the draw is cheaper
    // (never waits long: a decode that stalls must not hold up the world)
    try {
      await Promise.race([img.decode(), new Promise((r) => window.setTimeout(r, 1500))]);
    } catch {
      /* not supported for this image: drawImage decodes it */
    }
    return img;
  });
}

export function tileWidthFor(Q: number, maxTextureSize: number): number {
  return Math.floor(Math.min(maxTextureSize, 4096) / Q);
}

function addCanvas(textures: Phaser.Textures.TextureManager, key: string, canvas: HTMLCanvasElement): void {
  if (textures.exists(key)) textures.remove(key);
  textures.addCanvas(key, canvas);
}

/**
 * Rasterize an SVG into tiles. `designW/designH` is the size in design px the
 * SVG should occupy (the viewBox is mapped onto it).
 */
export async function rasterizeSvg(
  textures: Phaser.Textures.TextureManager,
  keyPrefix: string,
  svg: string,
  designW: number,
  designH: number,
  Q: number,
  maxTextureSize: number,
  pace?: Pace,
): Promise<TiledTexture | null> {
  const cached = cache.get(keyPrefix);
  if (cached && cached.tiles.every((t) => textures.exists(t.key))) return cached;
  const root = parseRoot(svg, designW, designH);
  if (!root) return null;
  const { info, tag } = root;
  const kx = info.vbW / designW;
  const tileW = tileWidthFor(Q, maxTextureSize);
  const tiles: Tile[] = [];
  const pxH = Math.round(designH * Q);
  for (let x = 0, i = 0; x < designW; x += tileW, i++) {
    const w = Math.min(tileW, designW - x);
    const pxW = Math.max(1, Math.round(w * Q));
    const vb = `${info.vbX + x * kx} ${info.vbY} ${w * kx} ${info.vbH}`;
    const tileSvg = withRoot(svg, tag, { width: String(pxW), height: String(pxH), viewBox: vb, preserveAspectRatio: 'none' });
    const url = URL.createObjectURL(new Blob([tileSvg], { type: 'image/svg+xml' }));
    try {
      const img = await loadImage(url);
      const canvas = document.createElement('canvas');
      canvas.width = pxW;
      canvas.height = pxH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      if (pace) await pace();
      ctx.drawImage(img, 0, 0, pxW, pxH);
      if (pace) await pace();
      const key = `${keyPrefix}#${i}`;
      addCanvas(textures, key, canvas);
      tiles.push({ key, x, w });
    } catch (e) {
      console.warn('[svg] rasterize failed', keyPrefix, e);
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const out: TiledTexture = { width: designW, height: designH, tiles, source: 'svg' };
  cache.set(keyPrefix, out);
  return out;
}

/** Paint a procedural placeholder into tiles. The painter draws in design px. */
export function paintTiles(
  textures: Phaser.Textures.TextureManager,
  keyPrefix: string,
  designW: number,
  designH: number,
  Q: number,
  maxTextureSize: number,
  painter: Painter,
): TiledTexture {
  const cached = cache.get(keyPrefix);
  if (cached && cached.tiles.every((t) => textures.exists(t.key))) return cached;
  const tileW = tileWidthFor(Q, maxTextureSize);
  const tiles: Tile[] = [];
  for (let x = 0, i = 0; x < designW; x += tileW, i++) {
    const w = Math.min(tileW, designW - x);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * Q));
    canvas.height = Math.round(designH * Q);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(Q, Q);
    ctx.translate(-x, 0);
    painter(ctx, x, x + w);
    const key = `${keyPrefix}#${i}`;
    addCanvas(textures, key, canvas);
    tiles.push({ key, x, w });
  }
  const out: TiledTexture = { width: designW, height: designH, tiles, source: 'placeholder' };
  cache.set(keyPrefix, out);
  return out;
}

/** Load an SVG file into tiles, or fall back to the painter. */
export async function loadLayerTexture(
  textures: Phaser.Textures.TextureManager,
  keyPrefix: string,
  url: string,
  designW: number,
  designH: number,
  Q: number,
  maxTextureSize: number,
  painter: Painter | null,
  pace?: Pace,
): Promise<TiledTexture | null> {
  const cached = cache.get(keyPrefix);
  if (cached && cached.tiles.every((t) => textures.exists(t.key))) return cached;
  const svg = await fetchSvg(url);
  if (svg) {
    const t = await rasterizeSvg(textures, keyPrefix, svg, designW, designH, Q, maxTextureSize, pace);
    if (t) return t;
  }
  return painter ? paintTiles(textures, keyPrefix, designW, designH, Q, maxTextureSize, painter) : null;
}

/** Single-texture sprite (character frames, props, particles). */
export async function loadSprite(
  textures: Phaser.Textures.TextureManager,
  key: string,
  url: string,
  designW: number,
  designH: number,
  scale: number,
  painter: Painter,
): Promise<'svg' | 'placeholder'> {
  if (textures.exists(key)) return 'svg';
  const pxW = Math.max(1, Math.round(designW * scale));
  const pxH = Math.max(1, Math.round(designH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext('2d')!;
  const svg = await fetchSvg(url);
  if (svg) {
    const root = parseRoot(svg, designW, designH);
    if (root) {
      // withRoot strips the original viewBox; restore it so the art scales to
      // fill the oversampled canvas instead of sitting 1:1 in its top-left corner.
      const { vbX, vbY, vbW, vbH } = root.info;
      const s = withRoot(svg, root.tag, {
        width: String(pxW),
        height: String(pxH),
        viewBox: `${vbX} ${vbY} ${vbW} ${vbH}`,
        preserveAspectRatio: 'none',
      });
      const blobUrl = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
      try {
        const img = await loadImage(blobUrl);
        ctx.drawImage(img, 0, 0, pxW, pxH);
        addCanvas(textures, key, canvas);
        return 'svg';
      } catch (e) {
        console.warn('[svg] sprite failed, using placeholder', key, e);
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    }
  }
  ctx.scale(scale, scale);
  painter(ctx, 0, designW);
  addCanvas(textures, key, canvas);
  return 'placeholder';
}

/** Remove every texture created for a prefix (scene cleanup). */
export function releasePrefix(textures: Phaser.Textures.TextureManager, prefix: string): void {
  for (const [k, v] of cache) {
    if (k.startsWith(prefix)) {
      for (const t of v.tiles) {
        if (!textures.exists(t.key)) continue;
        const src = textures.get(t.key).getSourceImage();
        textures.remove(t.key);
        // free the canvas's pixels now: Safari keeps a dropped canvas's memory until a later GC,
        // and it counts against the page's canvas memory limit on iPhone
        if (src instanceof HTMLCanvasElement) {
          src.width = 0;
          src.height = 0;
        }
      }
      cache.delete(k);
    }
  }
}
