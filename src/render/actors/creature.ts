import type { Graphics } from 'pixi.js';
import { WARNING_SECONDS, type Creature } from '../../sim/sewer/creature';
import { drawGlow } from '../paint';

const SKIN = 0xb6e04a;
const BELLY = 0xf4f3b4;
const WING = 0xff8a3c;
const WING_BONE = 0xffd29a;
const OUTLINE = 0x2c3310;
const EYE = 0xffe14a;
const SHELL = 0xf7f0d2;

/** Wing beats per second. */
const BEATS = 5;
const EYE_X = 17;
const EYE_Y = -21;

/** The origin of `g` is the middle of its lowest edge. */
export function drawCreature(g: Graphics, { x, y, facing, mode, timer }: Readonly<Creature>, time: number): void {
  const hatching = mode === 'hatching';
  /** 1: wings up, -1: down. At first they still have to unfold. */
  const beat = Math.sin(2 * Math.PI * BEATS * (hatching ? 1.6 : 1) * time);
  const spread = hatching ? 0.45 + 0.55 * (1 - Math.max(0, timer) / WARNING_SECONDS) : 1;
  const outline = { width: 2.3, color: OUTLINE, join: 'round' } as const;
  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;

  const wing = (root: number, lean: number) => {
    const wrist = [root - 6 + lean, -17 - (12 + 17 * beat) * spread] as const;
    const tip = [root - 27 * spread + lean, -17 - 27 * beat * spread] as const;
    g.moveTo(root + 5, -15).lineTo(...wrist).lineTo(...tip);
    g.quadraticCurveTo(root - 17 + lean, -13 - 12 * beat * spread, root - 13 + lean, -8 - 8 * beat * spread);
    g.quadraticCurveTo(root - 7, -9 - 3 * beat, root - 5, -10).closePath().fill(WING).stroke(outline);
    g.moveTo(root + 5, -15).lineTo(...wrist).lineTo(...tip).moveTo(...wrist).lineTo(root - 13 + lean, -8 - 8 * beat * spread);
    g.stroke({ width: 1.8, color: WING_BONE, join: 'round' });
  };
  wing(4, 7);
  const lash = 4 * Math.sin(time * 14);
  g.moveTo(-10, -14).quadraticCurveTo(-24, -9, -36, -13 + lash).quadraticCurveTo(-24, -3, -8, -4).closePath().fill(SKIN).stroke(outline);
  g.poly([-36, -13 + lash, -43, -19 + lash, -42, -8 + lash]).fill(WING).stroke(outline);
  for (const foot of [-4, 5]) g.moveTo(foot, -4).lineTo(foot - 6, 1);
  g.stroke({ width: 3.5, color: OUTLINE, cap: 'round' });
  g.ellipse(0, -10, 14, 9).fill(SKIN).stroke(outline);
  g.ellipse(2, -6, 9, 4).fill(BELLY);
  // Head with an open snout: a crocodile yet to grow.
  const bite = 3 + 2 * Math.sin(time * 18);
  g.poly([14, -13, 33, -10 + bite / 2, 31, -7 + bite / 2, 13, -8]).fill(BELLY).stroke({ ...outline, width: 1.8 });
  g.moveTo(8, -12).quadraticCurveTo(8, -26, EYE_X, -26).quadraticCurveTo(23, -25, 25, -20).lineTo(35, -17 - bite / 2);
  g.quadraticCurveTo(37, -13 - bite / 2, 33, -13 - bite / 2).lineTo(14, -12).closePath().fill(SKIN).stroke(outline);
  g.poly([23, -14, 26, -14, 24.5, -10]).poly([28, -14.5, 31, -15, 29.5, -11]).fill(0xffffff);
  g.ellipse(EYE_X, EYE_Y, 4.6, 4.6).fill(EYE).stroke({ width: 1.8, color: OUTLINE });
  wing(-3, 0);
  // A piece of shell for a hat.
  if (hatching) g.poly([6, -25, 9, -34, 17, -37, 25, -33, 27, -25, 23, -28, 19, -24, 14, -28, 10, -24]).fill(SHELL).stroke(outline);
}

/** To be put over the darkness. */
export function drawCreatureEyes(g: Graphics, { x, y, facing }: Readonly<Creature>): void {
  g.clear();
  g.position.set(x + facing * EYE_X, y + EYE_Y);
  drawGlow(g, 0, 0, 18, EYE);
  g.circle(0, 0, 3.6).fill(EYE);
  g.ellipse(facing, 0, 1.2, 3).fill(OUTLINE);
}
