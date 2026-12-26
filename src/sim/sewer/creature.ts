import { DT } from '../constants';
import { kill } from '../life';
import { playerBody } from '../player';
import { overlaps, sweepX, type Body } from '../terrain';
import type { SewerEvent, SewerState } from './step';

export const CREATURE_HALF_W = 24;
const CREATURE_H = 28;
export const CREATURE_SPEED = 320;
/** Its lowest edge above the floor: over a ducked player, but into the head of a standing one. */
const FLY_H = 58;
/** So long it flaps its wings and rises, before it does any harm. */
export const WARNING_SECONDS = 0.5;

/** Flies along its tier at the player, as far as the next wall. */
export interface Creature {
  /** Middle of its lowest edge. */
  x: number;
  y: number;
  facing: 1 | -1;
  mode: 'hatching' | 'flying' | 'gone';
  /** Seconds left of hatching. */
  timer: number;
  /** Distance flown so far, in units. */
  phase: number;
}

export const createCreature = (x: number, floor: number): Creature => ({
  x,
  y: floor,
  facing: 1,
  mode: 'hatching',
  timer: WARNING_SECONDS,
  phase: 0,
});

export const creatureBody = ({ x, y }: Creature): Body => ({ x, y, halfW: CREATURE_HALF_W, h: CREATURE_H });

export function stepCreatures(state: SewerState): SewerEvent[] {
  const events = state.creatures.flatMap((creature) => stepCreature(state, creature));
  state.creatures = state.creatures.filter((creature) => creature.mode !== 'gone');
  return events;
}

function stepCreature(state: SewerState, creature: Creature): SewerEvent[] {
  const { player, layout: { terrain } } = state;
  if (creature.mode === 'hatching') {
    creature.facing = player.x < creature.x ? -1 : 1;
    if (creature.timer > 0) creature.y -= (FLY_H / WARNING_SECONDS) * DT;
    creature.timer -= DT;
    // In mid-air he could not duck, so it waits until he has landed.
    if (creature.timer <= 0 && player.mode !== 'air') creature.mode = 'flying';
    return [];
  }
  const { facing } = creature;
  const step = CREATURE_SPEED * DT;
  const x = sweepX(terrain, creatureBody(creature), facing * step);
  if (x !== creature.x + facing * step) {
    Object.assign(creature, { x, mode: 'gone' });
    return [{ type: 'creatureGone', x, y: creature.y, facing }];
  }
  creature.x = x;
  creature.phase += step;
  // Nor could he duck on a ladder, which is therefore a refuge.
  return player.mode !== 'ladder' && overlaps(creatureBody(creature), playerBody(player)) ? kill(state, 'creature') : [];
}
