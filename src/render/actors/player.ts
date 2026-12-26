import { Graphics } from 'pixi.js';
import { DUCK_H, PLAYER_H, type Player } from '../../sim/player';

const OVERALLS = 0x2f6fe0;
const STRAPS = 0x1d4aa3;
const SHIRT = 0xf2efe6;
const SKIN = 0xf0b98d;
const CAP = 0xffc22e;
const HAIR = 0x5b3a22;
const BOOTS = 0x9a6638;

/** Units walked or climbed per radian of limb swing: a full cycle every ~100 units. */
const STRIDE = 16;

/** Redraws the electrician in his current pose; the origin of `g` is the centre of the feet. */
export function drawPlayer(g: Graphics, player: Readonly<Player>, wiring: boolean): void {
  const { x, y, facing, mode, ducking, phase } = player;
  const climbing = mode === 'ladder';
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
  g.rotation = dead ? (-facing * Math.PI) / 2 : 0;
  g.pivot.set(dead ? -12 : 0, dead ? -PLAYER_H / 2 : 0);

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

  for (const side of climbing ? [-1, 1] : [1]) {
    g.moveTo(climbing ? side * 11 : -1, shoulder + 5);
    if (climbing) g.lineTo(side * 16, shoulder - 12 + side * swing * 10);
    // Wiring: the hand feeds the cable overhead.
    else if (wiring) g.lineTo(17, shoulder - 10).lineTo(15, -PLAYER_H - 8);
    else g.lineTo(3 - swing * (idle ? 2 : 11), hip + (ducking ? 2 : -2));
    limb(7, SHIRT);
  }

  if (wiring) g.roundRect(9, -PLAYER_H - 20, 12, 12, 3).fill(CAP);

  const top = -(ducking ? DUCK_H : PLAYER_H);
  g.circle(0, top + 14, 11).fill(climbing ? HAIR : SKIN);
  g.roundRect(-12, top, 24, 11, 5).fill(CAP);
  if (!climbing) {
    g.roundRect(6, top + 7, 15, 4, 2).fill(CAP);
    g.circle(6, top + 15, 1.8).fill(HAIR);
  }
}
