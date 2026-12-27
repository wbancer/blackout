import type { Graphics } from 'pixi.js';
import { CROC_H, CROC_LENGTH, type Crocodile } from '../../sim/sewer/crocodile';
import { drawGlow, shade } from '../paint';
import { EYE_X, EYE_Y, gape, NOSE, sideOf } from './crocodile-pose';
import { drawLimb, inked, inkedRound, OUTLINE, outline } from './parts';

const GREEN = 0x63c447;
const DARK = shade(GREEN, -0.4);
const LIGHT = shade(GREEN, 0.45);
const RIDGE = 0x2f8a3a;
const BELLY = 0xdfe89a;
const MOUTH = 0xe0453f;
const THROAT = 0x6e1626;
const TOOTH = 0xffffff;
const EYE = 0xffe14a;

const TAIL = NOSE - CROC_LENGTH;
const HINGE = -30;
/** Units walked per radian of leg swing. */
const STRIDE = 11;
/** Turned farther than this it is seen from the front. */
const FRONT = 0.45;

/** The origin of `g` is on the floor, below the middle of its jaws. */
export function drawCrocodile(g: Graphics, croc: Readonly<Crocodile>, time: number): void {
  const side = sideOf(croc);
  g.clear();
  g.position.set(croc.x, croc.y);
  g.save();
  if (Math.abs(side) > FRONT) {
    g.scaleTransform(croc.facing * side, 1);
    drawFromSide(g, croc, time);
  } else {
    // It comes round to face whoever looks on.
    g.scaleTransform(Math.sqrt(1 - side * side), 1);
    drawFromFront(g);
  }
  g.restore();
}

function drawFromSide(g: Graphics, croc: Readonly<Crocodile>, time: number) {
  const { phase, mode } = croc;
  const swing = Math.sin(phase / STRIDE);
  const bob = mode === 'walking' ? Math.abs(swing) : 0;
  const lash = mode === 'walking' ? Math.sin(phase / 24) : Math.sin(time * 9);

  // Legs: those on the far side first, and diagonal ones together.
  const leg = (hip: number, turn: number, color: number) => {
    const foot = hip + 5 + turn * swing * 9;
    const lift = -Math.max(0, turn * Math.cos(phase / STRIDE)) * 5 * Number(mode === 'walking');
    drawLimb(g, [{ x: hip, y: -16 }, { x: foot - 5, y: -7 + lift }], 9, color);
    inkedRound(g, () => g.roundRect(foot - 11, -8 + lift, 19, 6, 3), color);
    for (const dx of [2, 6]) g.rect(foot + dx - 0.6, -7 + lift, 1.2, 4.5);
    g.fill(shade(color, -0.4));
  };
  leg(-40, 1, DARK);
  leg(-88, -1, DARK);

  // Tail and trunk in one piece, along the back to the neck and back along the belly.
  const tip = { x: TAIL + 3, y: -13 - 10 * lash };
  const back = -36 - bob;
  const alongBack = () =>
    g.moveTo(tip.x, tip.y).bezierCurveTo(TAIL + 18, -10 - 3 * lash, -112, back + 12, -92, back + 1).bezierCurveTo(-76, back - 4, -56, back - 2, -38, back + 1);
  const trunk = () =>
    alongBack().lineTo(-24, -36).lineTo(-24, -9).bezierCurveTo(-48, -4, -84, -4, -100, -9).bezierCurveTo(-118, -10, TAIL + 20, -1 - 3 * lash, tip.x, tip.y).closePath();
  inked(g, trunk, GREEN);
  // Darker below, with the belly under it.
  g.moveTo(-24, -22).bezierCurveTo(-50, -17, -84, -17, -104, -18).bezierCurveTo(-118, -13, TAIL + 24, -7 - 3 * lash, tip.x + 4, tip.y + 1);
  g.bezierCurveTo(TAIL + 20, -2 - 3 * lash, -118, -10, -100, -9).bezierCurveTo(-84, -4, -48, -4, -24, -9).closePath().fill(DARK);
  g.moveTo(-26, -10).bezierCurveTo(-48, -5, -84, -5, -100, -10).bezierCurveTo(-84, -16, -48, -17, -26, -16).closePath().fill(BELLY);
  for (let x = -90; x < -34; x += 10) g.moveTo(x, -14.5).lineTo(x + 1.5, -7);
  g.stroke({ width: 1.5, color: DARK });
  // The ridge gets lower towards the tip of the tail.
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const x = -40 - 84 * t;
    const y = back + 2 + (t > 0.6 ? (t - 0.6) * 46 - 3 * lash * (t - 0.6) : 0);
    g.poly([x - 6, y + 2, x - 2.5, y - 8 + 3 * t, x + 5, y + 1]).fill(RIDGE).stroke({ width: 2, color: OUTLINE, join: 'round' });
  }
  g.moveTo(-94, back + 5).bezierCurveTo(-76, back + 1, -56, back + 2, -38, back + 5).stroke({ width: 2.2, color: LIGHT, cap: 'round' });
  for (const [x, y] of [[-52, -25], [-66, -27], [-59, -21], [-80, -25], [-94, -23]] as const) g.circle(x, y, 2.3);
  g.fill(RIDGE);
  leg(-46, -1, GREEN);
  leg(-94, 1, GREEN);
  drawHead(g, gape(croc, time));
}

