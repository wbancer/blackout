import { CORRIDOR_H } from '../sim/house/layout';
import type { Side } from '../sim/house/wiring';

/** Where a socket sits: the surface of the floor or of the ceiling. */
export const socketY = (floor: number, side: Side): number => (side === 'down' ? floor : floor - CORRIDOR_H);
