import { JAWS_W, TURN_SECONDS, type Crocodile } from '../../sim/sewer/crocodile';

/** Everything is measured from the middle of the jaws, forwards. */
export const NOSE = JAWS_W / 2;
export const EYE_X = -25;
export const EYE_Y = -40;
/** Snaps per second. */
const SNAPS = 0.9;

/** How far it has turned: 1 seen from its side, 0 from the front, -1 from the other side. */
export const sideOf = ({ mode, timer }: Crocodile): number => (mode === 'turning' ? Math.cos(Math.PI * Math.min(1, 1 - timer / TURN_SECONDS)) : 1);

/** How wide the jaws are open, up to 1: slowly up, then shut at once. */
export function gape({ mode }: Crocodile, time: number): number {
  if (mode === 'startled') return 1;
  const t = (time * SNAPS) % 1;
  return t < 0.8 ? 0.3 + 0.7 * Math.sin((Math.PI / 2) * (t / 0.8)) : 1 - (t - 0.8) / 0.2;
}

/** The middle between its eyes. */
export const eyesOf = (croc: Crocodile): { x: number; y: number } => ({ x: croc.x + croc.facing * sideOf(croc) * EYE_X, y: croc.y + EYE_Y });
