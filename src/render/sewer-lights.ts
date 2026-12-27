import type { Bulb } from '../sim/sewer/bulb';
import type { Creature } from '../sim/sewer/creature';
import type { Crocodile } from '../sim/sewer/crocodile';
import { isLit, type Light } from '../sim/sewer/lamp';
import { eyesOf } from './actors/crocodile-pose';
import { CREATURE_EYE } from './actors/creature-pose';

// Which small things shine in a sewer, and where.

interface Point {
  x: number;
  y: number;
}

export interface SewerGlow extends Point {
  kind: 'eyes' | 'bulb' | 'lamp' | 'lantern';
}

/** `lantern`: the one on the raft. */
export function sewerGlows(
  { crocodiles, creatures, bulbs }: { crocodiles: readonly Crocodile[]; creatures: readonly Creature[]; bulbs: readonly Bulb[] },
  light: Light | null,
  lantern: Point | null,
): SewerGlow[] {
  return [
    ...crocodiles.map((croc) => ({ kind: 'eyes' as const, ...eyesOf(croc) })),
    ...creatures.map(({ x, y, facing }) => ({ kind: 'eyes' as const, x: x + facing * CREATURE_EYE.x, y: y + CREATURE_EYE.y })),
    ...bulbs.map(({ x, y }) => ({ kind: 'bulb' as const, x, y: y - 26 })),
    ...(light ? [{ kind: 'lamp' as const, x: light.x, y: light.y }] : []),
    ...(lantern ? [{ kind: 'lantern' as const, x: lantern.x, y: lantern.y }] : []),
  ];
}

/** Size of the piece of air that has one mote of dust in it. */
const AIR = { w: 26, h: 21 };

/** The dust that floats in the light: each mote has its place in the sewer, and is seen as long as the light falls on it. */
export function dustIn(light: Light, time: number): (Point & { r: number; alpha: number })[] {
  const motes = [];
  const [from, to] = [light.x, light.x + light.facing * light.range].sort((a, b) => a - b) as [number, number];
  for (let i = Math.floor(from / AIR.w); i <= to / AIR.w; i++) {
    for (let k = Math.floor(light.top / AIR.h); k <= light.bottom / AIR.h; k++) {
      const own = i * 12.9 + k * 78.2;
      const x = (i + 0.5 + 0.45 * Math.sin(own * 3.1)) * AIR.w + 7 * Math.sin(time * 0.5 + own);
      const y = (k + 0.5 + 0.45 * Math.sin(own * 5.7)) * AIR.h + 6 * Math.sin(time * 0.37 + own * 2);
      if (!isLit(light, { x, y })) continue;
      const far = Math.abs(x - light.x) / light.range;
      motes.push({ x, y, r: 0.8 + 0.6 * (1 + Math.sin(own * 7)), alpha: (1 - far) * (0.35 + 0.35 * Math.sin(time * 1.3 + own)) });
    }
  }
  return motes;
}
