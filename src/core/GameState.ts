import type { DeviceTier } from './DeviceTier';

/** Journey order: forest → lake → mountain → valley → sky → clearing. */
export type WorldKey = 'forest' | 'lake' | 'mountain' | 'valley' | 'sky' | 'clearing';

/** Cross-scene state for one run. */
export const gameState = {
  begun: false,
  forestSolved: false,
  lakeSolved: false,
  mountainSolved: false,
  valleySolved: false,
  skySolved: false,
  finaleReached: false,
  /** After the meditation handoff: warm, free-wander clearing. */
  warm: false,
  debug: false,
  tier: null as DeviceTier | null,
  params: new URLSearchParams(typeof location !== 'undefined' ? location.search : ''),
};

export const SCENE_FOR_WORLD: Record<WorldKey, string> = {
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
