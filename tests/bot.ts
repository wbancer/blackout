import { corridorAt, corridorFloor, HATCH } from '../src/sim/house/layout';
import { isExitOpen, stepHouse, type HouseEvent, type HouseState } from '../src/sim/house/step';
import { webHolding } from '../src/sim/house/web';
import { cellX, socketInReach } from '../src/sim/house/wiring';
import { SIM_HZ } from '../src/sim/constants';
import { createRng } from '../src/sim/rng';
import { floorsAt } from '../src/sim/terrain';
import { noInput, type Input } from '../src/sim/types';

const nearest = (xs: number[], x: number) => xs.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

/** What a player who knows the rules would press now. Depends on the state alone. */
export function botInput(state: Readonly<HouseState>): Input {
  const { player, corridors, layout } = state;
  const { terrain } = layout;
  const here = corridorAt(layout, player.y);
  const input = { ...noInput };

  const walkTo = (x: number) => {
    if (Math.abs(x - player.x) < 4) return;
    const dir = x > player.x ? 1 : -1;
    input[dir > 0 ? 'right' : 'left'] = true;
    // Jump where the floor ends, and hold it for the full height.
    input.jump = player.mode === 'air' || !floorsAt(terrain, player.x + dir * 24).includes(player.y);
  };

  const todo = corridors.flatMap((c, i) => (c.live ? [] : [i]));
  const goal = todo.length === 0 ? layout.rows : here !== null && todo.includes(here) ? here : nearest(todo, here ?? 0);

  const aboveGoal = corridorFloor(goal) - player.y;
  if (player.mode === 'ladder' && aboveGoal >= 0 && aboveGoal <= 20) {
    // Jumps off, as there is no floor beside the ladder.
    walkTo(HATCH.x);
  } else if (player.mode === 'ladder' || (here !== null && here !== goal)) {
    const ladder = nearest(terrain.ladders.map((l) => l.x), player.x);
    if (Math.abs(ladder - player.x) > 20) walkTo(ladder);
    else input[corridorFloor(goal) < player.y ? 'up' : 'down'] = true;
  } else if (isExitOpen(state)) {
    walkTo(HATCH.x);
    input.down = Math.abs(HATCH.x - player.x) < 4;
  } else if (here !== null) {
    const corridor = corridors[goal]!;
    const missing = [
      ...corridor.laid.flatMap((laid, cell) => (laid ? [] : [cellX(cell)])),
      ...corridor.sockets.filter((s) => !s.connected).map((s) => s.x),
    ];
    input.wire = true;
    for (const side of ['up', 'down'] as const) input[side] = !!socketInReach(corridor, player.x, side);
    walkTo(nearest(missing, player.x));
  }
  return input;
}

/** The bot knows nothing of webs. Whoever is held presses Left and Right in turn, 8 times a second. */
export function struggling(state: Readonly<HouseState>, input: Input, step: number): Input {
  if (!webHolding(state)) return input;
  const left = Math.floor((8 * step) / SIM_HZ) % 2 === 0;
  return { ...input, left, right: !left };
}

/** Plays until the house is complete or the time is up; returns all events. */
export function playHouse(state: HouseState, maxSeconds: number, rng = createRng(1)): HouseEvent[] {
  const events: HouseEvent[] = [];
  for (let i = 0; i < maxSeconds * SIM_HZ && state.status === 'playing'; i++) {
    events.push(...stepHouse(state, botInput(state), rng));
  }
  return events;
}
