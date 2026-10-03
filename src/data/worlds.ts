/**
 * Typed loader for public/assets/<world>/layout.json (see docs/ASSET-CONTRACT.md).
 * Missing files or fields fall back to built-in defaults so the engine always runs.
 */
import type { CosmicInfo } from '../core/CosmicSky';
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
  /** the cosmic sky's stars / horizon (tools/gen-art.py cosmic_sky()); absent for old skies */
  cosmic?: CosmicInfo;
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

export interface ForestPoints {
  /** the older traveller at the trailhead (v2.2 §C lines in text/forest.ts) */
  npc: Pt;
  /** where the chime's cord meets the old pine's low branch */
  chime: Pt;
  /** the old pine (trunk base) */
  tree: Pt;
  /** the brook in the meadow below the path */
  stream: Span & { y: number };
  /** the warm light in the brook, beside the path */
  glint: Pt;
  /** whispering gold fireflies off the trail */
  glimmers: Pt[];
  exitMist: Pt;
}
export const FOREST_POINTS: ForestPoints = {
  npc: { x: 470, y: 578 },
  chime: { x: 2140, y: 318 },
  tree: { x: 1975, y: 548 },
  stream: { x0: 760, x1: 1600, y: 646 },
  glint: { x: 1150, y: 664 },
  glimmers: [
    { x: 560, y: 470 },
    { x: 1300, y: 486 },
    { x: 1820, y: 470 },
    { x: 2320, y: 500 },
  ],
  exitMist: { x: 2430, y: 560 },
};

export interface LakePoints {
  /** the shoreline zone (stillness / Sit) */
  shore: Span;
  waterTop: number;
  reflectionAxisY: number;
  /** the broad stepping stones, submerged until the water settles */
  stones: Pt[];
  /** the plain weathered standing rock on the shore (the observation spot) */
  standingStone: Pt;
  /** the far bank's glowing flowers (the crossing marker; v2.1 replaces the old lantern) */
  farMarker?: Pt | null;
  /** where the crossing ends on the far bank */
  landing: Pt;
  /** the low sun's sky-layer x (the glitter on the water sits under it) */
  sunX: number;
  /** v2.2: the older traveller, just after the entry, before the shore (under the blossom tree) */
  npc?: Pt;
}
export const LAKE_POINTS: LakePoints = {
  shore: { x0: 360, x1: 690 },
  waterTop: 455,
  reflectionAxisY: 455,
  stones: [
    { x: 800, y: 602 },
    { x: 940, y: 594 },
    { x: 1080, y: 604 },
    { x: 1220, y: 596 },
    { x: 1360, y: 606 },
    { x: 1500, y: 597 },
  ],
  standingStone: { x: 480, y: 548 },
  farMarker: { x: 1745, y: 556 },
  landing: { x: 1690, y: 598 },
  sunX: 860,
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
  overlook: { x: 960, y: 562 },
  smallOverlooks: [
    { x: 520, y: 560 },
    { x: 1420, y: 560 },
  ],
  warmStar: { x: 962, y: 380 },
  tree: { x: 962, y: 446 },
  horizonY: 448,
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
  tree: { x: 700, y: 566 },
  seat: { x: 822, y: 568 },
  pool: { x: 1210, y: 664, rx: 236, ry: 36 },
  veins: { x: 550, y: 280, w: 300, h: 320 },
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
  forest: world('forest', {
    width: 2600,
    height: 720,
    band: [540, 630],
    spawn: { x: 150, y: 590 },
    exit: { x: 2510 },
    tint: { ambient: '#ffe9d2', shadow: '#2e2a62' },
    points: { ...FOREST_POINTS },
  }),
  lake: world('lake', {
    width: 2200,
    height: 720,
    band: [548, 640],
    spawn: { x: 140, y: 596 },
    exit: { x: 2060 },
    tint: { ambient: '#ffe8ee', shadow: '#2e2a62' },
    points: { ...LAKE_POINTS },
  }),
  mountain: world('mountain', {
    width: 2600,
    height: 720,
    band: [596, 640],
    spawn: { x: 150, y: 614 },
    exit: { x: 2520 },
    tint: { ambient: '#ffe6c8', shadow: '#2e2a62' },
    points: {}, // MountainScene defaultPoints()
  }),
  valley: world('valley', {
    width: 2500,
    height: 720,
    band: [490, 672],
    spawn: { x: 110, y: 606 },
    exit: { x: 2410 },
    tint: { ambient: '#eeeaff', shadow: '#2e2a62' },
    points: {}, // scenes/valley/layout.ts DEFAULT_POINTS
  }),
  sky: world('sky', {
    width: 2000,
    height: 720,
    band: [548, 640],
    spawn: { x: 150, y: 600 },
    exit: { x: 1900 },
    tint: { ambient: '#f6e6ee', shadow: '#2e2a62' },
    points: { ...SKY_POINTS },
  }),
  clearing: world('clearing', {
    width: 1800,
    height: 720,
    band: [548, 626],
    spawn: { x: 160, y: 598 },
    exit: { x: 99999 },
    tint: { ambient: '#ffe8d6', shadow: '#2e2a62' },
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
