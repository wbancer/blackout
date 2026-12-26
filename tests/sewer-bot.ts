import { SIM_HZ } from '../src/sim/constants';
import { createRng } from '../src/sim/rng';
import { COLUMN_W, HATCH_Y, TIERS, tierFloor, type SewerLayout } from '../src/sim/sewer/layout';
import { stepSewer, type SewerEvent, type SewerState } from '../src/sim/sewer/step';
import { noInput, type Input } from '../src/sim/types';
import { distances, explore, footOf, type Cell } from './sewer-search';

const maps = new WeakMap<SewerLayout, Map<Cell, number>>();

/** Steps to the goal from every place in the sewer. */
function stepsToGoal(layout: SewerLayout): Map<Cell, number> {
  let steps = maps.get(layout);
  if (!steps) {
    steps = distances([footOf(explore(layout), layout, layout.goal.number)]);
    maps.set(layout, steps);
  }
  return steps;
}

/** Steps to the goal from where he is. */
export function stepsLeft({ player, layout }: Readonly<SewerState>): number {
  const distance = (c: Cell) => Math.abs(c.x - player.x) + Math.abs(c.y - player.y);
  return [...stepsToGoal(layout)].reduce((a, b) => (distance(b[0]) < distance(a[0]) ? b : a))[1];
}

/** What a player who knows the shortest way would press now. */
export function sewerBotInput({ player, layout, raft }: Readonly<SewerState>): Input {
  const steps = stepsToGoal(layout);
  const column = Math.floor(player.x / COLUMN_W);
  const here = [...steps.keys()].filter((c) => Math.floor(c.x / COLUMN_W) === column);
  const input = { ...noInput };

  if (player.mode === 'ladder') {
    // To the best of the floors that this ladder leads to.
    const ladder = layout.terrain.ladders.find((l) => l.x === player.x && player.y >= l.top && player.y <= l.bottom)!;
    const floors = here.filter((c) => c.y >= ladder.top && c.y <= ladder.bottom);
    const best = floors.reduce((a, b) => (steps.get(b)! < steps.get(a)! ? b : a));
    if (steps.get(best) === 0) input.up = true;
    else if (Math.abs(best.y - player.y) > 2) input[best.y < player.y ? 'up' : 'down'] = true;
    else input.right = true;
    return input;
  }
  if (raft && player.mode === 'ground' && player.y === raft.y) {
    // In the middle of the raft he waits for the ladder on the other side.
    const isThere = Math.abs(layout.crossing![1] - player.x) < 20;
    if (isThere) input.up = true;
    else if (Math.abs(raft.x - player.x) > 10) input[raft.x > player.x ? 'right' : 'left'] = true;
    return input;
  }
  const cell = here.find((c) => c.y === player.y);
  if (!cell) return input;
  // No next one: this is the foot of the ladder to the house.
  const next = cell.next.find((c) => steps.get(c)! < steps.get(cell)!) ?? { x: cell.x, y: HATCH_Y };
  if (next.y !== cell.y && Math.abs(cell.x - player.x) < 20) input[next.y < cell.y ? 'up' : 'down'] = true;
  else input[next.x > player.x ? 'right' : 'left'] = true;
  return input;
}

/** Plays until the sewer is complete or the time is up; returns all events and the time it took, and how much of it he spent below the dry tiers. */
export function crossSewer(state: SewerState, maxSeconds: number, rng = createRng(1)): { events: SewerEvent[]; seconds: number; rafting: number } {
  const events: SewerEvent[] = [];
  let [i, below] = [0, 0];
  for (; i < maxSeconds * SIM_HZ && state.status === 'playing'; i++) {
    events.push(...stepSewer(state, sewerBotInput(state), rng));
    if (state.player.y > tierFloor(TIERS - 1)) below++;
  }
  return { events, seconds: i / SIM_HZ, rafting: below / SIM_HZ };
}
