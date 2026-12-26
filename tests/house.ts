import { expect } from 'vitest';
import { SIM_HZ } from '../src/sim/constants';
import type { GameState } from '../src/sim/game';
import type { EnemyDef, HouseDef } from '../src/sim/house/def';
import { corridorFloor } from '../src/sim/house/layout';
import { createHouse, stepHouse, type HouseEvent, type HouseState } from '../src/sim/house/step';
import { connect, lay, type Corridor } from '../src/sim/house/wiring';
import { createPlayer } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { noInput, type Input } from '../src/sim/types';

const LAMP = 700;
const room = { color: 0xffffff, appliances: [{ kind: 'fridge' as const, x: 1200 }], furniture: [] };
/** Corridor 0 has the lamp at 700, corridor 1 also the fridge at 1200, corridor 2 is the basement. */
export const oneColumn = (...enemies: EnemyDef[]): HouseDef => ({
  number: 1,
  rows: 2,
  columns: 1,
  rooms: [{ ...room, lamps: [LAMP] }, { ...room, lamps: [LAMP] }],
  enemies,
});
export const twoColumns = (...enemies: EnemyDef[]): HouseDef => ({
  number: 2,
  rows: 2,
  columns: 2,
  rooms: [1, 2].flatMap(() => [{ ...room, appliances: [{ kind: 'fridge', x: 600 }], lamps: [LAMP] }, { ...room, lamps: [1300] }]),
  enemies,
});

/** A house with the player standing at x in the given corridor. */
export function standAt(def: HouseDef, corridor: number, x: number): HouseState {
  const state = createHouse(def);
  state.player = createPlayer(x, corridorFloor(corridor));
  stepHouse(state, noInput, createRng(1));
  expect(state.player.mode).toBe('ground');
  return state;
}

/** The house that a game is in. */
export function houseOf({ stage }: GameState): HouseState {
  if (stage.kind !== 'house') throw new Error('not in a house');
  return stage;
}

/** Steps with the given keys held until `until` holds or the time is up. */
export function run(state: HouseState, keys: Partial<Input>, seconds: number, until = () => false, rng = createRng(1)): HouseEvent[] {
  const events: HouseEvent[] = [];
  for (let i = 0; i < Math.round(seconds * SIM_HZ) && !until(); i++) {
    events.push(...stepHouse(state, { ...noInput, ...keys }, rng));
  }
  return events;
}

export const tap = (state: HouseState, keys: Partial<Input>) => run(state, keys, 1 / SIM_HZ);
export const complete = (c: Corridor) => c.sockets.reduce((done, s) => connect(done, s.x, s.side), lay(c, 400, 1520));
export const of = (type: HouseEvent['type'], events: HouseEvent[]) => events.filter((e) => e.type === type);
export const types = (events: HouseEvent[]) => events.map((e) => e.type);