const between = (from: number, to: number, t: number) => from + (to - from) * t;

/** Height of the edges of both jaws at a tooth, from which it sticks out. */
function teethAt(i: number, open: number) {
  const t = 0.22 + i * 0.165;
  return { x: between(HINGE, NOSE, t), up: between(-22, -18 - 12 * open, t), low: between(-13, -18 + 8 * open, t) };
}

/** The head, whose jaws open round a hinge below the eye. */
function drawHead(g: Graphics, open: number) {
  const top = -24 - 12 * open;
  const bottom = -15 + 8 * open;
  // From the hinge to the tips of both jaws.
  g.poly([HINGE + 4, -24, NOSE - 5, top + 6, NOSE - 6, bottom - 3, HINGE + 4, -12]).fill(open > 0.3 ? THROAT : OUTLINE);
  g.moveTo(HINGE + 8, -16).quadraticCurveTo(-4, bottom - 10, NOSE - 12, bottom - 3).lineTo(HINGE + 8, -11).fill(MOUTH);
  // The jaws have no outline where they go over into the neck.
  const lower = () =>
    g.moveTo(HINGE, -18).lineTo(HINGE + 6, -13).lineTo(NOSE - 5, bottom - 2).quadraticCurveTo(NOSE, bottom, NOSE - 5, bottom + 4).quadraticCurveTo(-4, bottom + 7, HINGE - 4, -5).closePath();
  inked(g, lower, BELLY);
  g.moveTo(NOSE - 6, bottom + 3).quadraticCurveTo(-4, bottom + 6, HINGE, -7).lineTo(HINGE + 2, -10).quadraticCurveTo(-4, bottom + 2, NOSE - 6, bottom + 1).closePath().fill(shade(BELLY, -0.28));
  const upper = () => {
    g.moveTo(HINGE - 10, -36).quadraticCurveTo(EYE_X, -46, EYE_X + 11, -36).lineTo(4, between(-33, top - 2, 0.6));
    g.lineTo(NOSE - 14, top - 1).quadraticCurveTo(NOSE - 8, top - 8, NOSE - 2, top - 1).quadraticCurveTo(NOSE + 2, top + 5, NOSE - 4, top + 7);
    return g.lineTo(HINGE + 4, -21);
  };
  upper().stroke(outline);
  upper().lineTo(HINGE - 12, -14).closePath().fill(GREEN);
  g.moveTo(EYE_X + 12, -33).lineTo(4, between(-33, top - 2, 0.6) + 3).lineTo(NOSE - 13, top + 2).stroke({ width: 2.2, color: LIGHT, cap: 'round', join: 'round' });
  g.circle(NOSE - 6, top - 1, 1.9).fill(OUTLINE);

  // Its teeth are what kills: large, white, and over everything.
  for (let i = 0; i < 5; i++) {
    const { x, up, low } = teethAt(i, open);
    g.poly([x - 4.6, up - 1.5, x + 4.6, up - 1.5, x + 0.5, up + 8.5]).poly([x - 1, low + 1.5, x + 7.4, low + 1.5, x + 3.4, low - 7.5]);
  }
  g.fill(TOOTH).stroke({ width: 1.3, color: OUTLINE, join: 'round' });
  g.ellipse(EYE_X, EYE_Y, 6.8, 5.8).fill(EYE).stroke({ width: 2.2, color: OUTLINE });
}

