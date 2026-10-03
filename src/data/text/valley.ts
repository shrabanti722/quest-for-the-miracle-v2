/**
 * Valley of Thoughts copy. Owned by the valley world. GDD §4, §5.
 * The three essential lines are `loop`, `sitBeside` and `clue`; everything else
 * is a very short caption, an optional observation or an accessible label.
 */
export const VALLEY_TEXT = {
  // the three essential lines
  loop: 'This stone again.',
  sitBeside: 'Sit beside the traveller.',
  clue: 'Not every thought is a path.',

  // accessible route (screen readers / keyboard)
  approachStone: 'Approach the stone',
  quietName: 'the quiet traveller',

  // captions (sound cues, shown only with Captions on)
  capDoubles: 'a soft breath; footsteps that are not yours',
  capWhoosh: 'a rush of air; the fog closes in',
  capMotif: 'a familiar tune, near the stone',
  capMerge: 'the familiar tune, very close',
  capFogLifts: 'the fog lifts',

  // optional observations when a moving figure is tapped (never required)
  obsHurried: 'Always a little ahead.',
  obsReturning: 'Going back for something.',
  obsUncertain: 'This way… or that way.',
  obsQuiet: 'Sitting quietly by the stone.',

  // screen-reader scene notes
  srPeel: 'A pale copy of you steps out of you and hurries on into the fog.',
  srLoop: 'The fog closes in, and you are back at the split stone with the white flower. The ground around the seated figure is clearer now.',
  srOpen:
    'The seated figure turns to you and its light becomes yours. The fog lifts from where you sit: below the stone, rock ledges lead down to a small path and stepping stones across the stream. The other figures keep walking.',
};
