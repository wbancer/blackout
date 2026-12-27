import type { Graphics } from 'pixi.js';
import { CABLE_H, MAINS_X, SLAB_H } from '../sim/house/layout';
import { CELLS, cellX, type Corridor, type Side } from '../sim/house/wiring';
import { branchFill, pulseReach } from './going-live';
import { AMBER, CABLE, CABLE_LIVE, drawGlow } from './paint';
import { socketY } from './socket';

const HALF_CELL = cellX(0) - MAINS_X[0];
const PLATE = 0x20232c;
const PLATE_LIGHT = 0x4b5162;
const HOT = 0xffe3fa;

export interface Stroke {
  width: number;
  color: number;
  alpha?: number;
}

/** Edge, core and highlight of a live cable. */
export const LIVE_STROKES: Stroke[] = [
  { width: 10, color: 0xb02d96 },
  { width: 7, color: CABLE_LIVE },
  { width: 3, color: HOT },
];
/** What gives its halo. */
export const HALO_STROKES: Stroke[] = [{ width: 16, color: 0xe63ec4, alpha: 0.75 }];
const DEAD_STROKES: Stroke[] = [
  { width: 9, color: 0x3a1a3c },
  { width: 6, color: 0xb0459b },
  { width: 1.8, color: 0xd88acb },
];

/** Ends of the branch of a socket: at the cable, and in the slab. */
function branchOf({ side }: { side: Side }, floor: number): [from: number, to: number] {
  return [floor - CABLE_H, socketY(floor, side) + (side === 'down' ? SLAB_H : -SLAB_H)];
}

/** Cable, branches and sockets of a corridor as they are without current. What is still missing is amber. */
export function drawCorridor(g: Graphics, { laid, sockets }: Corridor, floor: number): void {
  const cableY = floor - CABLE_H;
  const started = laid.includes(true);
  g.clear();

  for (let cell = 0; cell < CELLS; cell++) {
    if (!laid[cell]) g.moveTo(cellX(cell) - 5, cableY).lineTo(cellX(cell) + 5, cableY);
  }
  g.stroke(started ? { width: 4.5, color: AMBER } : { width: 3, color: 0xd5dbe8, alpha: 0.6 });
  for (const { x, side } of sockets.filter((s) => !s.connected)) {
    const end = socketY(floor, side);
    const dir = Math.sign(end - cableY);
    for (let y = cableY + dir * 10; (end - y) * dir > 14; y += dir * 16) g.moveTo(x, y).lineTo(x, y + dir * 7);
  }
  g.stroke({ width: 4, color: AMBER, alpha: started ? 1 : 0.8 });

  for (const style of DEAD_STROKES) {
    for (let cell = 0; cell < CELLS; cell++) {
      if (!laid[cell]) continue;
      let last = cell;
      while (laid[last + 1]) last++;
      g.moveTo(cellX(cell) - HALF_CELL, cableY).lineTo(cellX(last) + HALF_CELL, cableY);
      cell = last;
    }
    for (const socket of sockets) {
      const [from, to] = branchOf(socket, floor);
      if (socket.connected) g.moveTo(socket.x, from).lineTo(socket.x, to);
    }
    g.stroke(style);
  }

  MAINS_X.forEach((x, end) => drawJunction(g, x, cableY, laid[end === 0 ? 0 : CELLS - 1] ? CABLE_LIVE : null));
  for (const { x, side, connected } of sockets) drawSocket(g, x, floor, side, connected ? CABLE : null, connected ? CABLE : AMBER);
}

/** A socket is set into the slab, sticking out a little into the corridor. `plug`: colour of what is in it, if anything. */
function drawSocket(g: Graphics, x: number, floor: number, side: Side, plug: number | null, frame: number) {
  const y = side === 'down' ? socketY(floor, side) - 5 : socketY(floor, side) - SLAB_H + 1;
  g.roundRect(x - 21, y, 42, 24, 5).fill(PLATE);
  g.roundRect(x - 17, y + 3, 34, 2, 1).fill(PLATE_LIGHT);
  g.roundRect(x - 21, y, 42, 24, 5).stroke({ width: 3, color: frame });
  if (plug !== null) g.roundRect(x - 12, y + 6, 24, 12, 3).fill(plug);
  else g.rect(x - 9, y + 6, 5, 12).rect(x + 4, y + 6, 5, 12).fill(AMBER);
}

/** Where the cable leaves a main. */
function drawJunction(g: Graphics, x: number, y: number, plug: number | null) {
  g.roundRect(x - 13, y - 13, 26, 26, 5).fill(PLATE).stroke({ width: 3, color: plug === null ? AMBER : HOT });
  g.roundRect(x - 7, y - 7, 14, 14, 3).fill(plug ?? PLATE_LIGHT);
}

/** The current in a live corridor, as far as it has come so many seconds after the last connection. */
export function drawCurrent(g: Graphics, { sockets }: Corridor, floor: number, seconds: number, strokes: readonly Stroke[]): void {
  const cableY = floor - CABLE_H;
  const [left, right] = MAINS_X;
  const reach = Math.min(pulseReach(seconds), (right - left) / 2);
  for (const style of strokes) {
    g.moveTo(left, cableY).lineTo(left + reach, cableY).moveTo(right, cableY).lineTo(right - reach, cableY);
    for (const socket of sockets) {
      const [from, to] = branchOf(socket, floor);
      const part = branchFill(seconds, socket.x, Math.abs(to - from));
      if (part > 0) g.moveTo(socket.x, from).lineTo(socket.x, from + (to - from) * part);
    }
    g.stroke({ ...style, cap: 'butt' });
  }
}

/** Plugs and junctions under current, which lie over the ends of the cable. */
export function drawLivePlugs(g: Graphics, { sockets }: Corridor, floor: number): void {
  for (const x of MAINS_X) drawJunction(g, x, floor - CABLE_H, CABLE_LIVE);
  for (const { x, side } of sockets) drawSocket(g, x, floor, side, CABLE_LIVE, CABLE_LIVE);
}

/** Heads of the pulse: bright, with a tail. */
export function drawPulse(g: Graphics, { sockets }: Corridor, floor: number, seconds: number): void {
  const cableY = floor - CABLE_H;
  const [left, right] = MAINS_X;
  const reach = pulseReach(seconds);
  const spot = (x: number, y: number) => void g.circle(x, y, 9);
  if (reach < (right - left) / 2) {
    for (const [x, dir] of [[left + reach, -1], [right - reach, 1]] as const) {
      g.poly([x, cableY - 7, x + dir * 130, cableY, x, cableY + 7]);
      spot(x, cableY);
    }
  }
  for (const socket of sockets) {
    const [from, to] = branchOf(socket, floor);
    const part = branchFill(seconds, socket.x, Math.abs(to - from));
    if (part > 0 && part < 1) spot(socket.x, from + (to - from) * part);
  }
  g.fill(0xffffff);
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
