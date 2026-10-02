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
  continueOn: 'Continue to the plateau',
  dismissLine: 'Dismiss',
  quietName: 'the quiet traveller',

  // captions (sound cues, shown only with Captions on)
  capDoubles: 'footsteps that are not yours',
  capMotif: 'a familiar chime, near the stone',
  capFogLifts: 'the fog thins over a small path',

  // optional observations when a moving figure is tapped (never required)
  obsHurried: 'Always a little ahead.',
  obsReturning: 'Going back for something.',
  obsUncertain: 'This way… or that way.',
  obsQuiet: 'Sitting quietly by the stone.',

  // screen-reader scene notes
  srLoop: 'You are back at the split stone. The ground around the seated figure is clearer now.',
  srOpen: 'The fog thins. Below the stone, steps lead down to a small path and a bridge. The other figures keep walking.',
};
