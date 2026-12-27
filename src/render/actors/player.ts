import { Graphics } from 'pixi.js';
import { PLAYER_H, type Player } from '../../sim/player';
import { CABLE } from '../paint';
import { drawCrossedEye } from './parts';
import { ARM, bend, BOOT, HANDS, HEAD_TOP, LEG, shoulderOf, type Figure, type Foot, type Point, type Pose } from './pose';

const OUTLINE = 0x15111f;
const OVERALLS = 0x2f6fe0;
const OVERALLS_LIGHT = 0x6a9df5;
const OVERALLS_DARK = 0x1f4da6;
const REFLECTOR = 0xe4eef7;
const SHIRT = 0xf2efe6;
const SHIRT_DARK = 0xbfbcc4;
const SKIN = 0xf3bd92;
const SKIN_DARK = 0xd9946a;
const CAP = 0xffc22e;
const CAP_LIGHT = 0xffe493;
const CAP_DARK = 0xc98512;
const MOUTH = 0x8e4632;
const HAIR = 0xb0532a;
const HAIR_DARK = 0x86391c;
const LEATHER = 0x7a4722;
const LEATHER_DARK = 0x55301a;
const BOOTS = 0x9a6638;
const BOOTS_DARK = 0x6a4322;
const GLOVES = 0xe0a65a;
const GLOVES_DARK = 0xb57f3e;
const STEEL = 0xc3ccdb;

/** Of the dark line around him, on each side. */
const LINE = 2.4;
const outline = { width: 2 * LINE, color: OUTLINE, join: 'round', cap: 'round' } as const;

/** Units carried per radian of swinging. */
const SWAY = 45;

/** Fills what `shape` draws, with the dark line around it. */
function inked(g: Graphics, shape: () => void, color: number) {
  shape();
  g.stroke(outline);
  shape();
  g.fill(color);
}

/** A hard hat, seen from the side; `top` is its top. `look`: which way he looks, and how far his head is turned that way. */
export function drawCap(g: Graphics, top: number, look = 1): void {
  const shell = () => g.moveTo(-12.5, top + 9).bezierCurveTo(-13.5, top - 2.5, 13.5, top - 2.5, 12.5, top + 9).closePath();
  const [back, front] = [-12.5 * look, 20 * look];
  inked(g, shell, CAP);
  g.moveTo(-12, top + 8.5).bezierCurveTo(-12.5, top + 2, -9, top + 1.2, -5, top + 0.8).bezierCurveTo(-8.5, top + 3, -8.5, top + 6, -8.5, top + 8.5).fill(CAP_DARK);
  // The ridge from front to back, and light in front.
  g.moveTo(-8, top + 2.4).quadraticCurveTo(-1, top - 2.4, 6, top + 1.8).stroke({ width: 2.6, color: CAP_LIGHT, cap: 'round' });
  g.moveTo(5, top + 3.6).quadraticCurveTo(8.5, top + 4.4, 9.4, top + 7).stroke({ width: 1.8, color: CAP_LIGHT, cap: 'round' });
  // The brim, which sticks out in front.
  inked(g, () => g.moveTo(back, top + 8.8).lineTo(front * 0.55, top + 7.6).quadraticCurveTo(front * 0.9, top + 8, front, top + 11).lineTo(back, top + 11.4).closePath(), CAP_DARK);
}

/** Head and cap, seen from the side or (climbing) from behind; `top` is the top of the cap. */
export function drawHead(g: Graphics, top: number, { fromBehind = false, look = 1, eyes = 'open' }: Partial<Pick<Figure, 'fromBehind' | 'eyes'> & { look: number }> = {}): void {
  const middle = top - HEAD_TOP;
  const face = () => g.circle(0, middle, 11.5);
  if (fromBehind) {
    inked(g, face, HAIR);
    g.moveTo(-6, middle + 8.5).quadraticCurveTo(0, middle + 12, 6, middle + 8.5).stroke({ width: 3, color: HAIR_DARK });
    inked(g, () => g.moveTo(-12.5, top + 11).bezierCurveTo(-14, top - 3.5, 14, top - 3.5, 12.5, top + 11).closePath(), CAP);
    inked(g, () => g.roundRect(-15, top + 9.5, 30, 2.6, 1.3), CAP_DARK);
    inked(g, () => g.roundRect(-2.2, top - 1.4, 4.4, 9, 2), CAP_LIGHT);
    return;
  }
  const nose = () => g.moveTo(9 * look, middle - 1).lineTo(14 * look, middle + 3.6).lineTo(9 * look, middle + 5).closePath();
  inked(g, nose, SKIN);
  inked(g, face, SKIN);
  nose();
  g.fill(SKIN);
  // Hair at the back, and the ear.
  g.moveTo(-3 * look, middle - 6).lineTo(-10.8 * look, middle - 4).quadraticCurveTo(-11.5 * look, middle + 5, -7 * look, middle + 8).quadraticCurveTo(-4 * look, middle + 3, -3 * look, middle - 6).fill(HAIR);
  g.ellipse(-3.2 * look, middle + 1.5, 2.4, 3.2).fill(SKIN).stroke({ width: 1.3, color: SKIN_DARK });
  // A crooked smile.
  g.moveTo(5 * look, middle + 7.4).quadraticCurveTo(7 * look, middle + 8.4, 8.6 * look, middle + 6.6).stroke({ width: 1.4, color: MOUTH, cap: 'round' });
  const eye = { x: 5.6 * look, y: middle + 0.6 };
  if (eyes === 'crossed') drawCrossedEye(g, eye.x, eye.y, 3);
  else if (eyes === 'shut') g.moveTo(eye.x - 3, eye.y).quadraticCurveTo(eye.x, eye.y + 2.5, eye.x + 3, eye.y).stroke({ width: 1.8, color: OUTLINE, cap: 'round' });
  else {
    g.ellipse(eye.x, eye.y, 3.5, 4.3).fill(0xffffff);
    g.circle(eye.x + 1.3 * look, eye.y + 0.2, 2.2).fill(OUTLINE);
  }
  drawCap(g, top, look);
}

