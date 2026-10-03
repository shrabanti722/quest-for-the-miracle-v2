/** The Clearing copy. Owned by the clearing world. GDD §6 (the invitation itself is shared: LINES.invitation). No older traveller here. */
export const CLEARING_TEXT = {
  /** the awakening revelation's words (v2.2 §A: one beat, then, after a beat, the invitation) */
  words: ['The Miracle was never somewhere else.'],
  hint: 'Sit beneath the tree.',
  seatName: 'the stone beneath the tree',
  skipReveal: 'Skip reveal',
  /** accessible route: starts the ending, like Sit */
  continue: 'Continue',
  // screen readers only (nothing visible during a revelation)
  srReveal:
    'Leaves settle. A few stars show in the pool and trace the way you came; the tree’s veins glow faintly. A warm light shows within you, small lights gather to it, and it opens and fills the clearing.',
};
