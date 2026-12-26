export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One-way floor: holds bodies coming from above, lets everything else through. */
export interface Platform {
  x1: number;
  x2: number;
  y: number;
}

export interface Ladder {
  x: number;
  top: number;
  bottom: number;
}

export interface Terrain {
  /** Block from all sides. */
  solids: Rect[];
  platforms: Platform[];
  ladders: Ladder[];
}

/** An upright box; (x, y) is the centre of its bottom edge. */
export interface Body {
  x: number;
  y: number;
  halfW: number;
  h: number;
}

const overlapsX = (b: Body, x1: number, x2: number) => b.x + b.halfW > x1 && b.x - b.halfW < x2;
const overlapsY = (b: Body, s: Rect) => b.y > s.y && b.y - b.h < s.y + s.h;

export const overlaps = (a: Body, b: Body): boolean =>
  overlapsX(a, b.x - b.halfW, b.x + b.halfW) && a.y > b.y - b.h && a.y - a.h < b.y;

export const isBlocked = (terrain: Terrain, body: Body): boolean =>
  terrain.solids.some((s) => overlapsX(body, s.x, s.x + s.w) && overlapsY(body, s));

/** Where the body ends up when moved sideways by dx: checks the whole path, so nothing is tunnelled. */
export function sweepX(terrain: Terrain, body: Body, dx: number): number {
  let x = body.x + dx;
  for (const s of terrain.solids) {
    if (!overlapsY(body, s)) continue;
    const left = s.x - body.halfW;
    const right = s.x + s.w + body.halfW;
    if (body.x <= left) x = Math.min(x, left);
    else if (body.x >= right) x = Math.max(x, right);
  }
  return x;
}

/** Same for a vertical move. `hit` tells whether a floor (moving down) or ceiling (moving up) stopped it. */
export function sweepY(terrain: Terrain, body: Body, dy: number): { y: number; hit: boolean } {
  const free = body.y + dy;
  let y = free;
  for (const s of terrain.solids) {
    if (!overlapsX(body, s.x, s.x + s.w)) continue;
    const under = s.y + s.h + body.h;
    if (body.y <= s.y) y = Math.min(y, s.y);
    else if (body.y >= under) y = Math.max(y, under);
  }
  for (const p of terrain.platforms) {
    if (body.y <= p.y && overlapsX(body, p.x1, p.x2)) y = Math.min(y, p.y);
  }
  return { y, hit: y !== free };
}

/** Heights of all floors, solid or one-way, at the given x. */
export const floorsAt = (terrain: Terrain, x: number): number[] => [
  ...terrain.solids.filter((s) => x >= s.x && x <= s.x + s.w).map((s) => s.y),
  ...terrain.platforms.filter((p) => x >= p.x1 && x <= p.x2).map((p) => p.y),
];
