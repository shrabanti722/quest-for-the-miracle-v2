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

export const JOURNEY: readonly WorldKey[] = ['village', 'forest', 'lake', 'mountain', 'valley', 'sky', 'clearing'];

export const CHAPTERS: Record<WorldKey, Chapter> = {
  village: {
    world: 'village',
    name: 'The Village',
    to: 'the village',
    describe: 'Dusk in a quiet village. A stone well stands near you, an older traveller rests by the path, and the road leads east toward the forest.',
  },
  forest: {
    world: 'forest',
    name: 'Forest of Whispers',
    to: 'the forest',
    describe: 'A green forest full of birdsong and drifting petals. Fireflies glimmer off the trail, and somewhere ahead a wind chime hangs from the low branch of a giant mossy tree.',
  },
  lake: {
    world: 'lake',
    name: 'Lake of Reflections',
    to: 'the lake',
    describe: 'The trail ends at the shore of a wide, still lake under a cloudy dusk sky. The far bank is out of reach across the water.',
  },
  mountain: {
    world: 'mountain',
    name: 'Mountain of Echoes',
    to: 'the mountain',
    describe: 'A broad trail climbs a mountainside in golden light, past wind ribbons, toward a lookout at the summit.',
  },
  valley: {
    world: 'valley',
    name: 'Valley of Thoughts',
    to: 'the valley',
    describe: 'A soft blue valley in mist. A split standing stone with one white flower stands at the centre, and paths curve away into the fog.',
  },
  sky: {
    world: 'sky',
    name: 'The Silent Sky',
    to: 'the plateau',
    describe: 'An open grassy plateau under a deep night sky. The ground is safe and simple; there is room to stop and look up.',
  },
  clearing: {
    world: 'clearing',
    name: 'The Clearing',
    to: 'the clearing',
    describe: 'A meadow with a lone great tree and a small pool at its roots. There is a place to sit beneath the tree.',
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
