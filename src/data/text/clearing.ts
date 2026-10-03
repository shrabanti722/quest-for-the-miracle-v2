/** The Clearing copy. Owned by the clearing world. GDD §6 (the invitation itself is shared: LINES.invitation). No older traveller here. */
export const CLEARING_TEXT = {
  reveal: 'The Miracle was never somewhere else.',
  /** the awakening revelation's words (v2.2 §A: then, after a beat, the invitation) */
  words: ['The Miracle was never somewhere else.'],
  hint: 'Sit beneath the tree.',
  seatName: 'the stone beneath the tree',
  skipReveal: 'Skip reveal',
  /** accessible route: starts the ending, like Sit */
  continue: 'Continue',
  // screen readers only (nothing visible during a revelation)
  srRemember: 'A few stars show in the pool; the tree’s veins glow faintly.',
  srEcho: 'The reflected stars trace the way you came.',
  srLight: 'A warm light within you; small lights gather to it.',
  srBloom: 'The light within opens and fills the clearing.',
};