/** Headlamp on the front of the cap. */
function drawLamp(g: Graphics, top: number, look: number, lit = true) {
  g.moveTo(-12.5, top + 8).lineTo(11 * look, top + 7).stroke({ width: 3, color: LEATHER_DARK });
  inked(g, () => g.roundRect(10.5 * look - 4, top + 1, 8, 11, 3), 0x59606e);
  g.ellipse(14.5 * look, top + 6.5, 2.4, 4.6).fill(lit ? 0xfffbe0 : 0x8a90a0);
}

function drawBoot(g: Graphics, { x, y, tilt }: Foot, far: boolean) {
  const { heel, toe, ankle } = BOOT;
  g.save();
  g.translateTransform(x, y - ankle);
  g.rotateTransform(tilt);
  const boot = () =>
    g.moveTo(-heel + 1, -4).lineTo(4, -4).lineTo(4.5, 0).quadraticCurveTo(toe, 0, toe, ankle - LINE + 0.6).lineTo(-heel, ankle - LINE + 0.6).closePath();
  inked(g, boot, far ? BOOTS_DARK : BOOTS);
  g.rect(-heel - 0.5, ankle - LINE - 1.4, heel + toe + 0.5, 2).fill(LEATHER_DARK);
  if (!far) g.moveTo(-heel + 2.5, -2).lineTo(-heel + 2.5, 2).stroke({ width: 1.5, color: 0xc48d58 });
  g.restore();
}

/** Two bones and the joint between them. */
function drawLimb(g: Graphics, from: Point, joint: Point, to: Point, width: number, color: number) {
  const trace = () => g.moveTo(from.x, from.y).lineTo(joint.x, joint.y).lineTo(to.x, to.y);
  trace();
  g.stroke({ ...outline, width: width + 2 * LINE });
  trace();
  g.stroke({ width, color, cap: 'round', join: 'round' });
}

function drawLeg(g: Graphics, { hip, hips, feet, knees }: Pose, limb: 0 | 1, equal: boolean) {
  const far = limb === 0 && !equal;
  const sole = feet[limb];
  const from = { x: hip.x + hips[limb], y: hip.y };
  const to = { x: sole.x - 1, y: sole.y - BOOT.ankle - 2 };
  const knee = bend(from, to, LEG, knees[limb]);
  drawLimb(g, from, knee, to, 8.5, far ? OVERALLS_DARK : OVERALLS);
  if (!far) {
    // A patch on the knee, and light along the shin.
    g.moveTo(knee.x - 2.4, knee.y + 1).lineTo(to.x - 2.4, to.y - 1).stroke({ width: 1.6, color: OVERALLS_LIGHT, cap: 'round' });
  }
  drawBoot(g, sole, far);
}

function drawArm(g: Graphics, pose: Pose, limb: 0 | 1, equal: boolean) {
  const far = limb === 0 && !equal;
  const [from, hand] = [shoulderOf(pose, limb), pose.hands[limb]];
  drawLimb(g, from, bend(from, hand, ARM, pose.elbows[limb]), hand, 6, far ? SHIRT_DARK : SHIRT);
  inked(g, () => g.circle(hand.x, hand.y, 3.9), far ? GLOVES_DARK : GLOVES);
}

