import type { Graphics } from 'pixi.js';
import { CROC_H, CROC_LENGTH, JAWS_W, TURN_SECONDS, type Crocodile } from '../../sim/sewer/crocodile';
import { drawGlow } from '../paint';

const GREEN = 0x6fd44f;
const FAR = 0x3f8f3a;
const RIDGE = 0x3a9a3c;
const BELLY = 0xe3eda0;
const OUTLINE = 0x12331a;
const MOUTH = 0xd8413f;
const THROAT = 0x6e1626;
const TOOTH = 0xffffff;
const EYE = 0xffe14a;

/** Everything is measured from the middle of the jaws, forwards. */
const NOSE = JAWS_W / 2;
const TAIL = NOSE - CROC_LENGTH;
const HINGE = -30;
const EYE_X = -25;
const EYE_Y = -39;
/** Units walked per radian of leg swing. */
const STRIDE = 11;
/** Snaps per second. */
const SNAPS = 0.9;

/** How far it has turned: 1 seen from its side, 0 from the front, -1 from the other side. */
const sideOf = ({ mode, timer }: Crocodile) => (mode === 'turning' ? Math.cos(Math.PI * Math.min(1, 1 - timer / TURN_SECONDS)) : 1);

/** How wide the jaws are open, up to 1: slowly up, then shut at once. */
function gape({ mode }: Crocodile, time: number): number {
  if (mode === 'startled') return 1;
  const t = (time * SNAPS) % 1;
  return t < 0.8 ? 0.25 + 0.75 * Math.sin((Math.PI / 2) * (t / 0.8)) : 1 - (t - 0.8) / 0.2;
}

/** The origin of `g` is on the floor, below the middle of its jaws. */
export function drawCrocodile(g: Graphics, croc: Readonly<Crocodile>, time: number): void {
  const side = sideOf(croc);
  const front = Math.sqrt(1 - side * side);
  g.clear();
  g.position.set(croc.x, croc.y);
  if (Math.abs(side) > 0.05) {
    g.save();
    g.scaleTransform(croc.facing * side, 1);
    drawFromSide(g, croc, time);
    g.restore();
  }
  // It comes round to face whoever looks on.
  if (front > 0.3) {
    g.save();
    g.scaleTransform(front, 1);
    drawFromFront(g);
    g.restore();
  }
}

function drawFromSide(g: Graphics, croc: Readonly<Crocodile>, time: number) {
  const { phase, mode } = croc;
  const outline = { width: 2.5, color: OUTLINE, join: 'round' } as const;
  const swing = Math.sin(phase / STRIDE);
  const bob = mode === 'walking' ? Math.abs(swing) : 0;
  const lash = mode === 'walking' ? Math.sin(phase / 24) : Math.sin(time * 9);
  const open = gape(croc, time);

  // Legs: those on the far side first, and diagonal ones together.
  const leg = (hip: number, turn: number, color: number) => {
    const foot = hip + 5 + turn * swing * 9;
    const lift = -Math.max(0, turn * Math.cos(phase / STRIDE)) * 5 * Number(mode === 'walking');
    g.moveTo(hip, -16).lineTo(foot - 5, -6 + lift).stroke({ width: 14, color: OUTLINE, cap: 'round' });
    g.moveTo(hip, -16).lineTo(foot - 5, -6 + lift).stroke({ width: 9.5, color, cap: 'round' });
    g.roundRect(foot - 11, -7 + lift, 19, 7, 3.5).fill(color).stroke({ ...outline, width: 2 });
  };
  leg(-40, 1, FAR);
  leg(-88, -1, FAR);

  // Tail and trunk in one piece, along the back to the neck and back along the belly.
  const tip = { x: TAIL + 3, y: -13 - 10 * lash };
  const back = -36 - bob;
  g.moveTo(tip.x, tip.y).bezierCurveTo(TAIL + 18, -10 - 3 * lash, -112, back + 12, -92, back + 1);
  g.bezierCurveTo(-76, back - 4, -56, back - 2, -38, back + 1).lineTo(-24, -36).lineTo(-24, -9);
  g.bezierCurveTo(-48, -4, -84, -4, -100, -9).bezierCurveTo(-118, -10, TAIL + 20, -1 - 3 * lash, tip.x, tip.y).closePath();
  g.fill(GREEN).stroke(outline);
  g.moveTo(-26, -10).bezierCurveTo(-48, -5, -84, -5, -100, -10).bezierCurveTo(-84, -17, -48, -18, -26, -17).closePath().fill(BELLY);
  for (let x = -90; x < -34; x += 10) g.moveTo(x, -15.5).lineTo(x + 1.5, -7);
  g.stroke({ width: 1.5, color: OUTLINE, alpha: 0.35 });
  // The ridge gets lower towards the tip of the tail.
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const x = -40 - 84 * t;
    const y = back + 2 + (t > 0.6 ? (t - 0.6) * 46 - 3 * lash * (t - 0.6) : 0);
    g.poly([x - 6, y + 2, x - 2.5, y - 8 + 3 * t, x + 5, y + 1]).fill(RIDGE).stroke({ width: 1.8, color: OUTLINE, join: 'round' });
  }
  for (const [x, y] of [[-52, -26], [-66, -29], [-60, -21], [-80, -26], [-94, -23]] as const) g.circle(x, y, 2.4);
  g.fill({ color: RIDGE, alpha: 0.8 });
  leg(-46, -1, GREEN);
  leg(-94, 1, GREEN);
  drawHead(g, open);
}

