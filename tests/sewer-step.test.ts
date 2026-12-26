import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../src/sim/constants';
import { kill, PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer, playerBody } from '../src/sim/player';
import { chance, createRng, int } from '../src/sim/rng';
import { HATCH_Y, tierFloor } from '../src/sim/sewer/layout';
import { createSewer, houseOverhead, stepSewer, type SewerEvent, type SewerState } from '../src/sim/sewer/step';
import { isBlocked } from '../src/sim/terrain';
import { noInput, type Input } from '../src/sim/types';
import { smallSewer } from './sewer';
import { crossSewer } from './sewer-bot';

const columnX = (column: number) => (column + 0.5) * 240;

/** The small sewer, with the player standing on a tier in the middle of a column. */
function standAt(column: number, tier: number, facing: 1 | -1 = 1): SewerState {
  const layout = smallSewer();
  const state: SewerState = { ...createSewer(1, 2, createRng(1)), layout, found: layout.walls.map(() => false) };
  state.player = { ...createPlayer(columnX(column), tierFloor(tier)), facing };
  return state;
}

function run(state: SewerState, keys: Partial<Input>, seconds: number, until = () => false): SewerEvent[] {
  const events: SewerEvent[] = [];
  for (let i = 0; i < Math.round(seconds * SIM_HZ) && !until(); i++) events.push(...stepSewer(state, { ...noInput, ...keys }));
  return events;
}
const types = (events: SewerEvent[]) => events.map((e) => e.type);

