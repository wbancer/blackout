import { DT } from '../constants';
import { createLife, kill, rememberSafe, stepBattery, stepRespawn, type Life, type LifeEvent } from '../life';
import { stepPlayer } from '../player';
import type { Rng } from '../rng';
import type { Input } from '../types';
import { stepBulbs, type Bulb } from './bulb';
import { stepCreatures, type Creature } from './creature';
import { placeCrocodiles, stepCrocodile, type Crocodile } from './crocodile';
import { stepEggs, type Egg } from './egg';
import { generateSewer } from './generate';
import { lampLight } from './lamp';
import { buildSewer, HATCH_Y, WATER_Y, type SewerLayout, type StreetHouse } from './layout';
import { createRaft, stepRaft, withRaft, type Raft } from './raft';

export interface SewerState extends Life {
  kind: 'sewer';
  layout: SewerLayout;
  status: 'playing' | 'complete';
  /** For each wall whether the lamp has ever shone on it. */
  found: boolean[];
  /** Each is changed in place, so it can be recognised from step to step. */
  crocodiles: Crocodile[];
  eggs: Egg[];
  /** What the eggs have turned into. */
  bulbs: Bulb[];
  creatures: Creature[];
  /** Null in a sewer without a crossing. */
  raft: Raft | null;
}

export type SewerEvent =
  | LifeEvent
  /** (x, y) is the foot of the wall, on the side he sees. */
  | { type: 'wallFound'; wall: number; x: number; y: number }
  /** He has climbed up to a house that his key does not fit. */
  | { type: 'gateLocked'; number: number; x: number; y: number }
  /** The player has landed on the back of a crocodile, and rebounds. */
  | { type: 'bounced'; x: number; y: number }
  | { type: 'eggLaid'; x: number; y: number }
  | { type: 'hatched'; x: number; y: number; into: 'bulb' | 'creature' }
  | { type: 'bulbCaught'; x: number; y: number }
  /** It has flown into a wall. */
  | { type: 'creatureGone'; x: number; y: number; facing: 1 | -1 }
  | { type: 'sewerComplete' };

/** A new sewer from one building number to another, with so many crocodiles, and with a crossing by raft or without. */
export function createSewer(from: number, to: number, rng: Rng, crocodiles: number, withCrossing = false): SewerState {
  const layout = buildSewer(generateSewer(from, to, rng, withCrossing));
  return {
    kind: 'sewer',
    ...createLife(layout.start),
    layout,
    status: 'playing',
    found: layout.walls.map(() => false),
    crocodiles: placeCrocodiles(layout, crocodiles, rng),
    eggs: [],
    bulbs: [],
    creatures: [],
    raft: createRaft(layout),
  };
}

type Place = Pick<SewerState, 'player' | 'layout'>;

/** The house nearest to him, up on the street. */
export const houseOverhead = ({ player, layout }: Place): StreetHouse =>
  layout.houses.reduce((a, b) => (Math.abs(b.x - player.x) < Math.abs(a.x - player.x) ? b : a));

/** The house at whose hatch he is, at the top of its ladder. */
export const houseAtHatch = ({ player, layout }: Place): StreetHouse | undefined =>
  player.mode === 'ladder' && player.y === HATCH_Y ? layout.houses.find((h) => h.x === player.x) : undefined;

/** Advances the sewer by one DT, in place, and returns what happened. */
export function stepSewer(state: SewerState, input: Input, rng: Rng): SewerEvent[] {
  if (state.status === 'complete') return [];
  if (state.raft) stepRaft(state, state.raft);
  const events = state.player.mode === 'dead' ? comeBack(state) : stepElectrician(state, input);
  if (events.some((e) => e.type === 'sewerComplete')) return events;
  if (stepBattery(state)) events.push(...kill(state, 'battery'));
  // These do not stop while the player is dead.
  return [
    ...events,
    ...state.crocodiles.flatMap((croc) => stepCrocodile(state, croc, input, rng)),
    ...stepCreatures(state),
    ...stepBulbs(state),
    ...stepEggs(state, rng),
  ];
}

const comeBack = (state: SewerState): SewerEvent[] => (stepRespawn(state) ? [{ type: 'respawned' }] : []);

/** The living player and his lamp. */
function stepElectrician(state: SewerState, input: Input): SewerEvent[] {
  const { player, layout } = state;
  state.protectedFor = Math.max(0, state.protectedFor - DT);
  const from = houseAtHatch(state);
  stepPlayer(player, input, withRaft(layout.terrain, state.raft));
  if (player.mode === 'dead') return kill(state, 'fall');
  if (player.y > WATER_Y) return kill(state, 'water');
  // The raft is not part of the layout, so nowhere on it counts as safe.
  rememberSafe(state);

  const house = houseAtHatch(state);
  if (house?.number === layout.goal.number) {
    state.status = 'complete';
    return [{ type: 'sewerComplete' }];
  }
  const events = lookAhead(state);
  if (house && !from) events.push({ type: 'gateLocked', number: house.number, x: player.x, y: player.y });
  return events;
}

/** Finds the wall that the lamp shines on. */
function lookAhead({ player, layout, charge, found }: SewerState): SewerEvent[] {
  const light = lampLight(player, layout, charge);
  if (light === null || light.wall === null || found[light.wall]) return [];
  found[light.wall] = true;
  return [{ type: 'wallFound', wall: light.wall, x: light.x + light.facing * light.reach, y: light.bottom }];
}
