import type { Graphics } from 'pixi.js';
import { SEWER_H, WATER_Y } from '../../sim/sewer/layout';
import { DECK_Y, RAFT_W, type Raft } from '../../sim/sewer/raft';
import { drawGlow, shade } from '../paint';
import { wave } from '../waves';
import { inked, inkedLine, OUTLINE } from './parts';

const PLANK = 0xc98f52;
const PLANK_LIGHT = 0xe9bd80;
const PLANK_DARK = 0x6b4222;
const BARREL = 0x9a5530;
const BARREL_LIGHT = 0xc97a48;
const HOOP = 0x4a5160;
const ROPE = 0xd8c08a;
const FOAM = 0xd6ecff;

const HALF = RAFT_W / 2;
/** The mast stands at one end, out of the way of the ladders. A ring at its top runs along the rope. */
const MAST_X = HALF - 9;
const MAST_H = 104;
/** Where the lantern hangs, seen from the middle of the deck. */
const LANTERN = { x: MAST_X - 19, y: -70 };
/** How far beyond the ladders the posts stand that hold the rope, and how high above the deck. */
const POST_BEYOND = 128;
const POST_H = 116;

/** How far the picture of the raft, and of whoever stands on it, is off its place: it bobs. */
export const bobbing = (time: number): number => 2.2 * Math.sin(time * 1.9);

export const lanternOf = ({ x, y }: Readonly<Raft>, time: number) => ({ x: x + LANTERN.x, y: y + LANTERN.y + 10 + bobbing(time) });

/** Two posts and the rope between them, on which the raft hangs: it can only come back. Goes behind the water. */
export function drawFerryRope(g: Graphics, [left, right]: readonly [number, number], raft: Readonly<Raft>, time: number): void {
  const top = DECK_Y - POST_H;
  const [from, to] = [left - POST_BEYOND, right + POST_BEYOND];
  const ring = { x: raft.x + MAST_X, y: raft.y - MAST_H + bobbing(time) };
  g.clear();
  for (const [x, inwards] of [[from, 1], [to, -1]] as const) {
    g.rect(x - 9, top - 12, 18, SEWER_H - top + 12).fill(PLANK_DARK).rect(x - 6, top - 12, 6, SEWER_H - top + 12).fill(PLANK);
    g.roundRect(x - 13, top - 17, 26, 8, 3).fill(HOOP);
    g.moveTo(x, top + 34).lineTo(x + inwards * 26, SEWER_H).stroke({ width: 7, color: PLANK_DARK });
    for (const dy of [-3, 1, 5]) g.moveTo(x - 10, top + dy).lineTo(x + 10, top + dy + 2);
    g.stroke({ width: 3, color: ROPE });
  }
  // The longer a stretch, the more it sags.
  for (const x of [from, to]) {
    const sag = 3 + Math.abs(ring.x - x) * 0.05;
    g.moveTo(x, top).quadraticCurveTo((x + ring.x) / 2, (top + ring.y) / 2 + 2 * sag, ring.x, ring.y);
  }
  g.stroke({ width: 4, color: ROPE });
}

