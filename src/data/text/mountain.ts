/** Mountain of Echoes copy. Owned by the mountain world. GDD §4. v2.1: nature only. v2.2: captions only with gameplay meaning. */
export const MOUNTAIN_TEXT = {
  /** the older traveller at the foot of the climb (v2.2 §C; place him with addNpc, docs/CHANGES-v2.2.md §D) */
  npc: ['I reached the top once. I came down to look again.', 'Up there, they say, you can see everything.', 'The wind is strong today. Let it pass.'],
  /** the summit revelation's words (two beats, v2.2 §A); `clue` until the scene uses revelation.run({ words }) */
  words: ['You came a long way.', 'Were you ever far from it?'],
  clue: 'You came a long way. Were you ever far from it?',
  hintSummit: 'Sit on the rock a while.',
  seatName: 'the flat rock',
  // accessible route (GDD §10)
  a11yClimb: 'Climb to the summit',
  a11ySit: 'Sit on the flat rock',
  // screen readers only (v2.2: no decorative captions; nothing visible during a revelation)
  srLightNear: 'A small warm light shows beside your shadow.',
  srConstellation: 'A small constellation of cyan-white stars shows above the ridge for a moment, then fades.',
  srPetals: 'Petals turn toward the valley.',
  srRestored: 'A stream of warm petals drifts down the trail toward the valley.',
};
