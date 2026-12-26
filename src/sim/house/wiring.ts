import { MAINS_X } from './layout';

const CELL_W = 20;
const [LEFT_MAIN, RIGHT_MAIN] = MAINS_X;
/** Cells of cable between the two mains. */
export const CELLS = (RIGHT_MAIN - LEFT_MAIN) / CELL_W;
/** How far from a socket the player can still connect it. */
export const SOCKET_REACH = 26;

/** Cable laid this many cells or fewer from a main joins it, so pressing Wire slightly late leaves no stub. */
const MAIN_SNAP = 2;

/** Lamps are below the corridor, appliances above it. */
export type Side = 'up' | 'down';

export interface Socket {
  x: number;
  cell: number;
  side: Side;
  connected: boolean;
  /** Stays set after a disconnection. */
  everConnected: boolean;
}

/** Never modified: the functions below return a new corridor, or the same one if nothing changes. */
export interface Corridor {
  readonly laid: readonly boolean[];
  readonly sockets: readonly Readonly<Socket>[];
  readonly live: boolean;
}

export const isBetweenMains = (x: number): boolean => x >= LEFT_MAIN && x <= RIGHT_MAIN;

export const cellAt = (x: number): number =>
  Math.min(Math.max(Math.floor((x - LEFT_MAIN) / CELL_W), 0), CELLS - 1);

/** Centre of a cell. */
export const cellX = (cell: number): number => LEFT_MAIN + (cell + 0.5) * CELL_W;

export const createCorridor = (sockets: readonly { x: number; side: Side }[]): Corridor => ({
  laid: Array<boolean>(CELLS).fill(false),
  sockets: sockets.map(({ x, side }) => ({ x, cell: cellAt(x), side, connected: false, everConnected: false })),
  live: false,
});

const change = (corridor: Corridor, parts: Partial<Corridor>): Corridor => {
  const next = { ...corridor, ...parts };
  return { ...next, live: next.laid.every(Boolean) && next.sockets.every((s) => s.connected) };
};

/** Lays cable over all cells touched on the way from x1 to x2. */
export function lay(corridor: Corridor, x1: number, x2: number): Corridor {
  const from = Math.min(x1, x2);
  const to = Math.max(x1, x2);
  if (to < LEFT_MAIN || from > RIGHT_MAIN) return corridor;
  let first = cellAt(from);
  let last = cellAt(to);
  if (first <= MAIN_SNAP) first = 0;
  if (last >= CELLS - 1 - MAIN_SNAP) last = CELLS - 1;
  if (corridor.laid.slice(first, last + 1).every(Boolean)) return corridor;
  return change(corridor, { laid: corridor.laid.map((laid, cell) => laid || (cell >= first && cell <= last)) });
}

/** The nearest unconnected socket on the given side that a player at x can connect. */
export const socketInReach = (corridor: Corridor, x: number, side: Side): Socket | undefined =>
  corridor.sockets
    .filter((s) => !s.connected && s.side === side && Math.abs(s.x - x) <= SOCKET_REACH)
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];

export function connect(corridor: Corridor, x: number, side: Side): Corridor {
  const socket = socketInReach(corridor, x, side);
  if (!socket) return corridor;
  return change(corridor, {
    laid: corridor.laid.with(socket.cell, true),
    sockets: corridor.sockets.map((s) => (s === socket ? { ...s, connected: true, everConnected: true } : s)),
  });
}

/** Undoes a connection. Live corridors are out of reach for vermin, so nothing happens there. */
export function disconnect(corridor: Corridor, socket: number): Corridor {
  if (corridor.live || !corridor.sockets[socket]?.connected) return corridor;
  return change(corridor, {
    sockets: corridor.sockets.map((s, i) => (i === socket ? { ...s, connected: false } : s)),
  });
}
