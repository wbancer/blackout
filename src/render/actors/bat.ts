import type { Graphics } from 'pixi.js';
import { BAT_H, type Bat } from '../../sim/house/enemies/bat';
import { drawGlow, shade } from '../paint';
import { inked, inkedLine, inkedRound, OUTLINE, outline } from './parts';

const FUR = 0x9a6ddb;
const WING = 0x6f43b6;
const BONES = 0xcfaaf8;
const EYE = 0xffe14a;

/** Wing beats per second. */
const BEATS = 3.2;
const MID = -BAT_H / 2;

/** The origin of `g` is the middle of its lowest edge. */
export function drawBat(g: Graphics, { x, y, facing, mode, crossing, ignoreFor }: Readonly<Bat>, time: number): void {
  g.clear();
  if (mode === 'away') return;
  const carrying = mode === 'carrying';
  // With its load it has to work harder.
  const turn = 2 * Math.PI * BEATS * (carrying ? 1.7 : 1) * time;
  g.position.set(x, y);
  g.scale.x = facing;
  // Leaning forwards on its way, and upright while it waits.
  g.rotation = !carrying && crossing ? 0.12 * facing : 0;
  for (const side of [-1, 1] as const) drawWing(g, side, turn);

  // Claws, which hold on to the player's hands.
  inkedLine(g, () => [-6, 6].forEach((dx) => g.moveTo(dx, -6).lineTo(dx + (carrying ? Math.sign(dx) * 5 : 0), carrying ? 4 : -1)), 2, BONES);
  inkedRound(g, () => g.ellipse(0, MID, 13, BAT_H / 2 - 2), FUR);
  g.ellipse(-3, MID + 5, 8.5, 9).fill(shade(FUR, -0.28)).ellipse(3, MID + 5, 6, 8).fill(shade(FUR, 0.3));
  for (const side of [-1, 1]) {
    inked(g, () => g.poly([side * 3 + 2, MID - 16, side * 12 + 2, MID - 32, side * 14 + 2, MID - 11]), FUR);
    g.poly([side * 6 + 2, MID - 17, side * 11 + 2, MID - 27, side * 12 + 2, MID - 14]).fill(shade(FUR, -0.4));
  }
  inkedRound(g, () => g.circle(2, MID - 9, 12), FUR);
  g.moveTo(-6, MID - 16).quadraticCurveTo(1, MID - 22, 9, MID - 17).stroke({ width: 2.2, color: shade(FUR, 0.45), cap: 'round' });
  // For a while after a drop it is tired of him, and looks like it.
  const sated = !carrying && ignoreFor > 0;
  for (const dx of [-2, 8]) {
    if (!sated) drawGlow(g, dx, MID - 10, 13, EYE);
    g.ellipse(dx, MID - 10, 4.2, sated ? 2.2 : 4.8).fill(EYE).ellipse(dx + 1, MID - 10, 1.5, sated ? 1.8 : 3.6).fill(OUTLINE);
  }
  if (sated) {
    g.moveTo(-1, MID - 2.5).lineTo(8, MID - 2.5).stroke({ width: 1.8, color: OUTLINE, cap: 'round' });
    return;
  }
  // Fangs in an open mouth.
  g.ellipse(3.5, MID - 1.2, 5.8, 3.6).fill(0x5a1230).stroke({ width: 1.5, color: OUTLINE });
  g.poly([-0.5, MID - 4, 2.8, MID - 4, 1.2, MID + 1.6]).poly([4.4, MID - 4, 7.7, MID - 4, 6, MID + 1.6]).fill(0xffffff);
}

/** Three fingers with skin between them. On the way up the wing is drawn in, on the way down it is wide. */
function drawWing(g: Graphics, side: -1 | 1, turn: number) {
  /** 1: up, -1: down. */
  const beat = Math.sin(turn);
  const drawnIn = Math.max(0, Math.cos(turn));
  const shoulder = [side * 9, MID - 5] as const;
  const wrist = [side * (34 - 5 * drawnIn), MID - 8 - 24 * beat] as const;
  const tip = [side * (66 - 14 * drawnIn), MID + 2 - 14 * beat + 6 * drawnIn] as const;
  const sag = 12 - 6 * beat;
  const middle = [side * (46 - 8 * drawnIn), MID + sag + 5 - 8 * beat] as const;
  const inner = [side * (27 - 3 * drawnIn), MID + sag + 5 - 4 * beat] as const;
  // Three bows along the lower edge.
  const skin = () =>
    g.moveTo(...shoulder).lineTo(...wrist).lineTo(...tip)
      .quadraticCurveTo((tip[0] + middle[0]) / 2, middle[1] - 6, ...middle)
      .quadraticCurveTo((middle[0] + inner[0]) / 2, inner[1] - 7, ...inner)
      .quadraticCurveTo(side * 17, inner[1] - 8, side * 9, MID + 9)
      .closePath();
  inked(g, skin, WING);
  g.moveTo(...wrist).lineTo(...middle).quadraticCurveTo((middle[0] + inner[0]) / 2, inner[1] - 7, ...inner).closePath().fill(shade(WING, -0.25));
  g.moveTo(...wrist).lineTo(...middle).moveTo(...wrist).lineTo(...inner).stroke({ width: 1.8, color: shade(BONES, -0.2), cap: 'round' });
  g.moveTo(...shoulder).lineTo(...wrist).lineTo(...tip).stroke({ width: 2.6, color: BONES, cap: 'round', join: 'round' });
  g.moveTo(...wrist).lineTo(wrist[0] + side * 2, wrist[1] - 6).stroke({ ...outline, width: 3 });
}
