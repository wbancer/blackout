import type { GameState } from '../sim/game';
import type { Words } from '../ui/words';

/** So long the name of a new place is to be read. */
export const ARRIVAL_SECONDS = 1.8;

export interface OverlayText {
  title: string;
  score: string;
  /** Tells the key that leads on, if there is one. */
  prompt: string;
}

/** The words over the picture, if there are any, so many seconds after he has come to the present place. `isBest`: no score was ever higher. */
export function overlayText({ status, score, lives, lockedFor, houses, houseIndex, stage }: GameState, seconds: number, words: Words, isBest: boolean): OverlayText | null {
  if (status === 'playing') {
    const title = passing();
    return title === null ? null : { title, score: '', prompt: '' };
  }
  // The last words come when all is lit.
  if (status === 'won' && lockedFor > 0) return null;
  const [title, prompt] = {
    houseComplete: [`House ${houses[houseIndex]!.number} complete`, words.goOn],
    gameOver: ['Game over', words.over],
    won: ['All houses are live!', words.over],
  }[status] as [string, string];
  return { title, score: `Score ${score}${isBest && status !== 'houseComplete' ? '    New best!' : ''}`, prompt: lockedFor > 0 ? '' : prompt };

  /** What does not stop him. */
  function passing(): string | null {
    if (stage.player.mode === 'dead') return lives === 0 ? null : lives === 1 ? 'Last life' : `${lives} lives left`;
    if (seconds >= ARRIVAL_SECONDS) return null;
    return stage.kind === 'house' ? `House ${stage.def.number}` : `Find house ${stage.layout.goal.number}`;
  }
}
