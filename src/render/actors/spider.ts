import type { Graphics } from 'pixi.js';
import { spiderTop } from '../../sim/house/enemies/spider';
import { VERMIN, type Vermin } from '../../sim/house/enemies/vermin';
import { drawGlow, shade } from '../paint';
import { traceLimb } from './parts';
import type { Point } from './pose';

const BODY = 0x2a1f3a;
/** Its outline is light: a dark one would be lost in the dark. */
const RIM = 0xa793c6;
const MARK = 0xff4b3e;
const EYE = 0xff3b30;
const THREAD = 0xf2f5ff;
const FANG = 0xf7ecd8;

/** Units walked per radian of leg swing. */
const STRIDE = 7;
const { h } = VERMIN.spider;
const MID = -h / 2;

/** The origin of `g` is the middle of its lowest edge. */
export function drawSpider(g: Graphics, { x, y, facing, mode, phase, corridor }: Readonly<Vermin>, time: number): void {
  const onCeiling = mode === 'walking' || mode === 'chewing' || mode === 'trembling';
  const trembling = mode === 'trembling';
  const shake = trembling ? 3 * Math.sin(time * 60) : 0;
  /** The ceiling, seen from the origin. */
  const ceiling = spiderTop(corridor) - h - y;

  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;
  if (!onCeiling || trembling) {
    // Trembling, the thread is already out and swings visibly to both sides.
    const end = trembling ? 26 : MID;
    g.moveTo(0, ceiling).quadraticCurveTo(3 * shake, (ceiling + end) / 2, 0, end);
    g.stroke({ width: trembling ? 3 : 2, color: THREAD, alpha: 0.9 });
    if (trembling) g.circle(0, end, 4).fill(THREAD);
  }

  drawLegs(g, legsOf(mode, phase, shake, time));

  const nod = mode === 'chewing' ? 3 * Math.sin(time * 25) : 0;
  // A round back that shines, with an hourglass.
  g.ellipse(-8 + shake, MID, 23, 20).fill(BODY).stroke({ width: 2.6, color: RIM });
  g.ellipse(-9 + shake, MID + 8, 17, 9).fill(shade(BODY, -0.45));
  g.moveTo(-24 + shake, MID - 8).quadraticCurveTo(-16 + shake, MID - 17, -4 + shake, MID - 16).stroke({ width: 3, color: shade(BODY, 0.45), cap: 'round' });
  for (const dy of [-10, 10]) g.poly([-18 + shake, MID + dy, -4 + shake, MID + dy, -11 + shake, MID]).fill(MARK);
  const hx = 17 + shake + nod;
  // Its fangs are out when it is about to come down, and from then on.
  const hunts = trembling || !onCeiling;
  const fang = hunts ? 10 : 6;
  for (const dx of [-1, 6]) g.poly([hx + dx - 2.5, MID + 9, hx + dx + 2.5, MID + 9, hx + dx + 1, MID + 9 + fang]);
  g.fill(FANG).stroke({ width: 1.3, color: 0x15111f });
  g.circle(hx, MID + 2, 11).fill(BODY).stroke({ width: 2.6, color: RIM });
  for (const [dx, dy, r] of [[-3, -2, 3.6], [5, -2, 3.6], [-6, 4, 1.9], [8, 4, 1.9]] as const) {
    drawGlow(g, hx + dx, MID + 2 + dy, (hunts ? 6 : 4) * r, EYE);
    g.circle(hx + dx, MID + 2 + dy, r).fill(EYE).circle(hx + dx, MID + 2 + dy, r / 2.4).fill(0xffe9d8);
  }
}

/** Hip, knee and foot of all eight: up to the ceiling, down to the floor, or spread out on the thread. */
function legsOf(mode: Vermin['mode'], phase: number, shake: number, time: number): Point[][] {
  const onThread = mode === 'lowering' || mode === 'climbing';
  /** Standing legs are bent away from what they stand on; this is where that is. */
  const up = mode === 'waiting' ? -1 : 1;
  return [26, 37, 48, 58].flatMap((reach, i) =>
    [-1, 1].map((side) => {
      if (onThread) {
        // Climbing it takes in its thread, coming down it lets itself fall with its legs wide open.
        const paddle = mode === 'climbing' ? 0.3 * Math.sin(time * 14 + i * 1.6 + side) : 0.08 * Math.sin(time * 9 + i);
        const angle = (i - 1.5) * 0.62 + paddle;
        const at = (r: number, turn: number) => ({ x: side * r * Math.cos(angle + turn), y: MID + r * Math.sin(angle + turn) });
        return [{ x: side * 6, y: MID }, at(34, -0.3), at(50, 0.08)];
      }
      const swing = mode === 'walking' ? 6 * Math.sin(phase / STRIDE + i * 1.7 + side) : 0;
      const lift = mode === 'walking' ? 4 * Math.max(0, Math.cos(phase / STRIDE + i * 1.7 + side)) : 0;
      const knee = { x: side * (reach * 0.55 + 6) + swing / 2 + shake, y: MID + up * (20 - i * 5) };
      return [{ x: side * 6 + shake, y: MID }, knee, { x: side * reach + swing, y: MID - (up * h) / 2 + up * lift }];
    }),
  );
}

function drawLegs(g: Graphics, legs: Point[][]) {
  for (const [width, color] of [[7, RIM], [3.6, BODY]] as const) {
    for (const leg of legs) traceLimb(g, leg, width);
    g.fill(color);
  }
  for (const [, knee] of legs) g.circle(knee!.x, knee!.y, 1.7);
  g.fill(MARK);
}
