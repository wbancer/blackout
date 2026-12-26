import { Graphics } from 'pixi.js';
import { CORRIDOR_H, MAINS_X, SLAB_H } from '../sim/house/layout';
import { CELLS, cellX, type Corridor } from '../sim/house/wiring';
import { AMBER, CABLE, CABLE_LIVE } from './paint';

/** Height of the cable above the corridor floor: just over the player's head. */
export const CABLE_H = 95;
const HALF_CELL = cellX(0) - MAINS_X[0];
const PLATE = 0x20232c;

/** Glow, core and highlight of a live cable, widest first. */
const LIVE_STROKES = [
  { width: 30, color: CABLE_LIVE, alpha: 0.1 },
  { width: 18, color: CABLE_LIVE, alpha: 0.2 },
  { width: 8, color: CABLE_LIVE },
  { width: 3, color: 0xffe3fa },
];
const DEAD_STROKES = [{ width: 7, color: CABLE }];

/** Where a socket sits: the surface of the floor or of the ceiling. */
export const socketY = (floor: number, side: 'up' | 'down'): number => (side === 'down' ? floor : floor - CORRIDOR_H);

/** Cable, branches and sockets of a corridor. What is still missing is amber. */
export function drawCorridor(g: Graphics, { laid, sockets, live }: Corridor, floor: number): void {
  const cableY = floor - CABLE_H;
  const started = laid.includes(true);
  g.clear();

  for (let cell = 0; cell < CELLS; cell++) {
    if (!laid[cell]) g.moveTo(cellX(cell) - 5, cableY).lineTo(cellX(cell) + 5, cableY);
  }
  g.stroke(started ? { width: 4, color: AMBER, alpha: 0.9 } : { width: 3, color: 0xb9bfcc, alpha: 0.35 });
  for (const { x, side } of sockets.filter((s) => !s.connected)) {
    const end = socketY(floor, side);
    const dir = Math.sign(end - cableY);
    for (let y = cableY + dir * 10; (end - y) * dir > 14; y += dir * 16) g.moveTo(x, y).lineTo(x, y + dir * 7);
  }
  g.stroke({ width: 4, color: AMBER, alpha: started ? 0.9 : 0.5 });

  for (const style of live ? LIVE_STROKES : DEAD_STROKES) {
    for (let cell = 0; cell < CELLS; cell++) {
      if (!laid[cell]) continue;
      let last = cell;
      while (laid[last + 1]) last++;
      g.moveTo(cellX(cell) - HALF_CELL, cableY).lineTo(cellX(last) + HALF_CELL, cableY);
      cell = last;
    }
    for (const { x, side, connected } of sockets) {
      if (connected) g.moveTo(x, cableY).lineTo(x, socketY(floor, side) + (side === 'down' ? SLAB_H : -SLAB_H));
    }
    g.stroke(style);
  }

  MAINS_X.forEach((x, end) => {
    const joined = laid[end === 0 ? 0 : CELLS - 1];
    g.roundRect(x - 11, cableY - 11, 22, 22, 4).fill(joined ? CABLE_LIVE : PLATE);
    g.stroke({ width: 3, color: joined ? 0xffe3fa : AMBER });
  });
  for (const { x, side, connected } of sockets) {
    // Set into the slab, sticking out a little into the corridor.
    const y = side === 'down' ? floor - 5 : floor - CORRIDOR_H - SLAB_H + 1;
    g.roundRect(x - 21, y, 42, 24, 5).fill(PLATE);
    g.stroke({ width: 3, color: connected ? (live ? CABLE_LIVE : CABLE) : AMBER });
    if (connected) g.roundRect(x - 12, y + 6, 24, 12, 3).fill(live ? CABLE_LIVE : CABLE);
    else g.rect(x - 9, y + 6, 5, 12).rect(x + 4, y + 6, 5, 12).fill(AMBER);
  }
}