/** Runs clockwise as he lays it. */
function drawCoil(g: Graphics, x: number, y: number, angle: number, size = 1) {
  g.circle(x, y, 6.6 * size).stroke({ width: 5.4 * size + 2 * LINE, color: OUTLINE });
  g.circle(x, y, 6.6 * size).stroke({ width: 5.4 * size, color: CABLE });
  for (let i = 0; i < 3; i++) {
    const from = angle + (i * 2 * Math.PI) / 3;
    const r = (5.4 + i * 1.3) * size;
    g.moveTo(x + r * Math.cos(from), y + r * Math.sin(from)).arc(x, y, r, from, from + 1.3);
  }
  g.stroke({ width: 1.3, color: 0xd982c8, cap: 'round' });
}

function drawBody(g: Graphics, { hip, neck }: Pose, fromBehind: boolean, coil: number | null) {
  const length = Math.hypot(neck.x - hip.x, neck.y - hip.y);
  const half = fromBehind ? 11 : 9.5;
  g.save();
  g.translateTransform(hip.x, hip.y);
  g.rotateTransform(Math.atan2(neck.x - hip.x, hip.y - neck.y));
  if (coil !== null && !fromBehind) drawCoil(g, -9.5, -length * 0.55, coil);
  inked(g, () => g.roundRect(-half, -length, 2 * half, length + 5, 7), SHIRT);
  g.roundRect(-half, -length + 1, 4.5, length, 4).fill(SHIRT_DARK);
  // A sleeveless work suit, closed up to the collar, with bands that shine in the dark.
  g.roundRect(-half, -length + 2, 2 * half, length + 3, 5).fill(OVERALLS);
  g.rect(-half, -length + 6, 4, length - 4).fill(OVERALLS_DARK);
  g.rect(-half, -length * 0.55, 2 * half, 3.4).fill(REFLECTOR);
  g.rect(-half, -length * 0.55 + 2.4, 2 * half, 1).fill(SHIRT_DARK);
  if (fromBehind) {
    if (coil !== null) drawCoil(g, 0, -length * 0.5, coil, 1.05);
  } else {
    g.moveTo(-1, -length + 1).lineTo(4, -length + 6).lineTo(8.5, -length + 1).closePath().fill(SHIRT);
    g.moveTo(4.5, -length + 6).lineTo(4.5, -4).stroke({ width: 1.3, color: OVERALLS_DARK });
  }
  // The belt, with a pouch.
  g.rect(-half - 0.5, -3, 2 * half + 1, 4.5).fill(LEATHER);
  g.rect(-half - 0.5, -3, 2 * half + 1, 1.3).fill(GLOVES);
  g.roundRect(fromBehind ? 3 : -7, -2, 8, 8, 2).fill(LEATHER).stroke({ width: 1.6, color: LEATHER_DARK });
  g.restore();
}

/** What he holds in his near hand. */
function drawTool(g: Graphics, { pose, tool, twist, coil }: Figure) {
  const { x, y } = pose.hands[1];
  if (tool === 'roller') {
    // The cable comes over his shoulder and through the other hand.
    const { x: fx, y: fy } = pose.hands[0];
    const trace = () => g.moveTo(pose.neck.x - 10, pose.neck.y + 6).quadraticCurveTo(fx - 4, fy - 8, fx, fy).quadraticCurveTo(fx + 7, fy - 20, x + 5, y - 10);
    trace();
    g.stroke({ width: 3 + 2 * 1.5, color: OUTLINE, cap: 'round' });
    trace();
    g.stroke({ width: 3, color: CABLE, cap: 'round' });
    inked(g, () => g.roundRect(x - 1.8, y - 8, 3.6, 9, 1), STEEL);
    inked(g, () => g.circle(x, y - 10, 5), STEEL);
    g.moveTo(x, y - 10).lineTo(x + 4 * Math.cos(coil), y - 10 + 4 * Math.sin(coil)).stroke({ width: 1.8, color: 0x59606e });
    return;
  }
  const dir = y < -PLAYER_H / 2 ? -1 : 1;
  const flat = 1.2 + 1.4 * Math.abs(Math.cos(twist));
  inked(g, () => g.rect(x - flat, Math.min(y, y + dir * 17), 2 * flat, 17), STEEL);
  inked(g, () => g.roundRect(x - 3.4, y - (dir > 0 ? 6 : 3), 6.8, 9, 2.5), CAP);
  g.rect(x + 2.4 * Math.sin(twist) - 0.7, y - (dir > 0 ? 6 : 3), 1.4, 9).fill(CAP_DARK);
}

/** Seconds until the cap lies still. */
const CAP_FALLS = 0.55;

