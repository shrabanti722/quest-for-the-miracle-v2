/**
 * Typed loader for public/assets/<world>/layout.json (see docs/ASSET-CONTRACT.md).
 * Missing files or fields fall back to built-in defaults so the engine always runs.
 */
import type { WorldKey } from '../core/GameState';

export interface Pt {
  x: number;
  y: number;
}

export interface LayerDef {
  key: string;
  file: string;
  scrollFactor: number;
  depth: number;
  width: number;
  height: number;
}

export interface WorldLayout {
  world: WorldKey;
  width: number;
  height: number;
  band: [number, number];
  spawn: Pt;
  exit: { x: number };
  tint: { ambient: string; shadow: string };
  layers: LayerDef[];
  points: Record<string, unknown>;
  /** true when layout.json was found and parsed */
  fromFile: boolean;
}

// ------------------------------------------------------------------ layout points
// Each world's point types + fallback values (used when layout.json is missing or
// partial, e.g. `?art=0`). They mirror what tools/art/<world>.py writes; keep them in
// step when a world's art changes. The mountain (a 5 px path profile) and the valley
// (a corridor network) keep their richer defaults beside their scenes:
// scenes/MountainScene.ts `defaultPoints()` and scenes/valley/layout.ts.

export interface Span {
  x0: number;
  x1: number;
}

export interface VillagePoints {
  well: Pt;
  wellWater: Pt;
  npc: Pt;
  stream: Span & { y: number };
  streamLight: Pt;
  /** the empty place in the sky (sky-layer coords) */
  gap: Pt;
  clouds: { key: string; x: number; y: number; w: number; h: number }[];
  stars: { x: number; y: number; s: number }[];
  /** window panes in layer coords of layer `l` */
  windows: { l: string; x: number; y: number; w: number; h: number }[];
}
export const VILLAGE_POINTS: VillagePoints = {
  well: { x: 470, y: 552 },
  wellWater: { x: 470, y: 516 },
  npc: { x: 790, y: 566 },
  stream: { x0: 1640, x1: 2600, y: 640 },
  streamLight: { x: 1980, y: 660 },
  gap: { x: 560, y: 150 },
  clouds: [
    { key: 'cloud-l', x: 420, y: 140, w: 600, h: 280 },
    { key: 'cloud-r', x: 710, y: 126, w: 600, h: 280 },
  ],
  stars: [
    { x: 290, y: 80, s: 0.7 },
    { x: 800, y: 54, s: 0.55 },
    { x: 890, y: 180, s: 0.6 },
    { x: 390, y: 220, s: 0.45 },
    { x: 680, y: 0, s: 0.4 },
  ],
  windows: [],
};

export interface ForestPoints {
  /** where the chime hangs (from the low branch of the giant mossy tree) */
  chime: Pt;
  tree: Pt;
  flowers: Pt & Span;
  bank: Pt & Span;
  stream: Span & { y: number };
  cairns: { x: number }[];
  exitMist: Pt;
  lantern: Pt;
}
export const FOREST_POINTS: ForestPoints = {
  chime: { x: 3668, y: 318 },
  tree: { x: 3470, y: 548 },
  flowers: { x: 1360, y: 486, x0: 1240, x1: 1500 },
  bank: { x: 2510, y: 680, x0: 2370, x1: 2650 },
  stream: { x0: 1860, x1: 3420, y: 662 },
  cairns: [{ x: 2900 }, { x: 3150 }, { x: 3360 }, { x: 3590 }],
  exitMist: { x: 4210, y: 560 },
  lantern: { x: 300, y: 492 },
};

export interface LakePoints {
  shore: Span;
  waterTop: number;
  reflectionAxisY: number;
  stones: Pt[];
  standingStone: Pt;
  farLantern: Pt | null;
  landing: Pt;
  sunX: number;
}
export const LAKE_POINTS: LakePoints = {
  shore: { x0: 930, x1: 1290 },
  waterTop: 455,
  reflectionAxisY: 455,
  stones: [
    { x: 1400, y: 602 },
    { x: 1550, y: 594 },
    { x: 1700, y: 604 },
    { x: 1850, y: 596 },
    { x: 2000, y: 606 },
    { x: 2150, y: 597 },
    { x: 2300, y: 603 },
    { x: 2450, y: 595 },
  ],
  standingStone: { x: 1060, y: 548 },
  farLantern: { x: 2640, y: 560 },
  landing: { x: 2640, y: 598 },
  sunX: 470,
};

export interface SkyPoints {
  overlook: Pt;
  smallOverlooks: Pt[];
  /** sky-layer coords (fixed layer): the warm star and the foot of the horizon tree */
  warmStar: Pt;
  tree: Pt;
  horizonY: number;
}
export const SKY_POINTS: SkyPoints = {
  overlook: { x: 1600, y: 562 },
  smallOverlooks: [
    { x: 760, y: 560 },
    { x: 2470, y: 560 },
  ],
  warmStar: { x: 962, y: 380 },
  tree: { x: 962, y: 446 },
  horizonY: 440,
};

export interface ClearingPoints {
  tree: Pt;
  /** the flat sitting stone at the roots */
  seat: Pt;
  pool: Pt & { rx: number; ry: number };
  /** the veins sprite's top-left + size */
  veins: Pt & { w: number; h: number };
}
export const CLEARING_POINTS: ClearingPoints = {
  tree: { x: 1460, y: 566 },
  seat: { x: 1582, y: 568 },
  pool: { x: 1990, y: 664, rx: 236, ry: 36 },
  veins: { x: 1310, y: 280, w: 300, h: 320 },
};

