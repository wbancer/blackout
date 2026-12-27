import type { Graphics } from 'pixi.js';
import { WARNING_SECONDS, type Creature } from '../../sim/sewer/creature';
import { drawGlow, shade } from '../paint';
import { CREATURE_EYE } from './creature-pose';
import { inked, inkedLine, inkedRound, OUTLINE } from './parts';

const SKIN = 0xb2dc46;
const SKIN_DARK = shade(SKIN, -0.36);
const BELLY = 0xf4f3b4;
const WING = 0xff7a2e;
const WING_BONE = 0xffd29a;
const EYE = 0xffe14a;
const SHELL = 0xf7f0d2;

/** Wing beats per second. */
const BEATS = 5;

/** The origin of `g` is the middle of its lowest edge. */
export function drawCreature(g: Graphics, { x, y, facing, mode, timer }: Readonly<Creature>, time: number): void {
  const hatching = mode === 'hatching';
  const turn = 2 * Math.PI * BEATS * (hatching ? 1.6 : 1) * time;
  // At first the wings still have to unfold.
  const spread = hatching ? 0.45 + 0.55 * (1 - Math.max(0, timer) / WARNING_SECONDS) : 1;
  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;

  drawWing(g, 5, turn, spread, true);
  const lash = 4 * Math.sin(time * 14);
  inked(g, () => g.moveTo(-10, -14).quadraticCurveTo(-24, -9, -36, -13 + lash).quadraticCurveTo(-24, -3, -8, -4).closePath(), SKIN);
  inked(g, () => g.poly([-35, -13 + lash, -43, -19 + lash, -42, -8 + lash]), WING);
  inkedLine(g, () => [-4, 5].forEach((foot) => g.moveTo(foot, -4).lineTo(foot - 6, 0)), 1.8, SKIN_DARK);
  inkedRound(g, () => g.ellipse(0, -10, 14, 9), SKIN);
  g.ellipse(-1, -6.5, 11, 4.5).fill(SKIN_DARK).ellipse(3, -6, 8.5, 3.6).fill(BELLY);

  // Head with an open snout full of teeth: a crocodile yet to grow.
  const bite = 5 + 2.5 * Math.sin(time * 18);
  g.poly([13, -14, 34, -15 - bite / 2, 32, -8 + bite / 2, 13, -8]).fill(0x7e1628);
  inked(g, () => g.poly([12, -11, 32, -9 + bite / 2, 31, -5.5 + bite / 2, 12, -6]), BELLY);
  const { x: ex, y: ey } = CREATURE_EYE;
  const head = () =>
    g.moveTo(8, -12).quadraticCurveTo(8, -26, ex, -26).quadraticCurveTo(23, -25, 25, -20).lineTo(35, -17 - bite / 2).quadraticCurveTo(37, -13 - bite / 2, 33, -13 - bite / 2).lineTo(14, -12).closePath();
  inked(g, head, SKIN);
  g.moveTo(24, -18.4).lineTo(34, -15.8 - bite / 2).stroke({ width: 1.8, color: shade(SKIN, 0.5), cap: 'round' });
  for (const [at, up] of [[21, 0], [26, 0.45], [31, 0.8]] as const) g.poly([at - 2, -13 - (bite / 2) * up, at + 2, -13 - (bite / 2) * up, at + 0.5, -7.5 - (bite / 2) * up]);
  for (const at of [23.5, 28.5]) g.poly([at - 1.8, -9.4 + bite * 0.4, at + 1.8, -9.4 + bite * 0.4, at, -14 + bite * 0.4]);
  g.fill(0xffffff);
  g.ellipse(ex, ey, 4.8, 4.8).fill(EYE).stroke({ width: 2, color: OUTLINE });
  drawWing(g, -3, turn, spread, false);
  // A piece of shell for a hat.
  if (hatching) inked(g, () => g.poly([6, -25, 9, -34, 17, -37, 25, -33, 27, -25, 23, -28, 19, -24, 14, -28, 10, -24]), SHELL);
}

/** Two fingers with skin between them, which swing round the shoulder. */
function drawWing(g: Graphics, root: number, turn: number, spread: number, far: boolean) {
  g.save();
  g.translateTransform(root, -14);
  g.rotateTransform(0.35 - 0.95 * Math.sin(turn - (far ? 0.35 : 0)));
  // Drawn in on the way up.
  const width = spread * (1 - 0.22 * Math.max(0, Math.cos(turn)));
  g.scaleTransform(width, width);
  const skin = () =>
    g.moveTo(5, 1).lineTo(-9, -17).lineTo(-37, -20).quadraticCurveTo(-29, -9, -25, -3).quadraticCurveTo(-16, -5, -11, 5).quadraticCurveTo(-4, 2, 3, 5).closePath();
  inked(g, skin, far ? shade(WING, -0.35) : WING);
  if (!far) g.moveTo(-9, -17).lineTo(-25, -3).quadraticCurveTo(-16, -5, -11, 5).closePath().fill(shade(WING, -0.22));
  g.moveTo(-9, -17).lineTo(-25, -3).moveTo(-9, -17).lineTo(-11, 5).moveTo(5, 1).lineTo(-9, -17).lineTo(-37, -20);
  g.stroke({ width: 1.9, color: far ? shade(WING_BONE, -0.3) : WING_BONE, cap: 'round', join: 'round' });
  g.restore();
}

/** To be put over the darkness. */
export function drawCreatureEyes(g: Graphics, { x, y, facing }: Readonly<Creature>): void {
  g.clear();
  g.position.set(x + facing * CREATURE_EYE.x, y + CREATURE_EYE.y);
  drawGlow(g, 0, 0, 18, EYE);
  g.circle(0, 0, 3.8).fill(EYE).ellipse(facing, 0, 1.3, 3.2).fill(OUTLINE);
}
