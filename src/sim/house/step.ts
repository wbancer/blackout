import { DT } from '../constants';
import { createPlayer, stepPlayer, type DeathCause, type Player } from '../player';
import type { Rng } from '../rng';
import { floorsAt } from '../terrain';
import { noInput, type Input } from '../types';
import { killPlayer } from './death';
import type { EnemyKind, HouseDef } from './def';
import { createEnemies, stepEnemies, type Enemy } from './enemies/step';
import { buildHouse, corridorAt, HATCH, type HouseLayout } from './layout';
import { createTvs, stepTvs, type Tv } from './tv';
import { isTouching, struggle, webHolding, type Web } from './web';
import { connect, createCorridor, isBetweenMains, lay, socketInReach, type Corridor, type Side } from './wiring';

/** How long enemies cannot kill a player who has just returned. */
export const PROTECTION_SECONDS = 2;
/** Floor needed on both sides of a spot to respawn there. */
const SAFE_MARGIN = 40;

export interface HouseState {
  def: HouseDef;
  layout: HouseLayout;
  player: Player;
  corridors: Corridor[];
  /** Those still alive. Each is changed in place, so it can be recognised from step to step. */
  enemies: Enemy[];
  /** The oldest first. */
  webs: Web[];
  tvs: Tv[];
  status: 'playing' | 'complete';
  /** Wire is held in a corridor, between the mains. */
  wiring: boolean;
  /** Last safe place where the player stood. */
  safe: { x: number; y: number };
  /** Seconds until a dead player returns. */
  respawnIn: number;
  /** Seconds left of the protection after a respawn. Falls kill nevertheless. */
  protectedFor: number;
}

export type HouseEvent =
  | { type: 'cableLaid'; corridor: number; x: number }
  | { type: 'socketConnected'; corridor: number; x: number; side: Side; /** Never connected before. */ first: boolean }
  | { type: 'corridorLive'; corridor: number }
  | { type: 'exitOpened' }
  /** Vermin have chewed through a connection. */
  | { type: 'socketLost'; corridor: number; x: number; side: Side }
  | { type: 'stomped'; kind: EnemyKind; x: number; y: number }
  | { type: 'kicked'; x: number; y: number }
  | { type: 'electrocuted'; kind: EnemyKind; x: number; y: number; facing: 1 | -1; /** By a kick. */ kicked: boolean }
  /** A kicked rat went down the gap, out of play. */
  | { type: 'ratFell'; x: number; y: number }
  /** A bat has taken the player along, or let go of him. */
  | { type: 'grabbed'; x: number; y: number }
  | { type: 'dropped'; x: number; y: number }
  /** The player has struggled free. */
  | { type: 'webTorn'; x: number; y: number }
  | { type: 'tvAwake'; x: number; y: number }
  | { type: 'tvCaught'; x: number; y: number }
  | { type: 'tvEscaped' }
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
    enemies: createEnemies(def),
    webs: [],
    tvs: createTvs(def),
    status: 'playing',
    wiring: false,
    safe: layout.start,
    respawnIn: 0,
    protectedFor: 0,
  };
}

export const isExitOpen = ({ corridors }: Pick<HouseState, 'corridors'>): boolean => corridors.every((c) => c.live);

/** Advances the house by one DT, in place, and returns what happened. */
export function stepHouse(state: HouseState, input: Input, rng: Rng): HouseEvent[] {
  if (state.status === 'complete') return [];
  const events = state.player.mode === 'dead' ? stepRespawn(state) : [...struggle(state, input), ...stepElectrician(state, input)];
  if (events.some((e) => e.type === 'houseComplete')) return events;
  // These do not stop while the player is dead.
  return [...events, ...stepEnemies(state, rng), ...stepTvs(state)];
}

/** The living player and his wiring. */
function stepElectrician(state: HouseState, input: Input): HouseEvent[] {
  const { player, layout } = state;
  state.protectedFor = Math.max(0, state.protectedFor - DT);

  const fromX = player.x;
  const keys = { ...input };
  // While wiring, Up and Down connect sockets instead of ducking.
  if (input.wire && isBetweenMains(fromX)) keys.up = keys.down = false;
  if (webHolding(state)) {
    keys.left = keys.right = false;
    // As if Space had been held for long, so that it does nothing.
    Object.assign(player, { vx: 0, jumpHeld: true, jumpBuffer: 0 });
  }
  stepPlayer(player, keys, layout.terrain);

  // The player just died, which nothing below may see as standing.
  if (player.mode === 'dead') return killPlayer(state, 'fall');
  if (player.mode === 'carried') {
    state.wiring = false;
    return [];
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
    events.push({ type: 'socketConnected', corridor: index, x: socket.x, side, first: !socket.everConnected });
  }
  state.corridors[index] = corridor;

  if (corridor.live && !before.live) {
    events.push({ type: 'corridorLive', corridor: index });
    if (isExitOpen(state)) events.push({ type: 'exitOpened' });
  }
  return events;
}

/** Whether the next step ends the pause after a death. */
export const isRespawnDue = ({ player, respawnIn }: HouseState): boolean => player.mode === 'dead' && respawnIn <= DT;

function stepRespawn(state: HouseState): HouseEvent[] {
  const due = isRespawnDue(state);
  state.respawnIn = Math.max(0, state.respawnIn - DT);
  // Only so that he does not lie in mid-air.
  stepPlayer(state.player, noInput, state.layout.terrain);
  if (!due) return [];
  state.player = createPlayer(state.safe.x, state.safe.y);
  state.webs = state.webs.filter((web) => !isTouching(web, state.player));
  state.protectedFor = PROTECTION_SECONDS;
  return [{ type: 'respawned' }];
}
