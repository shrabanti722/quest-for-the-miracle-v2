/**
 * The journey: chapter order, display names, the next world, and a one-sentence
 * scene description per chapter (announced to screen readers on entry).
 * Every world scene's `next` comes from here (WorldScene.next).
 */
import type { WorldKey } from '../core/GameState';

export interface Chapter {
  world: WorldKey;
  /** Title card + pause menu name. */
  name: string;
  /** Short destination phrase for the accessible route ("Continue to the lake"). */
  to: string;
  /** One sentence for screen readers, announced when the chapter begins. */
  describe: string;
}

/** Owner, 4 October 2026: forest → lake → valley → mountain → the cliff (sky) → the clearing. */
export const JOURNEY: readonly WorldKey[] = ['forest', 'lake', 'valley', 'mountain', 'sky', 'clearing'];

export const CHAPTERS: Record<WorldKey, Chapter> = {
  forest: {
    world: 'forest',
    name: 'Forest of Whispers',
    to: 'the forest',
    describe: 'A forest trailhead in bright light under a deep blue sky, with tall rounded rock pillars, blossom trees and drifting petals. An older traveller rests by the path, a small brook runs beside it, and somewhere ahead a wind chime hangs from the low branch of an old pine.',
  },
  lake: {
    world: 'lake',
    name: 'Lake of Reflections',
    to: 'the lake',
    describe: 'The trail ends at the shore of a wide lake under a deep blue sky with a rose-lilac horizon. A breeze keeps the water restless, its reflection broken. The far bank is out of reach across the water.',
  },
  mountain: {
    world: 'mountain',
    name: 'Mountain of Echoes',
    to: 'the mountain',
    describe: 'A rocky trail climbs a mountainside in warm low light under a deep blue sky, past windswept pines and drifting petals, to a quiet summit above a sea of clouds.',
  },
  valley: {
    world: 'valley',
    name: 'Valley of Thoughts',
    to: 'the valley',
    describe: 'A green valley meadow in soft daylight under a deep blue sky with a pale periwinkle horizon. A split stone with one white flower stands at the centre, and paths curve away through drifting mist.',
  },
  sky: {
    world: 'sky',
    name: 'The Silent Sky',
    to: 'the cliff',
    describe: 'The mountain ridge runs on to a cliff edge above a sea of cloud, under the deepest blue sky of the journey, the Milky Way bright overhead. There is nowhere further to walk; there is room to stop and look up.',
  },
  clearing: {
    world: 'clearing',
    name: 'The Clearing',
    to: 'the clearing',
    describe: 'A sunlit meadow under a deep blue sky with a violet-peach horizon, a lone great tree and a small pool near its roots. There is a flat stone to sit on beneath the tree.',
  },
};

/** The world after `w`, or null at the end of the journey. */
export function nextWorld(w: WorldKey): WorldKey | null {
  const i = JOURNEY.indexOf(w);
  return i >= 0 && i < JOURNEY.length - 1 ? JOURNEY[i + 1] : null;
}

export const chapterName = (w: WorldKey): string => CHAPTERS[w].name;

export function isWorldKey(s: string | null | undefined): s is WorldKey {
  return !!s && (JOURNEY as readonly string[]).includes(s);
}
