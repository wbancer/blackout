import { describe, expect, it } from 'vitest';
import { DT } from '../src/sim/constants';
import { PLAYER_H } from '../src/sim/player';
import { createCreature, CREATURE_HALF_W, CREATURE_SPEED, creatureBody, WARNING_SECONDS, type Creature } from '../src/sim/sewer/creature';
import { createEgg } from '../src/sim/sewer/egg';
import { COLUMN_W, tierFloor, WALL_W } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';
import type { Input } from '../src/sim/types';
import { run, standAt, types } from './sewer';

/** One that has just hatched so far from the player. */
function hatched(distance: number, column = 5, tier = 3): { state: SewerState; creature: Creature } {
  const state = standAt(column, tier);
  const creature = createCreature(state.player.x + distance, tierFloor(tier));
  state.creatures = [creature];
  return { state, creature };
}

describe('the creature', () => {
  it('flaps its wings for half a second, harmless even to someone who stands in it', () => {
    expect([WARNING_SECONDS, CREATURE_SPEED]).toEqual([0.5, 320]);
    const { state, creature } = hatched(10);
    const { x } = creature;
    expect(run(state, {}, WARNING_SECONDS - 2 * DT)).toEqual([]);
    expect(creature.x).toBe(x);
    expect(types(run(state, {}, 0.1))).toEqual(['died']);
    expect(state.player.deathCause).toBe('creature');
  });

  it.each([1, -1])('then flies towards the side where the player is by then (%i)', (side) => {
    const { state, creature } = hatched(-300 * side);
    run(state, {}, WARNING_SECONDS + DT);
    const { x } = creature;
    run(state, {}, 0.5);
    expect(creature.x - x).toBeCloseTo(side * 0.5 * CREATURE_SPEED);
    // Someone who has gone past it in the meantime has it behind him.
    const past = hatched(-20 * side);
    past.state.player.x += 100 * side * -2;
    run(past.state, {}, WARNING_SECONDS + 2 * DT);
    expect(past.creature.facing).toBe(-side);
  });

  it('flies over someone who ducks, but not over someone who stands', () => {
    const { state, creature } = hatched(300);
    expect(types(run(state, { down: true }, 2))).toEqual([]);
    expect(creature.x).toBeLessThan(state.player.x);
    expect(types(run(hatched(300).state, {}, 2))).toEqual(['died']);
  });

  it('waits for someone who is in a jump, and passes by someone on a ladder', () => {
    const { state, creature } = hatched(300);
    run(state, {}, 0.3);
    run(state, { jump: true }, 0.5);
    expect(state.player.mode).toBe('air');
    expect(creature.mode).toBe('hatching');
    run(state, {}, 0.5);
    expect(creature.mode).toBe('flying');

    const climber = hatched(300, 4, 1);
    Object.assign(climber.state.player, { mode: 'ladder' });
    expect(types(run(climber.state, {}, 1.5))).not.toContain('died');
    expect(climber.creature.x).toBeLessThan(climber.state.player.x);
  });

  it('ends at the first wall, or at the end of the sewer', () => {
    // Tier 1 has a wall before column 6.
    const { state, creature } = hatched(-600, 5, 1);
    state.player.x = 6 * COLUMN_W + 200;
    const events = run(state, {}, 4);
    const face = 6 * COLUMN_W - WALL_W / 2 - CREATURE_HALF_W;
    expect(events).toEqual([{ type: 'creatureGone', x: face, y: creature.y, facing: 1 }]);
    expect(state.creatures).toEqual([]);

    const open = hatched(-300);
    run(open.state, { down: true }, 8);
    expect(open.state.creatures).toEqual([]);
  });

  it('spares a protected player', () => {
    const { state } = hatched(100);
    state.protectedFor = 2;
    expect(types(run(state, {}, 1.5))).toEqual([]);
  });

  it('stays in its tier', () => {
    const { state, creature } = hatched(300);
    const floor = tierFloor(3);
    run(state, { down: true }, 1.2);
    const { y, h } = creatureBody(creature);
    expect(y).toBeLessThan(floor - 48);
    expect(y).toBeGreaterThan(floor - PLAYER_H);
    expect(y - h).toBeGreaterThan(floor - 170);
  });
});

