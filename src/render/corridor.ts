import { Graphics } from 'pixi.js';
import { CABLE_H, CORRIDOR_H, MAINS_X, SLAB_H } from '../sim/house/layout';
import { CELLS, cellX, type Corridor, type Side } from '../sim/house/wiring';
import { AMBER, CABLE, CABLE_LIVE, drawGlow } from './paint';

const HALF_CELL = cellX(0) - MAINS_X[0];
const PLATE = 0x20232c;

/** Glow, core and highlight of a live cable, widest first. */
export const LIVE_STROKES = [
  { width: 30, color: CABLE_LIVE, alpha: 0.1 },
  { width: 18, color: CABLE_LIVE, alpha: 0.2 },
  { width: 8, color: CABLE_LIVE },
  { width: 3, color: 0xffe3fa },
];
const DEAD_STROKES = [{ width: 7, color: CABLE }];

/** Where a socket sits: the surface of the floor or of the ceiling. */
export const socketY = (floor: number, side: Side): number => (side === 'down' ? floor : floor - CORRIDOR_H);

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

/** Lies over the branch at x while vermin chew it: it flickers, to catch the eye from afar. */
export function drawChewing(g: Graphics, x: number, floor: number, side: Side, time: number): void {
  const contact = Math.sin(time * 41) + Math.sin(time * 27) > 0;
  const end = socketY(floor, side);
  if (contact) drawGlow(g, x, (floor - CABLE_H + end) / 2, 90, AMBER);
  g.moveTo(x, floor - CABLE_H).lineTo(x, end).stroke({ width: 11, color: contact ? 0xfff2c0 : 0x2b2e38 });
  const pulse = 1 + 0.12 * Math.sin(time * 12);
  // On the other side of the cable.
  const y = floor - CABLE_H + (side === 'down' ? -38 : 38);
  g.poly([x, y - 26 * pulse, x + 27 * pulse, y + 20 * pulse, x - 27 * pulse, y + 20 * pulse]);
  g.fill(AMBER).stroke({ width: 4, color: 0x241a08, join: 'round' });
  g.roundRect(x - 3, y - 11, 6, 17, 3).circle(x, y + 12, 3.5).fill(0x241a08);
}
