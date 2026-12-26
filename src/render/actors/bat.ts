import type { Graphics } from 'pixi.js';
import { BAT_H, type Bat } from '../../sim/house/enemies/bat';
import { drawGlow } from '../paint';

const FUR = 0x8f62cf;
const WING = 0x6a3fae;
const BONES = 0xc9a4f5;
const OUTLINE = 0x1c0f2e;
const EYE = 0xffe14a;

/** Wing beats per second. */
const BEATS = 3.2;

/** The origin of `g` is the middle of its lowest edge. */
export function drawBat(g: Graphics, { x, y, facing, mode }: Readonly<Bat>, time: number): void {
  g.clear();
  if (mode === 'away') return;
  const carrying = mode === 'carrying';
  // With its load it has to work harder. 1: wings up, -1: down.
  const beat = Math.sin(2 * Math.PI * BEATS * (carrying ? 1.7 : 1) * time);
  const mid = -BAT_H / 2;
  const outline = { width: 2.5, color: OUTLINE, join: 'round' } as const;
  g.position.set(x, y);
  g.scale.x = facing;
  g.rotation = carrying ? 0 : 0.08 * facing;

  for (const side of [-1, 1]) {
    const shoulder = [side * 9, mid - 5] as const;
    const wrist = [side * 34, mid - 8 - 24 * beat] as const;
    const tip = [side * (66 - 6 * Math.abs(beat)), mid + 2 - 12 * beat] as const;
    const sag = 12 - 6 * beat;
    g.moveTo(...shoulder).lineTo(...wrist).lineTo(...tip);
    // Three bows along the lower edge.
    g.quadraticCurveTo(side * 52, mid + sag - 12 * beat - 2, side * 45, mid + sag + 5 - 8 * beat);
    g.quadraticCurveTo(side * 34, mid + sag - 5 * beat - 2, side * 27, mid + sag + 5 - 4 * beat);
    g.quadraticCurveTo(side * 17, mid + sag - 3, side * 9, mid + 9).closePath();
    g.fill(WING).stroke(outline);
    g.moveTo(...shoulder).lineTo(...wrist).lineTo(...tip);
    g.moveTo(...wrist).lineTo(side * 45, mid + sag + 4 - 8 * beat).moveTo(...wrist).lineTo(side * 27, mid + sag + 4 - 4 * beat);
    g.stroke({ width: 2.5, color: BONES, cap: 'round', join: 'round' });
  }

  // Claws, which hold on to the player's hands.
  for (const dx of [-6, 6]) g.moveTo(dx, -6).lineTo(dx + (carrying ? Math.sign(dx) * 5 : 0), carrying ? 5 : 0);
  g.stroke({ width: 4, color: OUTLINE, cap: 'round' });
  g.ellipse(0, mid, 13, BAT_H / 2 - 2).fill(FUR).stroke(outline);
  for (const side of [-1, 1]) {
    g.poly([side * 3 + 2, mid - 17, side * 12 + 2, mid - 32, side * 14 + 2, mid - 12]).fill(FUR).stroke(outline);
  }
  g.circle(2, mid - 9, 12).fill(FUR).stroke(outline);
  for (const dx of [-2, 8]) {
    drawGlow(g, dx, mid - 10, 13, EYE);
    g.ellipse(dx, mid - 10, 4, 4.6).fill(EYE);
    g.ellipse(dx + 1, mid - 10, 1.4, 3.4).fill(OUTLINE);
  }
  g.moveTo(-1, mid - 3).lineTo(8, mid - 3).stroke({ width: 1.5, color: OUTLINE });
  g.poly([0, mid - 3, 3, mid - 3, 1.5, mid + 2, 5, mid - 3, 8, mid - 3, 6.5, mid + 2]).fill(0xffffff);
}
