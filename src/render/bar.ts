import type { Text } from 'pixi.js';
import { createText } from './paint';

/** The status bar at the top of the screen. */
export const BAR_H = 96;
/** The two lines of text in it. */
export const LINES = [31, 66] as const;
/** Left edge of what tells where he is. */
export const PLACE_X = 28;

export function createLabel(x: number, y: number, fontSize: number, fill: number): Text {
  const text = createText({ fontSize, fill, fontWeight: 'bold' });
  text.anchor.set(0, 0.5);
  text.position.set(x, y);
  return text;
}