describe('a new sewer', () => {
  it('starts at the foot of the first ladder with no wall found', () => {
    const state = createSewer(2, 4, createRng(3));
    const { layout, player, found } = state;
    expect(state).toMatchObject({ kind: 'sewer', status: 'playing', respawnIn: 0, protectedFor: 0 });
    expect(player).toMatchObject(layout.start);
    expect(layout.goal.number).toBe(4);
    expect(found).toEqual(layout.walls.map(() => false));
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('walls', () => {
  it('are found once, when the lamp reaches them, and stay found', () => {
    const state = standAt(1, 0, -1);
    expect(run(state, {}, 0.5)).toEqual([]);
    const events = run(state, { right: true }, 3);
    expect(events).toEqual([{ type: 'wallFound', wall: 0, x: 3 * 240 - 20, y: tierFloor(0) }]);
    expect(state.found).toEqual([true, false, false]);
    run(state, { left: true }, 1);
    expect(state.found[0]).toBe(true);
  });

  it('stop him from both sides, jumping or not, seen or not', () => {
    const state = standAt(1, 0);
    run(state, { right: true, jump: true }, 3);
    expect(state.player.x).toBe(3 * 240 - 40);
    const beyond = standAt(4, 0);
    run(beyond, { left: true }, 3);
    expect(beyond.player.x).toBe(3 * 240 + 40);
  });

  it('are not lit while he is dead', () => {
    const state = standAt(2, 0);
    state.player.mode = 'dead';
    state.respawnIn = RESPAWN_SECONDS;
    expect(run(state, {}, 0.5)).toEqual([]);
  });
});

describe('ladders', () => {
  it('lead through the slabs, and off to the side at the floor between', () => {
    const state = standAt(4, 2);
    run(state, { up: true }, 0.3);
    run(state, { up: true, right: true }, 2, () => state.player.mode === 'ground');
    expect(state.player.y).toBe(tierFloor(1));
    run(state, {}, 0.1);
    run(state, { left: true }, 0.1);
    run(state, { up: true }, 2);
    expect(state.player).toMatchObject({ mode: 'ground', y: tierFloor(0) });
  });
});

describe('houses', () => {
  it('are locked unless the key fits, which is said once per climb', () => {
    const state = standAt(5, 0, -1);
    const events = run(state, { up: true }, 2);
    expect(events).toEqual([{ type: 'gateLocked', number: 2, x: columnX(5), y: HATCH_Y }]);
    expect(state).toMatchObject({ status: 'playing', player: { mode: 'ladder', y: HATCH_Y } });
    run(state, { down: true }, 0.2);
    expect(types(run(state, { up: true }, 1))).toEqual(['gateLocked']);
  });

  it('do not let anyone past the gate by jumping', () => {
    const state = standAt(1, 0);
    run(state, { up: true }, 1);
    let top = HATCH_Y;
    for (const dir of ['left', 'right'] as const) {
      run(state, { [dir]: true, jump: true }, 1, () => ((top = Math.min(top, state.player.y)), false));
      run(state, { up: true }, 1);
    }
    expect(top).toBe(HATCH_Y);
  });

  it('open at the top of the ladder if the key fits, and that is the end', () => {
    const state = standAt(8, 0);
    expect(types(run(state, { up: true }, 2))).toEqual(['sewerComplete']);
    expect(state.status).toBe('complete');
    const before = structuredClone(state);
    expect(run(state, { down: true }, 1)).toEqual([]);
    expect(state).toEqual(before);
  });

  it('tell where he is: the nearest one overhead', () => {
    const { houses } = createSewer(2, 4, createRng(1)).layout;
    const at = (x: number) => houseOverhead({ player: createPlayer(x, 0), layout: { ...smallSewer(), houses } }).number;
    expect([houses[0]!.x, houses[0]!.x + 2300, houses[0]!.x + 2500, houses[2]!.x + 300].map(at)).toEqual([2, 2, 3, 4]);
  });
});

it('wire does nothing', () => {
  const [a, b] = [standAt(1, 0), standAt(1, 0)];
  expect(run(a, { right: true, wire: true }, 2)).toEqual(run(b, { right: true }, 2));
  expect(a).toEqual(b);
});

it('returns a dead player to the last safe spot, protected, with all he has found', () => {
  const state = standAt(1, 0);
  run(state, { right: true }, 0.8);
  const { x } = state.player;
  expect(kill(state, 'spider')).toHaveLength(1);
  expect(run(state, { left: true }, RESPAWN_SECONDS - 0.05)).toEqual([]);
  expect(types(run(state, {}, 0.1))).toEqual(['respawned']);
  expect(state.player.x).toBeCloseTo(x);
  expect(state.found[0]).toBe(true);
  expect(state.protectedFor).toBeGreaterThan(PROTECTION_SECONDS - 0.1);
  run(state, {}, PROTECTION_SECONDS);
  expect(state.protectedFor).toBe(0);
});

it.each([[1, 2], [2, 4], [4, 5], [5, 7]])('someone who knows the way gets from house %i to house %i unharmed', (from, to) => {
  for (let seed = 1; seed <= 10; seed++) {
    const { events } = crossSewer(createSewer(from, to, createRng(seed)), 120);
    expect(types(events).filter((t) => t !== 'wallFound')).toEqual(['sewerComplete']);
    expect(events.length).toBeGreaterThan(5);
  }
});

it.each([1, 2, 3, 4, 5, 6])('nothing goes wrong with random keys (%i)', (seed) => {
  const rng = createRng(seed);
  const state = createSewer(2, 4, rng);
  let input: Input = noInput;
  for (let i = 0, left = 0; i < 120 * SIM_HZ && state.status === 'playing'; i++) {
    if (left-- <= 0) {
      left = int(rng, 1, SIM_HZ);
      const right = chance(rng, 0.55);
      input = { left: !right, right, up: chance(rng, 0.4), down: chance(rng, 0.3), jump: chance(rng, 0.3), wire: chance(rng, 0.5) };
    }
    const events = stepSewer(state, input);
    const { player, layout } = state;
    expect(types(events)).not.toContain('died');
    expect(player.x).toBeGreaterThanOrEqual(20);
    expect(player.x).toBeLessThanOrEqual(layout.width - 20);
    expect(player.y).toBeGreaterThanOrEqual(HATCH_Y);
    expect(player.y).toBeLessThanOrEqual(tierFloor(3));
    if (player.mode !== 'ladder') expect(isBlocked(layout.terrain, playerBody(player))).toBe(false);
  }
});