/** Planks on barrels, which are under water. The origin of `g` is the middle of the deck. */
export function drawRaft(g: Graphics, raft: Readonly<Raft>, time: number): void {
  g.clear();
  g.position.set(raft.x, raft.y + bobbing(time));

  // Seen through the water, more dimly the deeper they are.
  for (const x of [-52, 0, 52]) {
    g.roundRect(x - 24, 7, 48, 30, 9).fill({ color: BARREL, alpha: 0.6 }).stroke({ width: 4, color: OUTLINE, alpha: 0.7 });
    g.roundRect(x - 24, 7, 48, 16, 8).fill({ color: BARREL, alpha: 0.7 });
    g.roundRect(x - 19, 13, 38, 4, 2).fill({ color: BARREL_LIGHT, alpha: 0.9 });
    for (const dx of [-14, 11]) g.rect(x + dx, 7, 4, 30);
    g.fill({ color: HOOP, alpha: 0.8 });
  }

  inkedLine(g, () => g.moveTo(MAST_X, LANTERN.y - 14).lineTo(LANTERN.x, LANTERN.y - 14).lineTo(LANTERN.x, LANTERN.y - 4), 3, PLANK_DARK);
  inked(g, () => g.rect(MAST_X - 4, -MAST_H, 8, MAST_H + 4), PLANK_DARK);
  g.rect(MAST_X - 3.5, -MAST_H, 4, MAST_H).fill(PLANK).rect(MAST_X - 3.5, -MAST_H, 1.5, MAST_H).fill(PLANK_LIGHT);
  g.circle(MAST_X, -MAST_H, 7).stroke({ width: 8, color: OUTLINE }).circle(MAST_X, -MAST_H, 7).stroke({ width: 3.6, color: HOOP });

  // The deck is the brightest thing far and wide: here one can stand.
  inked(g, () => g.roundRect(-HALF, 0, RAFT_W, 11, 3), PLANK);
  g.rect(-HALF + 1, 7.5, RAFT_W - 2, 3).fill(PLANK_DARK).rect(-HALF + 2, 0.4, RAFT_W - 4, 3).fill(PLANK_LIGHT);
  for (let x = -HALF + 20; x < HALF; x += 20) g.rect(x - 1, 3, 2, 7.5);
  g.fill(shade(PLANK_DARK, -0.2));
  for (const x of [-62, 40]) for (const dx of [0, 5]) g.moveTo(x + dx, 0).lineTo(x + dx, 11);
  g.stroke({ width: 3.5, color: ROPE });
}

/** What shines or glitters on it: the lantern, the wake, and rings where it lies still. To be put over the darkness. */
export function drawRaftLights(g: Graphics, raft: Readonly<Raft>, time: number): void {
  const lantern = lanternOf(raft, time);
  g.clear();
  drawGlow(g, lantern.x, lantern.y, 62, 0xffc766);
  g.roundRect(lantern.x - 8, lantern.y - 9, 16, 19, 4).fill(0xfff0b8).stroke({ width: 2.5, color: HOOP });
  g.poly([lantern.x - 10, lantern.y - 9, lantern.x, lantern.y - 17, lantern.x + 10, lantern.y - 9]).rect(lantern.x - 9, lantern.y + 9, 18, 4).fill(HOOP);

  if (raft.timer > 0) {
    for (let i = 0; i < 2; i++) {
      const t = (time * 0.6 + i / 2) % 1;
      g.ellipse(raft.x, WATER_Y + 12, HALF + 8 + 60 * t, 6 + 9 * t).stroke({ width: 2.5, color: FOAM, alpha: 0.4 * (1 - t) });
    }
    return;
  }
  const [bow, stern] = [raft.x + raft.facing * (HALF + 3), raft.x - raft.facing * (HALF + 3)];
  // It pushes a little wave along, and leaves lines behind that spread and fade.
  const at = wave(bow, time) - WATER_Y;
  g.moveTo(bow - raft.facing * 12, WATER_Y + 9).quadraticCurveTo(bow + raft.facing * 2, WATER_Y + 7, bow + raft.facing * (15 + 2 * Math.sin(time * 9)), WATER_Y - 6 + at);
  g.stroke({ width: 4, color: FOAM, alpha: 0.75, cap: 'round' });
  for (let i = 0; i < 6; i++) {
    const t = (time * 0.9 + i / 6) % 1;
    const x = stern - raft.facing * 150 * t;
    const y = WATER_Y + 5 + (i % 3) * 10 + 5 * t;
    g.moveTo(x - 9 - 13 * t, y).lineTo(x + 9 + 13 * t, y).stroke({ width: 3.5 * (1 - t) + 1, color: FOAM, alpha: 0.65 * (1 - t), cap: 'round' });
  }
}
