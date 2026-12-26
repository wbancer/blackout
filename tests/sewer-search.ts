import { PLAYER_H, PLAYER_HALF_W } from '../src/sim/player';
import { COLUMN_W, HATCH_Y, type SewerLayout } from '../src/sim/sewer/layout';
import { floorsAt, sweepX } from '../src/sim/terrain';

/** A place to stand: the middle of a column, on one of the floors. */
export interface Cell {
  x: number;
  y: number;
  /** Cells a step away: the next column, or the next floor along a ladder. */
  next: Cell[];
}

/** All places and ways of a sewer, found out from its terrain alone. */
export function explore({ terrain, width }: SewerLayout): Cell[] {
  const floors = [...new Set(terrain.platforms.map((p) => p.y))];
  const rows = floors.map((y) =>
    Array.from({ length: width / COLUMN_W }, (_, c): Cell => ({ x: (c + 0.5) * COLUMN_W, y, next: [] })),
  );
  const link = (a: Cell, b: Cell) => {
    a.next.push(b);
    b.next.push(a);
  };
  for (const row of rows) {
    row.slice(1).forEach((cell, i) => {
      const from = row[i]!;
      const body = { x: from.x, y: from.y, halfW: PLAYER_HALF_W, h: PLAYER_H };
      if (sweepX(terrain, body, cell.x - from.x) === cell.x) link(from, cell);
    });
  }
  const cells = rows.flat();
  for (const { x, top, bottom } of terrain.ladders) {
    const passed = floorsAt(terrain, x).filter((y) => y >= top && y <= bottom).sort((a, b) => a - b);
    const along = passed.map((y) => cells.find((c) => c.x === x && c.y === y)!);
    along.slice(1).forEach((cell, i) => link(along[i]!, cell));
  }
  return cells;
}

/** Steps to each cell that can be reached from any of the given ones. */
export function distances(from: readonly Cell[]): Map<Cell, number> {
  const steps = new Map(from.map((cell) => [cell, 0]));
  // A Map also visits what is added on the way.
  for (const [cell, n] of steps) {
    for (const next of cell.next) if (!steps.has(next)) steps.set(next, n + 1);
  }
  return steps;
}

/** The foot of the ladder that leads up to the given house. */
export function footOf(cells: readonly Cell[], { terrain, houses }: SewerLayout, number: number): Cell {
  const { x } = houses.find((h) => h.number === number)!;
  const ladder = terrain.ladders.find((l) => l.x === x && l.top === HATCH_Y)!;
  return cells.find((c) => c.x === x && c.y === ladder.bottom)!;
}
