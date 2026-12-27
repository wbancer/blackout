import type { Graphics } from 'pixi.js';
import type { Vermin } from '../../sim/house/enemies/vermin';
import { shade, traceArc } from '../paint';
import { drawCrossedEye, drawLimb, inked, inkedLine, inkedRound, OUTLINE } from './parts';

const FUR = 0xb07a4c;
const FUR_DARK = shade(FUR, -0.32);
const FUR_LIGHT = shade(FUR, 0.38);
const BELLY = 0xdcb88c;
const PINK = 0xf58ea0;

/** Units run per radian of leg swing. */
const STRIDE = 9;
/** Its middle, around which it tumbles. */
const MIDDLE = { x: 4, y: -24 };
/** Tumbling it needs more room above the floor. */
const LIFT = 12;

/** The origin of `g` is the centre of the feet. */
export function drawRat(g: Graphics, { x, y, facing, mode, phase }: Readonly<Vermin>, time: number): void {
  const kicked = mode === 'kicked';
  const chewing = mode === 'chewing';
  const swing = Math.sin(phase / STRIDE);
  const bob = -5 - (kicked || chewing ? 0 : 2 * Math.abs(swing));

  g.clear();
  g.position.set(x, y + MIDDLE.y - (kicked ? LIFT : 0));
  g.pivot.copyFrom(MIDDLE);
  g.scale.x = facing;
  g.rotation = kicked ? (facing * phase) / 45 : 0;

  const lash = chewing ? Math.sin(time * 12) : Math.sin(phase / 22);
  inkedLine(g, () => g.moveTo(-34, -15 + bob).bezierCurveTo(-54, -4, -58, -32 - 8 * lash, -76, -28 + 12 * lash), 3.2, PINK);

  // Diagonal legs move together, first those on the far side; kicked, all four stick out.
  const leg = (hip: number, turn: number, far: boolean) => {
    const foot = kicked ? hip * 1.6 : hip + turn * swing * 11;
    const lift = kicked ? 4 : -Math.max(0, turn * Math.cos(phase / STRIDE)) * 5;
    drawLimb(g, [{ x: hip, y: -13 + bob }, { x: foot - 1, y: -5 + lift }], 4.5, far ? FUR_DARK : FUR);
    g.ellipse(foot + 3, -3.4 + lift, 6, 3.2).fill(far ? shade(PINK, -0.25) : PINK).stroke({ width: 1.8, color: OUTLINE });
  };
  leg(-24, 1, true);
  leg(9, -1, true);

  const body = () => g.ellipse(-12, -21 + bob, 28, 16);
  inkedRound(g, body, FUR);
  g.ellipse(-11, -12.5 + bob, 22, 7).fill(FUR_DARK).ellipse(-8, -11.5 + bob, 17, 5).fill(BELLY);
  g.moveTo(-33, -29 + bob).quadraticCurveTo(-14, -41 + bob, 6, -31 + bob).stroke({ width: 2.4, color: FUR_LIGHT, cap: 'round' });
  leg(-15, -1, false);
  leg(17, 1, false);
  traceArc(g, -20, -16 + bob, 9.5, -2.7, -0.5).stroke({ width: 2, color: FUR_DARK, cap: 'round' });

  // Chewing it has its nose down at the socket.
  g.save();
  g.translateTransform(8, -25 + bob + (chewing ? 5 : 0));
  g.rotateTransform(chewing ? 0.42 + 0.1 * Math.sin(time * 25) : 0);
  drawHead(g, kicked, chewing ? 2.5 + 2.5 * Math.sin(time * 25) : 0);
  g.restore();
}

/** Seen from its neck. `bite`: how far its mouth is open. */
function drawHead(g: Graphics, kicked: boolean, bite: number) {
  const ear = (x: number, y: number, far: boolean) => {
    inkedRound(g, () => g.circle(x, y, 8.5), far ? FUR_DARK : FUR);
    g.circle(x + 0.8, y + 0.8, 5.2).fill(far ? shade(PINK, -0.3) : PINK);
  };
  ear(-10, -14, true);
  if (bite > 0) g.moveTo(8, 8).lineTo(23, 9 + bite).lineTo(10, 13 + bite).closePath().fill(0x7e2636).stroke({ width: 2, color: OUTLINE, join: 'round' });
  // Head and snout in one piece.
  const head = () =>
    g.moveTo(-14, -6).quadraticCurveTo(-2, -18, 11, -6).lineTo(26, 4).quadraticCurveTo(26, 9, 18, 10).quadraticCurveTo(-4, 16, -14, 6).closePath();
  inked(g, head, FUR);
  g.moveTo(-12, 6).quadraticCurveTo(-3, 14, 18, 8.6).lineTo(24, 7).quadraticCurveTo(2, 9, -12, 1).closePath().fill(BELLY);
  g.moveTo(9, -5.4).lineTo(23, 3).stroke({ width: 2, color: FUR_LIGHT, cap: 'round' });
  ear(1, -14, false);
  g.circle(26, 4.5, 4).fill(PINK).stroke({ width: 1.8, color: OUTLINE });
  for (const [dy, end] of [[6, 1], [8, 7]] as const) g.moveTo(17, dy).lineTo(7, end);
  g.stroke({ width: 1.2, color: OUTLINE });
  g.rect(16.5, 9, 5.5, 6.5).fill(0xffffff).stroke({ width: 1.3, color: OUTLINE });
  if (kicked) return drawCrossedEye(g, 8, -2, 3.5);
  g.circle(8, -2, 4.6).fill(0xffffff).circle(9.6, -1.4, 2.7).fill(OUTLINE);
  // Frowning.
  g.moveTo(2.5, -8).lineTo(13, -4).stroke({ width: 2.6, color: OUTLINE, cap: 'round' });
}
