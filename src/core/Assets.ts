/** Loads shared (character, common, engine) and per-world textures, with placeholders. */
import Phaser from 'phaser';
import { commonPainters, engineTextures, travellerPainter, worldPainter } from '../art/placeholders';
import { assetBase, loadLayout, type LayerDef, type WorldLayout } from '../data/worlds';
import type { WorldKey } from './GameState';
import { TRAVELLER_FRAMES, SPRITE_OVERSAMPLE, travellerKey } from './Player';
import { loadLayerTexture, loadSprite, paintTiles, releasePrefix, type TiledTexture } from './SvgLayerLoader';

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

/** Loads (or returns the in-flight load of) a world's layout + layer textures. */
export function loadWorld(textures: Phaser.Textures.TextureManager, world: WorldKey, Q: number, maxTex: number): Promise<WorldAssets> {
  const existing = pending.get(world);
  if (existing) return existing;
  const job = (async () => {
    const layout = await loadLayout(world);
    const base = `${assetBase()}${world}/`;
    const layers = await Promise.all(
      layout.layers.map(async (def) => {
        const painter = worldPainter(layout, def.key);
        const prefix = `world:${world}:${def.key}`;
        let tex = await loadLayerTexture(textures, prefix, base + def.file, def.width, def.height ?? 720, Q, maxTex, painter);
        if (!tex) tex = paintTiles(textures, prefix, def.width, def.height ?? 720, Q, maxTex, () => {});
        assetReport[`${world}/${def.file}`] = tex.source;
        return { def, tex };
      }),
    );
    return { layout, layers };
  })();
  pending.set(world, job);
  job.catch(() => pending.delete(world));
  return job;
}

export function releaseWorld(textures: Phaser.Textures.TextureManager, world: WorldKey): void {
  pending.delete(world);
  releasePrefix(textures, `world:${world}:`);
}
