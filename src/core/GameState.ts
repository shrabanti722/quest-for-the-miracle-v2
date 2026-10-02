import type { DeviceTier } from './DeviceTier';

/** Journey order (v2): village → forest → lake → mountain → valley → sky → clearing. See data/chapters.ts. */
export type WorldKey = 'village' | 'forest' | 'lake' | 'mountain' | 'valley' | 'sky' | 'clearing';

/**
 * Cross-scene state for one run (not persisted: see core/Save.ts for checkpoints
 * and discoveries).
 */
export const gameState = {
  begun: false,
  /** After the ending (Stay in the clearing / back from meditation): warm, free-wander clearing. */
  warm: false,
  debug: false,
  tier: null as DeviceTier | null,
  params: new URLSearchParams(typeof location !== 'undefined' ? location.search : ''),
};

export const SCENE_FOR_WORLD: Record<WorldKey, string> = {
  village: 'Village',
  forest: 'Forest',
  lake: 'Lake',
  mountain: 'Mountain',
  valley: 'Valley',
  sky: 'Sky',
  clearing: 'Clearing',
};

export function tier(): DeviceTier {
  if (!gameState.tier) throw new Error('Device tier not initialised');
  return gameState.tier;
}
