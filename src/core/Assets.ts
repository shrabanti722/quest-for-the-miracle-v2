/** Loads shared (character, common, engine) and per-world textures, with placeholders. */
import Phaser from 'phaser';
import { commonPainters, engineTextures, travellerPainter, worldPainter } from '../art/placeholders';
import { assetBase, loadLayout, type LayerDef, type WorldLayout } from '../data/worlds';
import type { WorldKey } from './GameState';
import { TRAVELLER_FRAMES, SPRITE_OVERSAMPLE, travellerKey } from './Player';
import { loadLayerTexture, loadSprite, paintTiles, releasePrefix, type Pace, type TiledTexture } from './SvgLayerLoader';

export const assetReport: Record<string, 'svg' | 'placeholder'> = {};

export async function loadShared(textures: Phaser.Textures.TextureManager, Q: number): Promise<void> {
  const base = assetBase();
  const jobs: Promise<unknown>[] = [];
  for (const f of TRAVELLER_FRAMES) {
    jobs.push(
      loadSprite(textures, travellerKey(f), `${base}traveller/${f}.svg`, 64, 96, Q * SPRITE_OVERSAMPLE, travellerPainter(f)).then(
        (s) => (assetReport[`traveller/${f}`] = s),
      ),
    );
  }
  for (const [name, p] of Object.entries(commonPainters)) {
    const over = name === 'npc' || name === 'npc-sit' || name === 'chime' || name === 'stone' ? SPRITE_OVERSAMPLE : 1;
    jobs.push(
      loadSprite(textures, `common:${name}`, `${base}common/${name}.svg`, p.w, p.h, Q * over, p.paint).then((s) => (assetReport[`common/${name}`] = s)),
    );
  }
  for (const [name, p] of Object.entries(engineTextures)) {
    if (textures.exists(`engine:${name}`)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(p.w * Q);
    canvas.height = Math.round(p.h * Q);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(Q, Q);
    p.paint(ctx, 0, p.w);
    textures.addCanvas(`engine:${name}`, canvas);
  }
  await Promise.all(jobs);
}

export interface WorldAssets {
  layout: WorldLayout;
  layers: { def: LayerDef; tex: TiledTexture }[];
}

const pending = new Map<WorldKey, Promise<WorldAssets>>();
/** worlds loading in the background (during play), until a scene needs them now */
const background = new Set<WorldKey>();

/** Wait for the next frame to be drawn (a background load does one heavy step per frame). */
const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => window.setTimeout(r, 0)));

/**
 * Loads (or returns the in-flight load of) a world's layout + layer textures. A `background` load
 * (the next world, preloaded while the traveller walks) does its layers one at a time and one
 * heavy step per frame, so play stays smooth; asking for the same world without `background`
 * (its scene is starting) lets it finish at full speed.
 */
export function loadWorld(
  textures: Phaser.Textures.TextureManager,
  world: WorldKey,
  Q: number,
  maxTex: number,
  opts: { background?: boolean } = {},
): Promise<WorldAssets> {
  const existing = pending.get(world);
  if (existing) {
    if (!opts.background) background.delete(world);
    return existing;
  }
  if (opts.background) background.add(world);
  const pace: Pace = () => (background.has(world) ? nextFrame() : Promise.resolve());
  const job = (async () => {
    const layout = await loadLayout(world);
    const base = `${assetBase()}${world}/`;
    const loadLayer = async (def: WorldLayout['layers'][number]): Promise<WorldAssets['layers'][number]> => {
      const painter = worldPainter(layout, def.key);
      const prefix = `world:${world}:${def.key}`;
      let tex = await loadLayerTexture(textures, prefix, base + def.file, def.width, def.height ?? 720, Q, maxTex, painter, pace);
      if (!tex) tex = paintTiles(textures, prefix, def.width, def.height ?? 720, Q, maxTex, () => {});
      assetReport[`${world}/${def.file}`] = tex.source;
      return { def, tex };
    };
    const defs = layout.layers;
    const layers: WorldAssets['layers'] = new Array(defs.length);
    // in the background: one layer after another; the rest at once when the world is needed now
    let i = 0;
    for (; i < defs.length && background.has(world); i++) layers[i] = await loadLayer(defs[i]);
    const rest = i;
    await Promise.all(defs.slice(rest).map(async (def, k) => (layers[rest + k] = await loadLayer(def))));
    return { layout, layers };
  })();
  pending.set(world, job);
  job.then(
    () => background.delete(world),
    () => {
      pending.delete(world);
      background.delete(world);
    },
  );
  return job;
}

export function releaseWorld(textures: Phaser.Textures.TextureManager, world: WorldKey): void {
  pending.delete(world);
  background.delete(world);
  releasePrefix(textures, `world:${world}:`);
}
