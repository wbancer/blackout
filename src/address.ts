import { startFrom } from './data/houses';
import type { Quality } from './render/light-map';
import type { Stage } from './sim/game';

/** Where a game begins. */
export interface Start {
  /** Of the house, or of the one before the sewer. */
  index: number;
  kind: Stage['kind'];
  /** It is over at once, and all houses are live. */
  isEnding: boolean;
  /** Whether its score and the houses that it reaches are saved. */
  isSaved: boolean;
}

/** A game as it is begun from the title. */
export const startAt = (index: number): Start => ({ index, kind: 'house', isEnding: false, isSaved: true });

/**
 * What the address asks for. `?house=2`, `?sewer=2` and `?ending` lead straight to the place, for trying things out, and
 * nothing of that is saved. `?seed=5` fixes all chance, `?quality=low` goes before the setting, and
 * `?fps` shows how fast the game runs.
 */
export function readAddress(search: string): { start: Start | null; seed: number | null; quality: Quality | null; showsPace: boolean } {
  const params = new URLSearchParams(search);
  const [index, kind] = startFrom(search);
  const [seed, quality] = [params.get('seed'), params.get('quality')];
  return {
    start: ['house', 'sewer', 'ending'].some((name) => params.has(name)) ? { index, kind, isEnding: params.has('ending'), isSaved: false } : null,
    seed: seed === null ? null : Number(seed),
    quality: quality === 'high' || quality === 'low' ? quality : null,
    showsPace: params.has('fps'),
  };
}
