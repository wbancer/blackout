import type { HouseDef } from '../sim/house/def';
import { corridorFloor, HATCH } from '../sim/house/layout';
import { isExitOpen, type HouseState } from '../sim/house/step';
import { PLAYER_H } from '../sim/player';
import { applianceLevel, floodLevel, lampLevel, startOrder } from './going-live';
import { socketY } from './socket';

// Which lights a house gives, and how bright each is: 0 is off, 1 is on.

export interface RoomLight {
  /** Its appliances have current, although they may not have started yet. */
  powered: boolean;
  lamps: number;
  /** How far its colours have come back. */
  flood: number;
  /** In the order of the house data. */
  appliances: number[];
}

/** For all rooms, from the ages of the live corridors: see `createLiveClock`. */
export function roomLights({ def }: { def: HouseDef }, ages: readonly (number | null)[]): RoomLight[] {
  const { columns, rooms } = def;
  return rooms.map((room, i) => {
    const row = Math.floor(i / columns);
    const [above, below] = [ages[row] ?? 0, ages[row + 1] ?? 0];
    const all = rooms.slice(row * columns, (row + 1) * columns).flatMap((r) => r.appliances);
    const order = startOrder(all.map((a) => a.x));
    return {
      powered: ages[row + 1] != null,
      lamps: lampLevel(above),
      flood: floodLevel(above),
      appliances: room.appliances.map((a) => applianceLevel(below, order[all.indexOf(a)]!)),
    };
  });
}

export type GlowKind = 'player' | 'socket' | 'chewing' | 'hatch' | 'tv' | 'spark';

export interface Glow {
  kind: GlowKind;
  x: number;
  y: number;
}

/** The small round lights. */
export function houseGlows(state: HouseState): Glow[] {
  const { player, corridors, enemies, tvs, layout } = state;
  const glows: Glow[] = [];
  const add = (kind: GlowKind, x: number, y: number) => void glows.push({ kind, x, y });

  if (player.deathCause !== 'battery') add('player', player.x, player.y - PLAYER_H / 2);
  corridors.forEach(({ sockets }, c) => {
    for (const { x, side, connected } of sockets) if (!connected) add('socket', x, socketY(corridorFloor(c), side));
  });
  for (const enemy of enemies) {
    if (enemy.kind === 'spark') add('spark', enemy.x, enemy.y);
    if (!('socket' in enemy) || enemy.socket === null) continue;
    const { x, side } = corridors[enemy.corridor]!.sockets[enemy.socket]!;
    add('chewing', x, socketY(corridorFloor(enemy.corridor), side));
  }
  for (const { mode, x, y } of tvs) if (mode === 'walking' || mode === 'hopping') add('tv', x, y - 50);
  if (isExitOpen(state)) add('hatch', HATCH.x, corridorFloor(layout.rows));
  return glows;
}
