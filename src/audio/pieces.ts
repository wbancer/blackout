import type { Piece } from './piece';
import { LASTING, type LastingName } from './recipes-lasting';
import { SOUNDS, type SoundName } from './recipes';
import { pieceOf, TUNES, type TuneName } from './tunes';

export type PieceName = SoundName | LastingName | TuneName;

/** All that can be heard. What is needed first comes first. */
export const PIECES = {
  ...SOUNDS,
  ...LASTING,
  ...(Object.fromEntries(Object.entries(TUNES).reverse().map(([name, tune]) => [name, pieceOf(tune)])) as Record<TuneName, Piece>),
} as Record<PieceName, Piece>;
