/**
 * Valley of Thoughts copy. Owned by the valley world. GDD §4, §5.
 * The essential lines are `loop`, `sitBeside` and the revelation's `words`; everything else is
 * the older traveller's lines, an optional observation, an accessible label or a screen-reader note.
 */
export const VALLEY_TEXT = {
  /** the older traveller at the entrance, before the fog (v2.2 §C; place him with addNpc, docs/CHANGES-v2.2.md §D) */
  npc: ['Careful. The mist here has a way of bringing you back.', 'Every path looks like the way.', 'When you tire of walking, sit with the one who is still.'],
  /** the revelation's words (one beat, after a 2–3 s pause following the light; v2.2 §A) */
  words: ['Not every thought is a path.'],

  // the essential lines (they fade in and out softly: overlay.npcLine / overlay.hint)
  loop: 'This stone again.',
  sitBeside: 'Sit beside the traveller.',

  // accessible route (screen readers / keyboard)
  approachStone: 'Approach the stone',
  quietName: 'the quiet traveller',

  // optional observations when a moving figure is tapped (never required)
  obsHurried: 'Always a little ahead.',
  obsReturning: 'Going back for something.',
  obsUncertain: 'This way… or that way.',
  obsQuiet: 'Sitting quietly by the stone.',

  // screen-reader scene notes
  srPeel: 'A pale copy of you steps out of you and hurries on into the fog.',
  srLoopFirst: 'The fog closes in, and you are back at the split stone with the white flower.',
  srQuiet: 'One more pale copy steps out of you. It walks slowly to the flat rock beside the stone and sits down there, still, with a steady light.',
  srLoop: 'The fog closes in, and you are back at the split stone with the white flower. The ground around the seated figure is clearer now.',
  srOpen:
    'The seated figure turns to you and its light becomes yours. The fog lifts from where you sit: below the stone, rock ledges lead down to a small path and stepping stones across the stream. The other figures stop and turn toward the light.',
  srRelease: 'The way down from the stone is open. The other figures walk on, fainter.',
};
