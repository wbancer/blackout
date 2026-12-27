interface Point {
  x: number;
  y: number;
}

/** How something is heard: `volume` and `pan` (left -1, right 1). */
export interface Heard {
  volume: number;
  pan: number;
}

/** So far to the side a sound comes quite from there. */
const SIDE = 700;
/** It is never in one ear alone. */
const MOST_PAN = 0.85;

/** What comes from a place, for an ear at another. Beyond `reach` it is silent; through floors it is as if height were so many times as far. */
export function hearFrom(ear: Point, { x, y }: Point, reach: number, heights = 1): Heard {
  const distance = Math.hypot(x - ear.x, (y - ear.y) * heights);
  return {
    volume: Math.max(0, 1 - distance / reach) ** 2,
    pan: MOST_PAN * Math.min(1, Math.max(-1, (x - ear.x) / SIDE)),
  };
}

export const loudest = <T extends Heard>(all: readonly T[]): T | undefined => all.reduce<T | undefined>((a, b) => (a && a.volume >= b.volume ? a : b), undefined);