/** The head, whose jaws open round a hinge below the eye. */
function drawHead(g: Graphics, open: number) {
  const outline = { width: 2.5, color: OUTLINE, join: 'round' } as const;
  const top = -24 - 11 * open;
  const bottom = -15 + 7 * open;
  // From the hinge to the tips of both jaws.
  g.poly([HINGE + 4, -24, NOSE - 5, top + 6, NOSE - 6, bottom - 3, HINGE + 4, -14]).fill(open > 0.3 ? THROAT : OUTLINE);
  g.moveTo(HINGE + 8, -16).quadraticCurveTo(-4, bottom - 9, NOSE - 12, bottom - 3).lineTo(HINGE + 8, -12).fill(MOUTH);

  const between = (from: number, to: number, t: number) => from + (to - from) * t;
  for (let i = 0; i < 5; i++) {
    const t = 0.24 + i * 0.17;
    const x = between(HINGE, NOSE, t);
    const [up, low] = [between(-22, top + 6, t), between(-14, bottom - 3, t)];
    g.poly([x - 4, up - 1, x + 4, up - 1, x + 0.5, up + 7.5]).poly([x - 0.5, low + 1, x + 7, low + 1, x + 3.5, low - 6.5]);
  }
  g.fill(TOOTH).stroke({ width: 1, color: OUTLINE });

  // Lower jaw.
  g.moveTo(HINGE, -18).lineTo(HINGE + 6, -13).lineTo(NOSE - 5, bottom - 2).quadraticCurveTo(NOSE, bottom, NOSE - 5, bottom + 4);
  g.quadraticCurveTo(-4, bottom + 8, HINGE - 4, -6).closePath().fill(BELLY).stroke(outline);
  // Upper jaw with the brow and a bump for the nostril. It has no outline where it goes over into the neck.
  const upper = () => {
    g.moveTo(HINGE - 10, -36).quadraticCurveTo(EYE_X, -45, EYE_X + 11, -36).lineTo(4, between(-33, top - 2, 0.6));
    g.lineTo(NOSE - 14, top - 1).quadraticCurveTo(NOSE - 8, top - 8, NOSE - 2, top - 1).quadraticCurveTo(NOSE + 2, top + 5, NOSE - 4, top + 7);
    return g.lineTo(HINGE + 4, -21);
  };
  upper().lineTo(HINGE - 12, -14).closePath().fill(GREEN);
  upper().stroke({ ...outline, cap: 'round' });
  g.circle(NOSE - 6, top - 1, 1.8).fill(OUTLINE);
  g.ellipse(EYE_X, EYE_Y, 6.5, 5.5).fill(EYE).stroke({ width: 2, color: OUTLINE });
}

/** Head on, in the middle of a turn. */
function drawFromFront(g: Graphics) {
  const outline = { width: 2.5, color: OUTLINE, join: 'round' } as const;
  for (const side of [-1, 1]) g.roundRect(side * 20 - 9, -9, 18, 9, 4).fill(FAR).stroke(outline);
  g.ellipse(0, -21, 25, 18).fill(FAR).stroke(outline);
  g.poly([-5, -37, 0, -CROC_H, 5, -37]).fill(RIDGE).stroke(outline);
  for (const side of [-1, 1]) g.ellipse(side * 10, -36, 7.5, 6.5).fill(GREEN).stroke(outline);
  g.roundRect(-18, -36, 36, 30, 12).fill(GREEN).stroke(outline);
  g.roundRect(-14, -16, 28, 11, 5).fill(BELLY).stroke({ ...outline, width: 2 });
  for (let x = -12; x < 11; x += 6) g.poly([x, -17, x + 6, -17, x + 3, -9]);
  g.fill(TOOTH).stroke({ width: 1, color: OUTLINE });
  g.circle(-5, -22, 1.8).circle(5, -22, 1.8).fill(OUTLINE);
}

/** What is seen of it in the dark: its eyes, and the glint of its teeth. To be put over the darkness. */
export function drawCrocodileEyes(g: Graphics, croc: Readonly<Crocodile>, time: number): void {
  const { x, y, facing } = croc;
  const side = facing * sideOf(croc);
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
    g.ellipse(ex, ey, ahead > 0 ? 3.5 + front : 5, 4.6 * blink).fill(EYE);
    g.ellipse(ex + side * 1.5, ey, 1.3, 3.8 * blink).fill(OUTLINE);
  }
  if (Math.abs(side) < 0.8) return;
  const open = gape(croc, time);
  for (let i = 0; i < 5; i++) {
    const t = 0.24 + i * 0.17;
    const tx = HINGE + (NOSE - HINGE) * t;
    const up = -22 + (4 - 11 * open) * t;
    g.poly([side * (tx - 3), up, side * (tx + 3), up, side * (tx + 0.5), up + 6]);
  }
  g.fill({ color: TOOTH, alpha: 0.4 });
}