export function layerWidth(worldWidth: number, scrollFactor: number): number {
  return Math.ceil(1280 + (worldWidth - 1280) * scrollFactor);
}

function stdLayers(width: number, extra: LayerDef[] = []): LayerDef[] {
  const mk = (key: string, scrollFactor: number, depth: number): LayerDef => ({
    key,
    file: `${key}.svg`,
    scrollFactor,
    depth,
    width: layerWidth(width, scrollFactor),
    height: 720,
  });
  return [mk('sky', 0, 0), mk('far', 0.12, 10), mk('mid', 0.35, 20), mk('near', 0.7, 30), ...extra, mk('ground', 1, 40), mk('fore', 1.25, 100)];
}

type Base = Omit<WorldLayout, 'fromFile' | 'layers' | 'world'>;
const world = (key: WorldKey, b: Base, extra: LayerDef[] = []): Omit<WorldLayout, 'fromFile'> => ({ world: key, ...b, layers: stdLayers(b.width, extra) });

/** Mirrors public/assets/<world>/layout.json (width, band, spawn, exit, tint, points). */
const DEFAULTS: Record<WorldKey, Omit<WorldLayout, 'fromFile'>> = {
  village: world('village', {
    width: 2600,
    height: 720,
    band: [540, 630],
    spawn: { x: 300, y: 594 },
    exit: { x: 2500 },
    tint: { ambient: '#f3d2bc', shadow: '#1a2040' },
    points: { ...VILLAGE_POINTS },
  }),
  forest: world('forest', {
    width: 4400,
    height: 720,
    band: [540, 630],
    spawn: { x: 160, y: 590 },
    exit: { x: 4290 },
    tint: { ambient: '#fff2d4', shadow: '#2a3420' },
    points: { ...FOREST_POINTS },
  }),
  lake: world('lake', {
    width: 3200,
    height: 720,
    band: [548, 640],
    spawn: { x: 140, y: 596 },
    exit: { x: 3080 },
    tint: { ambient: '#e6c8e6', shadow: '#241a3c' },
    points: { ...LAKE_POINTS },
  }),
  mountain: world('mountain', {
    width: 4400,
    height: 720,
    band: [594, 638],
    spawn: { x: 150, y: 612 },
    exit: { x: 4300 },
    tint: { ambient: '#ffe0bc', shadow: '#3a2a40' },
    points: {}, // MountainScene defaultPoints()
  }),
  valley: world('valley', {
    width: 3300,
    height: 720,
    band: [490, 672],
    spawn: { x: 110, y: 606 },
    exit: { x: 3180 },
    tint: { ambient: '#dfe4f4', shadow: '#1d2340' },
    points: {}, // scenes/valley/layout.ts DEFAULT_POINTS
  }),
  sky: world('sky', {
    width: 3200,
    height: 720,
    band: [548, 640],
    spawn: { x: 150, y: 600 },
    exit: { x: 3110 },
    tint: { ambient: '#9fa6d8', shadow: '#0c1124' },
    points: { ...SKY_POINTS },
  }),
  clearing: world('clearing', {
    width: 2800,
    height: 720,
    band: [548, 626],
    spawn: { x: 160, y: 598 },
    exit: { x: 99999 },
    tint: { ambient: '#ffe8dc', shadow: '#2a2440' },
    points: { ...CLEARING_POINTS },
  }),
};

export function defaultLayout(world: WorldKey): WorldLayout {
  return { ...structuredClone(DEFAULTS[world]), fromFile: false };
}

export const assetBase = (): string => `${import.meta.env.BASE_URL}assets/`;

/** Fetch layout.json; any missing field is filled from the defaults. */
export async function loadLayout(world: WorldKey): Promise<WorldLayout> {
  const def = defaultLayout(world);
  if (new URLSearchParams(location.search).get('art') === '0') return def;
  try {
    const res = await fetch(`${assetBase()}${world}/layout.json`, { cache: 'no-cache' });
    if (!res.ok) return def;
    const text = await res.text();
    if (!text.trim().startsWith('{')) return def; // dev-server SPA fallback returns index.html
    const json = JSON.parse(text) as Partial<WorldLayout>;
    const out: WorldLayout = {
      ...def,
      ...json,
      world,
      band: (json.band as [number, number]) ?? def.band,
      spawn: { ...def.spawn, ...(json.spawn ?? {}) },
      exit: { ...def.exit, ...(json.exit ?? {}) },
      tint: { ...def.tint, ...(json.tint ?? {}) },
      layers: Array.isArray(json.layers) && json.layers.length ? json.layers : def.layers,
      points: { ...def.points, ...((json.points as Record<string, unknown>) ?? {}) },
      fromFile: true,
    };
    // A world width change invalidates default layer widths; recompute any missing widths.
    out.layers = out.layers.map((l) => ({
      ...l,
      width: l.width ?? layerWidth(out.width, l.scrollFactor),
      height: l.height ?? 720,
    }));
    if (world === 'lake' && !out.layers.some((l) => l.key === 'water')) {
      out.layers.push({ key: 'water', file: 'water.svg', scrollFactor: 1, depth: 35, width: out.width, height: 720 });
    }
    return out;
  } catch {
    return def;
  }
}
