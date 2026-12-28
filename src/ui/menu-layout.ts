import { WORLD_H } from '../sim/constants';
import type { Rect } from '../sim/terrain';
import type { ScreenName } from './menu';

interface Column {
  /** Left edge of the words, and top of the first entry. */
  x: number;
  y: number;
  w: number;
  /** From one entry to the next. */
  step: number;
  fontSize: number;
  /** Middle of the heading. */
  headingY: number;
  /** Where the cable comes from that marks the chosen entry. */
  cableFrom: number;
}

const BELOW = WORLD_H + 20;

/** Where the entries of each screen stand, in world units. */
export const COLUMNS: Record<ScreenName, Column> = {
  title: { x: 1350, y: 520, w: 500, step: 82, fontSize: 48, headingY: 0, cableFrom: 1046 },
  pause: { x: 760, y: 420, w: 520, step: 88, fontSize: 52, headingY: 330, cableFrom: BELOW },
  settings: { x: 620, y: 390, w: 760, step: 88, fontSize: 48, headingY: 300, cableFrom: BELOW },
  houses: { x: 760, y: 250, w: 520, step: 82, fontSize: 42, headingY: 160, cableFrom: BELOW },
  scores: { x: 380, y: 860, w: 520, step: 82, fontSize: 48, headingY: 160, cableFrom: BELOW },
  help: { x: 170, y: 886, w: 620, step: 62, fontSize: 38, headingY: 72, cableFrom: BELOW },
};

/** How far left of the words the cable goes up. */
const MARKER_GAP = 90;
export const markerX = (screen: ScreenName): number => COLUMNS[screen].x - MARKER_GAP;

export function boxOf(screen: ScreenName, index: number): Rect {
  const { x, y, w, step } = COLUMNS[screen];
  return { x, y: y + index * step, w, h: step };
}

/** Index of the entry at a place, if there is one. */
export function entryAt(screen: ScreenName, count: number, x: number, y: number): number | null {
  const box = boxOf(screen, 0);
  const index = Math.floor((y - box.y) / box.h);
  return x >= box.x && x <= box.x + box.w && index >= 0 && index < count ? index : null;
}

/** Beside the right edge of a column: how far the arrows around a value reach, and where its middle is. */
const ARROWS = { reach: 200, middle: 82 };

/** The arrow at a place in the line of a value, if there is one. Each one goes as far as the middle of the value. */
export function arrowAt(screen: ScreenName, x: number): 'left' | 'right' | null {
  const fromRight = COLUMNS[screen].x + COLUMNS[screen].w - x;
  return fromRight > ARROWS.reach ? null : fromRight > ARROWS.middle ? 'left' : 'right';
}