/** Head on, in the middle of a turn: its mouth is open. */
function drawFromFront(g: Graphics) {
  for (const side of [-1, 1]) inkedRound(g, () => g.roundRect(side * 21 - 9, -10, 18, 8, 4), DARK);
  inkedRound(g, () => g.ellipse(0, -21, 26, 18), DARK);
  inked(g, () => g.poly([-5, -37, 0, -CROC_H - 3, 5, -37]), RIDGE);
  for (const side of [-1, 1]) inkedRound(g, () => g.ellipse(side * 10, -37, 8, 7), GREEN);
  inkedRound(g, () => g.roundRect(-19, -36, 38, 32, 13), GREEN);
  g.roundRect(-15, -34.5, 30, 3, 1.5).fill(LIGHT);
  g.circle(-5, -26, 1.9).circle(5, -26, 1.9).fill(OUTLINE);
  g.roundRect(-15.5, -21, 31, 15, 6).fill(THROAT).stroke({ width: 2, color: OUTLINE }).ellipse(0, -8.6, 9, 3).fill(MOUTH);
  for (let x = -14; x < 13; x += 7) g.poly([x, -21, x + 7, -21, x + 3.5, -13]).poly([x + 1, -6, x + 6, -6, x + 3.5, -11.5]);
  g.fill(TOOTH).stroke({ width: 1.1, color: OUTLINE });
}

/** What is seen of it in the dark: its eyes, and the glint of its teeth. To be put over the darkness. */
export function drawCrocodileEyes(g: Graphics, croc: Readonly<Crocodile>, time: number): void {
  const { x, y, facing } = croc;
  const turned = sideOf(croc);
  const side = facing * turned;
  const front = Math.sqrt(1 - side * side);
  // Shut for a moment now and then, each in its own time.
  const blink = (time + x / 900) % 3.3 < 0.1 ? 0.15 : 1;
  g.clear();
  g.position.set(x, y);
  // The far one is seen a bit ahead of the near one.
  for (const [ahead, apart] of [[8, -10], [0, 10]] as const) {
    const ex = side * (EYE_X + ahead) + front * apart;
    const ey = EYE_Y - (ahead > 0 ? 1.5 * Math.abs(side) : 0);
    drawGlow(g, ex, ey, 21, EYE);
    g.ellipse(ex, ey, ahead > 0 ? 3.5 + front : 5, 4.8 * blink).fill(EYE).ellipse(ex + side * 1.5, ey, 1.4, 4 * blink).fill(OUTLINE);
  }
  if (Math.abs(turned) < 0.8) return;
  const open = gape(croc, time);
  for (let i = 0; i < 5; i++) {
    const { x: tx, up, low } = teethAt(i, open);
    g.poly([side * (tx - 3.6), up, side * (tx + 3.6), up, side * (tx + 0.5), up + 7]).poly([side * tx, low, side * (tx + 6.4), low, side * (tx + 3.4), low - 6]);
  }
  g.fill({ color: TOOTH, alpha: 0.5 });
}
