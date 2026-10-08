/** Mountain of Echoes copy. Owned by the mountain world. GDD §4. v2.1: nature only. v2.2: captions only with gameplay meaning. */
export const MOUNTAIN_TEXT = {
  /** the older traveller at the foot of the climb (v2.2 §C) */
  npc: ['Many hurdles come on the way up.', 'Pause when you must, then keep going.'],
  /** the summit revelation's words (two beats, v2.2 §A) */
  words: ['You have come so far,', 'but were you ever far from it?'],
  /** caption as each of the two gusts gathers (it changes what the player should do: stop and let it pass) */
  capGust: 'a gust of wind is coming',
  hintSummit: 'Sit here a while.',
  /** after the summit, once the light starts to lead along the ridge */
  hintFollow: 'Follow the light.',
  edgeName: 'the edge of the summit',
  // accessible route (GDD §10)
  a11yClimb: 'Climb to the summit',
  a11ySit: 'Sit at the edge',
  a11yFollow: 'Follow the light to the cliff',
  // screen readers only (v2.2: no decorative captions; nothing visible during a revelation)
  srEdge: 'The path ends here, at the edge. A pebble tumbles down into the cloud.',
  srReveal: 'The wind dies away. The small warm light beside you grows brighter, and the cloud around the summit clears: the whole wide view opens below, and a level ridge runs on from the summit along the crest of the mountain.',
  srRelease: 'The light lifts from beside you and floats a step ahead along the ridge. It goes at your pace and waits when you stop. Follow it.',
  srRestored: 'The cloud has cleared from the summit. The small warm light waits a step ahead on the ridge.',
};
