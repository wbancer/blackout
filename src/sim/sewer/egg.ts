import { DT } from '../constants';
import { chance, type Rng } from '../rng';
import { createBulb } from './bulb';
import { createCreature } from './creature';
import { isLit, lampLight, type Light } from './lamp';
import type { SewerEvent, SewerState } from './step';

/** One may be laid when the player is no farther from the wall than this. */
export const EGG_RANGE = 800;
export const EGGS_AT_ONCE = 3;
const EGG_CHANCE = 0.5;
/** From the middle of the wall: between it and the ladders, and hidden by the crocodile that lays it. */
const BESIDE_WALL = 50;
/** Seconds in the light, all in all, until one hatches. */
export const HATCH_SECONDS = 0.6;
const BULB_CHANCE = 0.35;
/** Height of the point that has to be lit. */
const MIDDLE = 14;

export interface Egg {
  /** Where it stands on its floor. */
  x: number;
  y: number;
  /** Seconds that it has spent in the light. */
  lit: number;
}

export const createEgg = (x: number, y: number): Egg => ({ x, y, lit: 0 });

export const isEggLit = (light: Light, { x, y }: Egg): boolean => isLit(light, { x, y: y - MIDDLE });

/** To be called when a crocodile is halfway through a wall. The egg may come to lie on the side where the player is. */
export function layEgg(state: SewerState, wallX: number, floor: number, rng: Rng): SewerEvent[] {
  const { player, eggs } = state;
  const x = wallX + (player.x < wallX ? -BESIDE_WALL : BESIDE_WALL);
  if (Math.abs(player.x - wallX) > EGG_RANGE || eggs.some((e) => e.x === x && e.y === floor) || !chance(rng, EGG_CHANCE)) return [];
  const distance = (egg: Egg) => Math.abs(egg.x - player.x);
  const nearest = [...eggs].sort((a, b) => distance(a) - distance(b)).slice(0, EGGS_AT_ONCE - 1);
  state.eggs = [...nearest, createEgg(x, floor)];
  return [{ type: 'eggLaid', x, y: floor }];
}

/** Hatches those that the lamp has shone on for long enough. */
export function stepEggs(state: SewerState, rng: Rng): SewerEvent[] {
  const light = lampLight(state.player, state.layout, state.charge);
  if (!light) return [];
  for (const egg of state.eggs) if (isEggLit(light, egg)) egg.lit += DT;
  const ripe = state.eggs.filter((egg) => egg.lit >= HATCH_SECONDS);
  state.eggs = state.eggs.filter((egg) => !ripe.includes(egg));
  return ripe.map(({ x, y }) => {
    const into = chance(rng, BULB_CHANCE) ? 'bulb' : 'creature';
    if (into === 'bulb') state.bulbs.push(createBulb(x, y));
    else state.creatures.push(createCreature(x, y));
    return { type: 'hatched', x, y, into };
  });
}
