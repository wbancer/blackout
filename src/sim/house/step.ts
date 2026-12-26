import { DT } from '../constants';
import { createPlayer, stepPlayer, type DeathCause, type Player } from '../player';
import { floorsAt } from '../terrain';
import type { Input } from '../types';
import type { HouseDef } from './def';
import { buildHouse, corridorAt, HATCH, type HouseLayout } from './layout';
import { connect, createCorridor, isBetweenMains, lay, socketInReach, type Corridor, type Side } from './wiring';

export const RESPAWN_SECONDS = 1;
/** Floor needed on both sides of a spot to respawn there. */
const SAFE_MARGIN = 40;

export interface HouseState {
  def: HouseDef;
  layout: HouseLayout;
  player: Player;
  corridors: Corridor[];
  status: 'playing' | 'complete';
  /** Wire is held in a corridor, between the mains. */
  wiring: boolean;
  /** Last safe place where the player stood. */
  safe: { x: number; y: number };
  /** Seconds until a dead player returns. */
  respawnIn: number;
}

export type HouseEvent =
  | { type: 'cableLaid'; corridor: number; x: number }
  | { type: 'socketConnected'; corridor: number; x: number; side: Side }
  | { type: 'corridorLive'; corridor: number }
  | { type: 'exitOpened' }
  | { type: 'died'; cause: DeathCause }
  /** The player was moved to `safe`: nothing to interpolate from. */
  | { type: 'respawned' }
  | { type: 'houseComplete' };

/** Corridor c feeds the lamps of the row below it and the appliances of the row above it. */
function createCorridors({ rows, columns, rooms }: HouseDef): Corridor[] {
  const row = (r: number) => (r < 0 ? [] : rooms.slice(r * columns, (r + 1) * columns));
  return Array.from({ length: rows + 1 }, (_, c) =>
    createCorridor([
      ...row(c).flatMap((room) => room.lamps.map((x) => ({ x, side: 'down' as const }))),
      ...row(c - 1).flatMap((room) => room.appliances.map(({ x }) => ({ x, side: 'up' as const }))),
    ]),
  );
}

export function createHouse(def: HouseDef): HouseState {
  const layout = buildHouse(def);
  return {
    def,
    layout,
    player: createPlayer(layout.start.x, layout.start.y),
    corridors: createCorridors(def),
    status: 'playing',
    wiring: false,
    safe: layout.start,
    respawnIn: 0,
  };
}

export const isExitOpen = ({ corridors }: Pick<HouseState, 'corridors'>): boolean => corridors.every((c) => c.live);

/** Advances the house by one DT, in place, and returns what happened. */
export function stepHouse(state: HouseState, input: Input): HouseEvent[] {
  if (state.status === 'complete') return [];
  const { player, layout } = state;
  if (player.mode === 'dead') return stepRespawn(state);

  const fromX = player.x;
  // While wiring, Up and Down connect sockets instead of ducking.
  const wiring = input.wire && isBetweenMains(fromX);
  stepPlayer(player, wiring ? { ...input, up: false, down: false } : input, layout.terrain);

  // The player just died, which nothing below may see as standing.
  if ((player.mode as Player['mode']) === 'dead') {
    state.wiring = false;
    state.respawnIn = RESPAWN_SECONDS;
    return [{ type: 'died', cause: player.deathCause! }];
  }
  const grounded = player.mode === 'ground';
  if (grounded && isSafe(state)) state.safe = { x: player.x, y: player.y };

  const corridor = corridorAt(layout, player.y);
  state.wiring = input.wire && corridor !== null && isBetweenMains(player.x);
  if (input.down && grounded && corridor === layout.rows && isExitOpen(state) && isOnHatch(player)) {
    state.status = 'complete';
    return [{ type: 'houseComplete' }];
  }
  return input.wire && corridor !== null ? wire(state, corridor, fromX, grounded ? input : null) : [];
}

const isOnHatch = ({ x }: Player) => Math.abs(x - HATCH.x) <= HATCH.halfW;

const isSafe = ({ player: { x, y }, layout }: HouseState) =>
  [-SAFE_MARGIN, SAFE_MARGIN].every((dx) => floorsAt(layout.terrain, x + dx).includes(y));

/** Lays cable from `fromX` to the player and connects the sockets asked for by `input`, if any. */
function wire(state: HouseState, index: number, fromX: number, input: Input | null): HouseEvent[] {
  const events: HouseEvent[] = [];
  const { x } = state.player;
  const before = state.corridors[index]!;
  let corridor = lay(before, fromX, x);
  if (corridor !== before) events.push({ type: 'cableLaid', corridor: index, x });

  for (const side of ['up', 'down'] as const) {
    const socket = input?.[side] && socketInReach(corridor, x, side);
    if (!socket) continue;
    corridor = connect(corridor, x, side);
    events.push({ type: 'socketConnected', corridor: index, x: socket.x, side });
  }
  state.corridors[index] = corridor;

  if (corridor.live && !before.live) {
    events.push({ type: 'corridorLive', corridor: index });
    if (isExitOpen(state)) events.push({ type: 'exitOpened' });
  }
  return events;
}

function stepRespawn(state: HouseState): HouseEvent[] {
  state.respawnIn -= DT;
  if (state.respawnIn > 0) return [];
  state.player = createPlayer(state.safe.x, state.safe.y);
  return [{ type: 'respawned' }];
}
