import { CYCLE, FOOT_HOLDS, RUNGS } from '../render/actors/pose';
import type { Player } from '../sim/player';

/** Two feet take turns in each cycle. */
const beatsAt = (cycles: number) => Math.floor(2 * cycles);

/** Whether a foot of the picture has come down on the floor or a rung on the way from one moment to the next. */
export function isFootDown(before: Pick<Player, 'mode' | 'phase' | 'y'>, { mode, phase, y }: Pick<Player, 'mode' | 'phase' | 'y'>): boolean {
  if (before.mode !== mode) return false;
  if (mode === 'ground') return beatsAt(before.phase / CYCLE) !== beatsAt(phase / CYCLE);
  if (mode !== 'ladder') return false;
  // On the way down the picture runs backwards: a foot takes hold where on the way up it lets go.
  const shift = y > before.y ? FOOT_HOLDS : 0;
  return beatsAt(-before.y / RUNGS - shift) !== beatsAt(-y / RUNGS - shift);
}
