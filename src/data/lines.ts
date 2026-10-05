/**
 * Shared UI copy (start screen, pause menu, help, movement hints, interaction
 * verbs, meditation states). World copy lives in data/text/<world>.ts, owned by
 * each world. All lines are proposed original copy for content review.
 */
export const LINES = {
  title: 'The Quest for the Miracle',
  /** v1's subtitle (v2.1: the beginning is v1's) */
  startSub: 'A quiet walk. Headphones welcome.',
  begin: 'Begin',
  continue: 'Continue',
  beginAnew: 'Begin anew',
  continueFrom: (chapter: string) => `Continue from ${chapter}`,
  loading: 'gathering the light…',
  /** iOS Safari only, once, on the start screen (pages cannot go full screen there) */
  iosFullscreenTip: 'For full screen: Share → Add to Home Screen',

  // pause menu
  pause: 'Pause',
  paused: 'Paused',
  resume: 'Resume',
  music: 'Music',
  ambience: 'Ambience',
  cues: 'Cues',
  captions: 'Captions',
  reduceMotion: 'Reduce motion',
  help: 'Help',
  restartChapter: 'Restart chapter',
  restartConfirm: 'Restart this chapter? What you found here will be forgotten; earlier chapters are kept.',
  restartYes: 'Restart',
  cancel: 'Cancel',
  exit: 'Exit to title',
  controlsKeys: 'Walk: arrow keys or WASD. Act: E or Space. Pause: Esc or P. Tab reaches the accessible actions.',
  controlsTouch: 'Tap where you want to go, or drag to walk. Tap the labelled button to act.',
  saveFailed: 'Progress can’t be saved on this device right now; you can keep playing.',
  welcomeBack: 'The journey waited for you.',

  // help and hints
  helpNothing: 'Walk on, or stop for a while near anything that catches your eye.',
  showTheWay: 'Show the way',
  dismiss: 'Dismiss',
  hintMoveKeys: 'Arrow keys or WASD to walk',
  hintMoveTouch: 'Tap where you want to go, or drag to walk',
  pressKey: 'E',

  /** the older traveller (every world but the clearing; accessible route: "Talk to the older traveller") */
  olderTraveller: 'the older traveller',

  // interaction verbs (zone labels: capitalised verbs)
  verbs: {
    listen: 'Listen',
    examine: 'Examine',
    sit: 'Sit',
    lookUp: 'Look up',
    touchWater: 'Touch the water',
    talk: 'Talk',
    continue: 'Continue',
  },
  moveTo: (what: string) => `Move to ${what}`,
  talkTo: (who: string) => `Talk to ${who}`,
  continueTo: (where: string) => `Continue to ${where}`,

  // meditation handoff (GDD §6, §11)
  invitation: 'You have travelled far. Rest here a while.',
  beginMeditation: 'Begin meditation',
  stayInClearing: 'Stay in the clearing',
  meditationFailed: 'The meditation couldn’t open.',
  tryAgain: 'Try again',
  meditationPlaceholder: 'The meditation would begin here.',
  returnToClearing: 'Return to the clearing',
};

export type Verb = (typeof LINES.verbs)[keyof typeof LINES.verbs];
