import { Graphics } from 'pixi.js';
import { DUCK_H, PLAYER_H, type Player } from '../../sim/player';

const OVERALLS = 0x2f6fe0;
const STRAPS = 0x1d4aa3;
const SHIRT = 0xf2efe6;
const SKIN = 0xf0b98d;
const CAP = 0xffc22e;
const HAIR = 0x5b3a22;
const STRAP = 0x7a4a08;
const BOOTS = 0x9a6638;

/** Units walked or climbed per radian of limb swing: a full cycle every ~100 units. */
const STRIDE = 16;
/** Units carried per radian of swinging. */
const SWAY = 45;
/** Where he holds on to the claws of the bat, just over his cap. */
const HANDS = -PLAYER_H - 8;

/** Seen from the side; `top` is its top. */
export function drawCap(g: Graphics, top: number): void {
  g.roundRect(-12, top, 24, 11, 5).fill(CAP);
  g.roundRect(6, top + 7, 15, 4, 2).fill(CAP);
}

/** Head and cap, seen from the side or (climbing) from behind; `top` is the top of the cap. */
export function drawHead(g: Graphics, top: number, fromBehind = false): void {
  g.circle(0, top + 14, 11).fill(fromBehind ? HAIR : SKIN);
  if (fromBehind) {
    g.roundRect(-12, top, 24, 11, 5).fill(CAP);
    return;
  }
  drawCap(g, top);
  g.circle(6, top + 15, 1.8).fill(HAIR);
}

/** Headlamp on the front of the cap. */
function drawLamp(g: Graphics, top: number, lit = true) {
  g.roundRect(-12, top + 6, 22, 3.5, 1).fill(STRAP);
  g.roundRect(7, top + 1, 9, 11, 3).fill(0x3c4250);
  g.roundRect(13, top + 2, 5, 9, 2.5).fill(lit ? 0xfffbe0 : 0x59606e);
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
    g.roundRect(-7, -21, 13, 17, 3).fill(BOOTS).roundRect(-8, -9, 19, 9, 3).fill(BOOTS);
    g.ellipse(-0.5, -21, 6, 2.5).fill(HAIR);
    g.restore();
  }
  g.save();
  // Up in an arch, turning over once, and down on the peak.
  g.translateTransform(-34 * t, -16 - (PLAYER_H - 24) * (1 - t) - 150 * t * (1 - t));
  g.rotateTransform(-2 * Math.PI * t - 0.25 * t);
  drawCap(g, 0);
  drawLamp(g, 0);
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
  drawLamp(g, -8);
  g.restore();
  // Its brim is in the water.
  g.moveTo(-24, 5).quadraticCurveTo(0, 0, 28, 5).stroke({ width: 4, color: 0x9fd0ff, cap: 'round' });
}

/** Redraws the electrician in his current pose; the origin of `g` is the centre of the feet. */
export function drawPlayer(g: Graphics, player: Readonly<Player>, wiring: boolean, lamp = false): void {
  const { x, y, facing, mode, ducking, phase } = player;
  const climbing = mode === 'ladder';
  const carried = mode === 'carried';
  const hip = ducking ? -16 : -32;
  const shoulder = hip - (ducking ? 12 : 24);
  const idle = mode === 'ground' && player.vx === 0;
  const swing = mode === 'air' ? 0.8 : Math.sin(phase / STRIDE);
  const limb = (width: number, color: number) => g.stroke({ width, color, cap: 'round', join: 'round' });

  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;
  // Dead: lying on his back, which is 12 behind his feet, and centred on where he landed.
  const dead = mode === 'dead';
  g.rotation = dead ? (-facing * Math.PI) / 2 : carried ? 0.16 * Math.sin(phase / SWAY) : 0;
  g.pivot.set(dead ? -12 : 0, dead ? -PLAYER_H / 2 : 0);
  if (carried) {
    // He swings from his hands.
    g.pivot.y = HANDS;
    g.y = y + HANDS;
  }

  for (const side of [-1, 1]) {
    const legX = climbing ? side * 8 : side * 4 + side * swing * (idle ? 3 : 12);
    const footY = climbing ? -4 - Math.max(0, side * swing) * 14 : -4;
    g.moveTo(side * 4, hip).lineTo(legX, footY - 4);
    limb(11, OVERALLS);
    g.roundRect(legX - 7, footY - 4, climbing ? 14 : 17, 8, 3).fill(BOOTS);
  }

  g.roundRect(-12, shoulder - 2, 24, hip - shoulder + 8, 6).fill(SHIRT);
  g.roundRect(-12, shoulder + (ducking ? 4 : 9), 24, hip - shoulder + (ducking ? 2 : -3), 4).fill(OVERALLS);
  for (const strapX of climbing ? [-7, 7] : [5]) g.moveTo(strapX, shoulder).lineTo(strapX, hip - 6);
  limb(4, STRAPS);

  for (const side of climbing || carried ? [-1, 1] : [1]) {
    g.moveTo(climbing || carried ? side * 11 : -1, shoulder + 5);
    if (carried) g.lineTo(side * 17, shoulder - 14).lineTo(side * 9, HANDS);
    else if (climbing) g.lineTo(side * 16, shoulder - 12 + side * swing * 10);
    // Wiring: the hand feeds the cable overhead.
    else if (wiring) g.lineTo(17, shoulder - 10).lineTo(15, -PLAYER_H - 8);
    else g.lineTo(3 - swing * (idle ? 2 : 11), hip + (ducking ? 2 : -2));
    limb(7, SHIRT);
  }

  if (wiring) g.roundRect(9, -PLAYER_H - 20, 12, 12, 3).fill(CAP);

  const top = -(ducking ? DUCK_H : PLAYER_H);
  drawHead(g, top, climbing);
  if (lamp) drawLamp(g, top, player.deathCause === null);
}
