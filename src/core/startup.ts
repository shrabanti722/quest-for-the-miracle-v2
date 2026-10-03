/** Which world the game opens on, and whether the start screen offers Continue. */
import { CHAPTERS, isWorldKey, JOURNEY } from '../data/chapters';
import { isReturnFromMeditation } from '../services/meditation';
import { gameState, type WorldKey } from './GameState';
import { save } from './Save';

/** `?scene=` (dev jump) wins, then `?return=clearing`, then the saved chapter, then the first chapter (the forest). */
export function firstWorld(): WorldKey {
  const want = gameState.params.get('scene');
  if (isWorldKey(want)) {
    if (want === 'clearing' && (gameState.params.get('warm') === '1' || isReturnFromMeditation())) gameState.warm = true;
    return want;
  }
  if (isReturnFromMeditation()) {
    save.setAfter(true);
    gameState.warm = true;
    return 'clearing';
  }
  if (save.existed) {
    if (save.data.chapter === 'clearing' && save.data.after) gameState.warm = true;
    return save.data.chapter;
  }
  return JOURNEY[0];
}

/** Start-screen options: Continue (with the chapter name) only for a real save and no dev jump. */
export function startOptions(): { hasSave: boolean; chapterName: string } {
  const jump = isWorldKey(gameState.params.get('scene'));
  const hasSave = save.existed && !jump;
  return { hasSave, chapterName: CHAPTERS[save.data.chapter].name };
}