describe('ducking within half a second of the hatching', () => {
  const REACTIONS = [0, 0.25, 0.4, 0.5];

  interface Attempt {
    state: SewerState;
    /** From him to the egg, which is in front of him. */
    distance: number;
    /** Keys until he reacts, by holding Down alone. */
    before: Partial<Input>;
    /** Seconds without a jump at the beginning, so that he may be anywhere in it when the egg hatches. */
    wait?: number;
  }

  /** The reactions that come too late, out of those above; null if the egg does not hatch at all. */
  function fatal({ state, distance, before, wait = 0 }: Attempt): { reactions: number[]; inTheAir: boolean } | null {
    const { player } = state;
    state.eggs = [createEgg(player.x + distance, player.y)];
    const hatches = () => state.eggs.length === 0;
    run(state, { ...before, jump: false }, wait, hatches);
    run(state, before, 2.5, hatches);
    if (!hatches()) return null;
    // Whatever has hatched, he has to do with a creature.
    state.creatures = [...state.creatures, ...state.bulbs.map((b) => createCreature(b.x, player.y))].slice(0, 1);
    Object.assign(state.creatures[0]!, { y: Math.round(state.creatures[0]!.y) });
    state.bulbs = [];
    let inTheAir = false;
    const reactions = REACTIONS.filter((reaction) => {
      const one = structuredClone(state);
      const events = run(one, before, reaction);
      inTheAir ||= one.player.mode === 'air';
      events.push(...run(one, { down: true }, 3));
      return types(events).includes('died');
    });
    return { reactions, inTheAir };
  }

  /** Tries all of them, and tells which ones fail. */
  function tryAll(attempts: Attempt[]) {
    const tried = attempts.flatMap((attempt) => {
      const { distance, before, wait } = attempt;
      const from = attempt.state.player.x;
      const outcome = fatal(attempt);
      return outcome ? [{ from, distance, before, wait, ...outcome }] : [];
    });
    return {
      hatched: tried.length,
      inTheAir: tried.filter((one) => one.inTheAir).length,
      nearest: Math.min(...tried.map((one) => one.distance)),
      failures: tried.filter((one) => one.reactions.length > 0),
    };
  }
  const steps = (from: number, to: number, by: number) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);
  const inTheOpen = (before: Partial<Input>, wait?: number) =>
    steps(40, 700, 10).map((distance) => ({ state: standAt(2, 3), distance, before, wait }));

  it('always saves someone who stands, at whatever distance he can light it', () => {
    const { nearest, hatched: count, failures } = tryAll(inTheOpen({}));
    expect(nearest).toBe(180);
    expect(count).toBeGreaterThan(20);
    expect(failures).toEqual([]);
  });

  it('always saves someone who was ducking already, though he can light it from closer', () => {
    const { nearest, failures } = tryAll(inTheOpen({ down: true }));
    expect(nearest).toBe(90);
    expect(failures).toEqual([]);
  });

  it('always saves someone who runs up to it', () => {
    const { hatched: count, failures } = tryAll(inTheOpen({ right: true }));
    expect(count).toBeGreaterThan(20);
    expect(failures).toEqual([]);
  });

  it('always saves someone who jumps at it, on the spot or running', () => {
    const attempts = [{ jump: true }, { right: true, jump: true }].flatMap((before) => steps(0, 0.7, 0.05).flatMap((wait) => inTheOpen(before, wait)));
    const { inTheAir, failures } = tryAll(attempts);
    expect(inTheAir).toBeGreaterThan(50);
    expect(failures).toEqual([]);
  });

  it('always saves someone at a ladder, where Down makes him climb instead', () => {
    // Tier 1 has one down at column 4.
    const attempts = [{}, { right: true }].flatMap((before) =>
      steps(-400, 30, 10).flatMap((offset) =>
        steps(170, 450, 20).map((distance) => {
          const state = standAt(4, 1);
          state.player.x += offset;
          return { state, distance, before };
        }),
      ),
    );
    expect(tryAll(attempts).failures).toEqual([]);
  });
});
