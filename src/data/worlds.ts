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

export interface ForestPoints {
  npc: Pt;
  chime: Pt;
  falseGlimmers: Pt[];
  hiddenLights: Pt[];
  exitMist: Pt;
}
export interface LakePoints {
  shore: { x0: number; x1: number };
  waterTop: number;
  stones: Pt[];
  reflectionAxisY: number;
  npc: Pt;
}
export interface VillagePoints {
  well: Pt;
  wellWater: Pt;
  npc: Pt;
}
export interface ClearingPoints {
  tree: Pt;
  center: Pt;
}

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

const DEFAULTS: Record<WorldKey, Omit<WorldLayout, 'fromFile'>> = {
  village: {
    world: 'village',
    width: 2400,
    height: 720,
    band: [540, 630],
    spawn: { x: 250, y: 592 },
    exit: { x: 2290 },
    tint: { ambient: '#f1d6c4', shadow: '#232a4a' },
    layers: stdLayers(2400),
    points: {
      well: { x: 430, y: 552 },
      wellWater: { x: 430, y: 515 },
      npc: { x: 1000, y: 574 },
    } satisfies VillagePoints,
  },
  forest: {
    world: 'forest',
    width: 3840,
    height: 720,
    band: [540, 630],
    spawn: { x: 160, y: 590 },
    exit: { x: 3720 },
    tint: { ambient: '#f6e9ff', shadow: '#3a2f5c' },
    layers: stdLayers(3840),
    points: {
      npc: { x: 560, y: 572 },
      chime: { x: 3330, y: 566 },
      falseGlimmers: [
        { x: 1380, y: 548 },
        { x: 2240, y: 618 },
        { x: 2760, y: 552 },
      ],
      hiddenLights: [
        { x: 1700, y: 470 },
        { x: 2150, y: 440 },
        { x: 2600, y: 480 },
        { x: 3000, y: 450 },
        { x: 3250, y: 470 },
      ],
      exitMist: { x: 3560, y: 580 },
    } satisfies ForestPoints,
  },
  lake: {
    world: 'lake',
    width: 3200,
    height: 720,
    band: [540, 630],
    spawn: { x: 160, y: 590 },
    exit: { x: 3080 },
    tint: { ambient: '#fff0dc', shadow: '#3b3050' },
    layers: stdLayers(3200, [{ key: 'water', file: 'water.svg', scrollFactor: 1, depth: 35, width: 3200, height: 720 }]),
    points: {
      shore: { x0: 1120, x1: 1460 },
      waterTop: 470,
      reflectionAxisY: 470,
      stones: [1560, 1680, 1800, 1920, 2040, 2160, 2280, 2400].map((x, i) => ({ x, y: 596 + Math.sin(i * 1.3) * 10 })),
      npc: { x: 620, y: 580 },
    } satisfies LakePoints,
  },
  clearing: {
    world: 'clearing',
    width: 2560,
    height: 720,
    band: [540, 630],
    spawn: { x: 160, y: 590 },
    exit: { x: 99999 },
    tint: { ambient: '#fff6e6', shadow: '#40365a' },
    layers: stdLayers(2560),
    points: {
      tree: { x: 1500, y: 548 },
      center: { x: 1280, y: 590 },
    } satisfies ClearingPoints,
  },
  // Mountain / valley / sky: layout.json (tools/art/<world>.py) is the source of truth;
  // each scene keeps its own typed point defaults, so these are only a safe fallback.
  mountain: plainWorld('mountain', 4800, '#fff1e2', '#33395e'),
  valley: plainWorld('valley', 3600, '#e9e6f4', '#3a3a5e'),
  sky: plainWorld('sky', 3000, '#c9c8f0', '#14183a'),
};

function plainWorld(world: WorldKey, width: number, ambient: string, shadow: string): Omit<WorldLayout, 'fromFile'> {
  return {
    world,
    width,
    height: 720,
    band: [540, 630],
    spawn: { x: 160, y: 590 },
    exit: { x: width - 120 },
    tint: { ambient, shadow },
    layers: stdLayers(width),
    points: {},
  };
}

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
