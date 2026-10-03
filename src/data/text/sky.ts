/** The Silent Sky copy. Owned by the sky world. GDD §6. v2.2: captions only with gameplay meaning. */
export const SKY_TEXT = {
  /** the older traveller, sitting a little way back from the cliff edge, gazing up (v2.2 §C; addNpc(..., { pose: 'sit' })) */
  npc: ['I have walked every road there is.', 'This is where they all end.'],
  /** the cliff revelation's words (two beats, v2.2 §A); `clue` until the scene uses revelation.run({ words }) */
  words: ['You have looked everywhere.', 'Now it’s time to look within.'],
  clue: 'You have looked everywhere.',
  hint: 'Look up.',
  overlookName: 'the overlook',
  // screen readers only (nothing visible during a revelation)
  srStars: 'Stars appear, one by one.',
  srConstellation: 'The stars trace the way you came.',
  srWarmStar: 'A warm star shines where the lines end.',
  srTree: 'A lone tree appears on the horizon.',
};
