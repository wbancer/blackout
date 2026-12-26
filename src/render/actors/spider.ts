import type { Graphics } from 'pixi.js';
import { spiderTop } from '../../sim/house/enemies/spider';
import { VERMIN, type Vermin } from '../../sim/house/enemies/vermin';
import { drawGlow } from '../paint';

const BODY = 0x1b1424;
const RIM = 0x8d7aa8;
const MARK = 0xff4b3e;
const EYE = 0xff3b30;
const THREAD = 0xf2f5ff;

/** Units walked per radian of leg swing. */
const STRIDE = 7;
const { h } = VERMIN.spider;

/** The origin of `g` is the middle of its lowest edge. */
export function drawSpider(g: Graphics, { x, y, facing, mode, phase, corridor }: Readonly<Vermin>, time: number): void {
  const onCeiling = mode === 'walking' || mode === 'chewing' || mode === 'trembling';
  const trembling = mode === 'trembling';
  const onFloor = mode === 'waiting';
  const shake = trembling ? 3 * Math.sin(time * 60) : 0;
  /** The ceiling, seen from the origin. */
  const ceiling = spiderTop(corridor) - h - y;

  g.clear();
  g.position.set(x, y);
  g.scale.x = facing;

  if (!onCeiling || trembling) {
    // Trembling, the thread is already out and swings visibly to both sides.
    const end = trembling ? 26 : -h / 2;
    g.moveTo(0, ceiling).quadraticCurveTo(3 * shake, (ceiling + end) / 2, 0, end);
    g.stroke({ width: trembling ? 3 : 2, color: THREAD, alpha: 0.9 });
    if (trembling) g.circle(0, end, 4).fill(THREAD);
  }

  // Up to the ceiling, down to the floor, or drawn in on the thread.
  const legs = [26, 37, 48, 58].flatMap((reach, i) =>
    [-1, 1].map((side) => {
      const swing = mode === 'walking' ? 5 * Math.sin(phase / STRIDE + i * 1.7 + side) : 0;
      // Standing legs are bent away from what they stand on; `up` is where that is.
      const up = onCeiling ? 1 : -1;
      if (onCeiling || onFloor) {
        const knee = [side * (reach * 0.55 + 6) + swing / 2 + shake, -h / 2 + up * (20 - i * 5)];
        return [side * 6 + shake, -h / 2, ...knee, side * reach + swing, -h / 2 - (up * h) / 2];
      }
      // On the thread they stick out all round, and paddle.
      const angle = (i - 1.5) * 0.62 + 0.12 * Math.sin(time * 9 + i);
      const at = (r: number, turn: number) => [side * r * Math.cos(angle + turn), -h / 2 + r * Math.sin(angle + turn)];
      return [side * 6, -h / 2, ...at(36, -0.25), ...at(48, 0.1)];
    }),
  );
  for (const style of [{ width: 7, color: RIM }, { width: 3.5, color: BODY }]) {
    for (const leg of legs) g.poly(leg, false);
    g.stroke({ ...style, cap: 'round', join: 'round' });
  }

  const nod = mode === 'chewing' ? 3 * Math.sin(time * 25) : 0;
  g.ellipse(-8 + shake, -h / 2, 23, 20).fill(BODY).stroke({ width: 2.5, color: RIM });
  // An hourglass.
  for (const dy of [-10, 10]) g.poly([-18 + shake, -h / 2 + dy, -4 + shake, -h / 2 + dy, -11 + shake, -h / 2]).fill(MARK);
  const hx = 17 + shake + nod;
  g.circle(hx, -h / 2 + 2, 11).fill(BODY).stroke({ width: 2.5, color: RIM });
  const blaze = trembling || !onCeiling ? 1.5 : 1;
  for (const [dx, dy, r] of [[-3, -2, 3.4], [5, -2, 3.4], [-6, 4, 1.8], [8, 4, 1.8]] as const) {
    drawGlow(g, hx + dx, -h / 2 + 2 + dy, 4 * r * blaze, EYE);
    g.circle(hx + dx, -h / 2 + 2 + dy, r).fill(EYE);
    g.circle(hx + dx, -h / 2 + 2 + dy, r / 2.4).fill(0xffe9d8);
  }
}