/** All that is left of him after a bite: his boots, and the cap that comes down beside them, so many seconds later. */
export function drawLeftovers(g: Graphics, { x, y, facing }: Readonly<Player>, seconds: number): void {
  const t = Math.min(1, seconds / CAP_FALLS);
  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;
  g.rotation = 0;
  g.pivot.set(0, 0);
  for (const [dx, tilt] of [[-13, -0.12], [9, 0.1]] as const) {
    g.save();
    g.translateTransform(dx, 0);
    g.rotateTransform(tilt);
    const boot = () => g.moveTo(-7, -21).lineTo(5, -21).lineTo(5, -10).quadraticCurveTo(12, -9, 12, -2).lineTo(-7, -2).closePath();
    inked(g, boot, BOOTS);
    g.rect(-7.5, -4, 20, 2.5).fill(LEATHER_DARK);
    g.ellipse(-1, -21, 6, 2.5).fill(OUTLINE);
    g.restore();
  }
  g.save();
  // Up in an arch, turning over once, and down on the peak.
  g.translateTransform(-34 * t, -16 - (PLAYER_H - 24) * (1 - t) - 150 * t * (1 - t));
  g.rotateTransform(-2 * Math.PI * t - 0.25 * t);
  drawCap(g, 0);
  drawLamp(g, 0, 1);
  g.restore();
}

/** Seconds until his head is under water, and the cap comes up again. */
const HEAD_UNDER = 0.38;

/** What the water leaves of him so many seconds later: his cap, among rings and bubbles. `surface` is its height there. */
export function drawDrowned(g: Graphics, { x, facing }: Readonly<Player>, surface: number, seconds: number): void {
  g.clear();
  g.position.set(x, surface);
  g.scale.x = facing;
  for (const delay of [0, 0.18, 0.5]) {
    const t = (seconds - delay) / 0.7;
    if (t > 0 && t < 1) g.ellipse(0, 6, 18 + 95 * t, 4 + 13 * t).stroke({ width: 4 * (1 - t) + 1, color: 0xd6ecff, alpha: 0.9 * (1 - t) });
  }
  for (let i = 0; i < 9; i++) {
    const t = (seconds * 1.5 + i * 0.37) % 1;
    const r = 2.5 + (i % 3) * 1.6;
    g.circle(((i * 17) % 52) - 26 + 4 * Math.sin(seconds * 9 + i), 52 * (1 - t) + 4, r).fill({ color: 0xbfe2ff, alpha: 0.35 }).stroke({ width: 1.5, color: 0xe8f6ff, alpha: 0.9 });
  }
  const up = seconds - HEAD_UNDER;
  if (up < 0) return;
  // It shoots up and then rocks on the waves.
  g.save();
  g.translateTransform(0, -4 + 14 * Math.exp(-9 * up) - 9 * Math.exp(-5 * up) * Math.sin(up * 14) + 1.5 * Math.sin(seconds * 6));
  g.rotateTransform(-0.12 + 0.16 * Math.sin(seconds * 5));
  drawCap(g, -8);
  drawLamp(g, -8, 1);
  g.restore();
  // Its brim is in the water.
  g.moveTo(-24, 5).quadraticCurveTo(0, 0, 28, 5).stroke({ width: 4, color: 0x9fd0ff, cap: 'round' });
}

/** Redraws the electrician as `figure` tells; the origin of `g` is the centre of the feet. */
export function drawPlayer(g: Graphics, { x, y, facing, mode, phase, deathCause }: Readonly<Player>, figure: Figure, lamp = false): void {
  const { pose, fromBehind, eyes, tool } = figure;
  const carried = mode === 'carried';
  const dead = mode === 'dead';
  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;
  // Dead: lying on his back, which is 13 behind his feet, and centred on where he landed.
  g.rotation = dead ? (-facing * Math.PI) / 2 : carried ? 0.16 * Math.sin(phase / SWAY) : 0;
  g.pivot.set(dead ? -13 : 0, dead ? -PLAYER_H / 2 : 0);
  if (carried) {
    // He swings from his hands.
    g.pivot.y = HANDS;
    g.y = y + HANDS;
  }

  if (!fromBehind) drawArm(g, pose, 0, false);
  drawLeg(g, pose, 0, fromBehind);
  drawLeg(g, pose, 1, fromBehind);
  // Lying, he would lie on the coil.
  drawBody(g, pose, fromBehind, dead ? null : figure.coil);
  if (fromBehind) for (const limb of [0, 1] as const) drawArm(g, pose, limb, true);

  // An arm that he holds up for long would hide his face.
  const raised = !fromBehind && (carried || (tool !== 'none' && pose.hands[1].y < pose.head.y));
  const drawNearArm = () => {
    if (tool !== 'none') drawTool(g, figure);
    drawArm(g, pose, 1, false);
  };
  if (raised) drawNearArm();

  g.save();
  g.translateTransform(pose.head.x, pose.head.y);
  g.rotateTransform(pose.head.tilt);
  drawHead(g, HEAD_TOP, { fromBehind, look: pose.look, eyes });
  if (lamp && !fromBehind) drawLamp(g, HEAD_TOP, pose.look, deathCause === null);
  g.restore();

  if (!fromBehind && !raised) drawNearArm();
}
