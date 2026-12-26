import { describe, expect, it } from 'vitest';
import { DT, SIM_HZ, STOREY, WORLD_W } from '../src/sim/constants';
import type { HouseDef } from '../src/sim/house/def';
import { killPlayer } from '../src/sim/house/death';
import { ARRIVAL_SECONDS, BAT_H, batBody, isComing, SATED_SECONDS, type Bat } from '../src/sim/house/enemies/bat';
import type { Enemy } from '../src/sim/house/enemies/step';
import { corridorAt, corridorFloor, GAP_LEFT, GAP_RIGHT, HOUSE_LEFT, HOUSE_RIGHT } from '../src/sim/house/layout';
import { createHouse } from '../src/sim/house/step';
import { spinWeb } from '../src/sim/house/web';
import { PROTECTION_SECONDS } from '../src/sim/life';
import { createPlayer, DUCK_H, PLAYER_H, playerBody } from '../src/sim/player';
import { createRng, range } from '../src/sim/rng';
import { isBlocked } from '../src/sim/terrain';
import type { Input } from '../src/sim/types';
import { complete, oneColumn, run, standAt, tap, twoColumns, types } from './house';

const BAT = { kind: 'bat' } as const;
const FLOOR = corridorFloor(1);
const LADDERS = [240, 1680];
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** The player stands at x in a corridor; the bat has just arrived from the left at the height of corridor 1. */
function scene(x: number, corridor = 1, def: HouseDef = oneColumn(BAT)) {
  const state = standAt(def, corridor, x);
  const bat = state.enemies[0] as Bat;
  flyIn(bat, 240);
  return { state, bat };
}
const flyIn = (bat: Bat, x: number, goal = 1) =>
  Object.assign(bat, { mode: 'flying', goal, crossing: true, facing: 1, course: { x, y: corridorFloor(goal) - 62 } });

/** The bat has the player. */
function carried(seed: number, def?: HouseDef) {
  const { state, bat } = scene(600, 1, def);
  const rng = createRng(seed);
  expect(run(state, {}, 5, () => state.player.mode === 'carried', rng)).toMatchObject([{ type: 'grabbed' }]);
  return { state, bat, rng };
}

const tallHouse = (enemies = [BAT]): HouseDef => {
  const { rooms } = oneColumn();
  return { number: 1, rows: 4, columns: 1, rooms: [...rooms, ...rooms], enemies };
};

describe('the way of the bat', () => {
  it('comes from outside after 10 s, from either side', () => {
    expect(ARRIVAL_SECONDS).toBe(10);
    const sides = SEEDS.map((seed) => {
      const state = standAt(oneColumn(BAT), 2, 100);
      const bat = state.enemies[0] as Bat;
      const rng = createRng(seed);
      run(state, {}, ARRIVAL_SECONDS - 0.05, undefined, rng);
      expect(bat.mode).toBe('away');
      run(state, {}, 0.1, undefined, rng);
      expect(bat.mode).toBe('flying');
      expect(Math.min(Math.abs(bat.x), Math.abs(bat.x - WORLD_W))).toBeGreaterThan(40);
      return bat.x < 0;
    });
    expect(new Set(sides).size).toBe(2);
  });

  it('leads through dark corridors only, and between them along the ladders, never into the basement', () => {
    const state = standAt(tallHouse(), 4, 960);
    state.corridors[2] = complete(state.corridors[2]!);
    const bat = state.enemies[0] as Bat;
    const seen = new Set<number>();
    run(state, {}, 240, () => {
      if (bat.mode === 'away') return false;
      const c = corridorAt(state.layout, bat.y);
      const inside = bat.x > HOUSE_LEFT && bat.x < HOUSE_RIGHT;
      if (inside) {
        expect(c).not.toBeNull();
        expect([2, 4]).not.toContain(c);
        seen.add(c!);
        // Clear of the floor and of the ceiling.
        expect(bat.y).toBeLessThan(corridorFloor(c!) - DUCK_H);
        expect(bat.y - BAT_H).toBeGreaterThan(corridorFloor(c!) - 180);
      } else if (bat.x > 60 && bat.x < WORLD_W - 60 && bat.crossing === false) {
        expect(Math.min(...LADDERS.map((x) => Math.abs(x - bat.x)))).toBeLessThanOrEqual(10.1);
      }
      expect(bat.y).toBeLessThanOrEqual(corridorFloor(3) - DUCK_H);
      return false;
    }, createRng(5));
    expect(seen).toEqual(new Set([0, 1, 3]));
    expect(bat.mode).toBe('flying');
  });

  it('is about 230 per second', () => {
    const { state, bat } = scene(100, 2);
    const { x } = bat.course;
    run(state, {}, 1);
    expect(bat.course.x - x).toBeCloseTo(230);
  });

  it('stays outside when every corridor is live, going up and down', () => {
    const state = standAt(tallHouse(), 4, 960);
    state.corridors = state.corridors.map(complete);
    const bat = state.enemies[0] as Bat;
    const levels = new Set<number>();
    const events = run(state, {}, 120, () => {
      if (bat.mode !== 'away') {
        expect(bat.x < 260 || bat.x > 1660).toBe(true);
        levels.add(Math.round((bat.y - corridorFloor(0)) / STOREY));
      }
      return false;
    }, createRng(2));
    expect(types(events)).not.toContain('electrocuted');
    expect(levels.size).toBeGreaterThan(2);
  });
});

describe('a bat in a corridor that goes live', () => {
  it('is electrocuted, and another one comes after 10 s', () => {
    const { state, bat } = scene(1700, 2);
    run(state, {}, 2);
    state.corridors[1] = complete(state.corridors[1]!);
    const { x, y } = bat;
    expect(tap(state, {})).toEqual([{ type: 'electrocuted', kind: 'bat', x, y, facing: 1, kicked: false }]);
    expect(state.enemies).toEqual([bat]);
    run(state, {}, ARRIVAL_SECONDS - 0.05);
    expect(bat.mode).toBe('away');
    run(state, {}, 0.1);
    expect(bat.mode).toBe('flying');
  });

  it('passes both mains unharmed otherwise', () => {
    const { state, bat } = scene(1700, 2);
    expect(run(state, {}, 10, () => !bat.crossing)).toEqual([]);
    expect(bat.course.x).toBe(1680);
  });

  it('turns back if it has not passed the main yet', () => {
    const { state, bat } = scene(1700, 2);
    run(state, {}, 5, () => bat.x > 350);
    state.corridors[1] = complete(state.corridors[1]!);
    run(state, {}, 1);
    expect(bat).toMatchObject({ mode: 'flying', course: { x: 240 } });
    expect(bat.goal).not.toBe(1);
  });
});

describe('the grip of the bat', () => {
  it('goes over a ducked player and takes a standing one, wherever he is', () => {
    expect([DUCK_H, PLAYER_H]).toEqual([48, 80]);
    for (let x = 500; x < 800; x += 7) {
      const { state, bat } = scene(x);
      run(state, { down: true }, 0.1);
      expect(run(state, { down: true }, 4)).toEqual([]);
      expect(bat.x).toBeGreaterThan(x + 100);
      expect(types(run(scene(x).state, {}, 4))).toContain('grabbed');
    }
  });

  it('is over the one and at the head of the other at every point of its wave', () => {
    const { state, bat } = scene(100, 2);
    tap(state, {});
    run(state, {}, 5, () => {
      const { y } = batBody(bat);
      expect(FLOOR - y).toBeGreaterThan(DUCK_H);
      expect(FLOOR - y).toBeLessThan(PLAYER_H);
      return false;
    });
  });

  it.each([['on the ladder', 'ladder'], ['in the air', 'air']] as const)('takes a player %s', (_, mode) => {
    const { state, bat } = scene(100, 2);
    Object.assign(bat, { crossing: false, course: { x: 240, y: FLOOR }, goal: 0 });
    Object.assign(state.player, createPlayer(240, FLOOR - 200), { mode });
    expect(types(run(state, mode === 'ladder' ? {} : { jump: true }, 1, () => state.player.mode === 'carried'))).toEqual(['grabbed']);
  });

  it('spares a protected and a dead player', () => {
    const { state } = scene(600);
    state.protectedFor = PROTECTION_SECONDS + 3;
    expect(run(state, {}, 4)).toEqual([]);
    const dead = scene(600).state;
    dead.player.mode = 'dead';
    dead.respawnIn = 4;
    expect(run(dead, {}, 3)).toEqual([]);
  });

  it('takes a player out of a web', () => {
    const { state } = scene(600);
    spinWeb(state, 1, 600);
    expect(types(run(state, {}, 7))).toEqual(['grabbed', 'dropped']);
    expect(state.player.mode).toBe('ground');
  });
});

describe('a carried player', () => {
  it('hangs from the bat whatever he presses, and lays no cable', () => {
    const { state, bat, rng } = carried(1);
    const keys: Partial<Input> = { left: true, up: true, down: true, jump: true, wire: true };
    // Taken off the floor at once, then along with the bat.
    run(state, keys, 0.3, undefined, rng);
    const events = run(state, keys, 0.5, () => {
      expect(Math.abs(state.player.x - bat.x)).toBeLessThan(8);
      expect(state.player.y).toBeLessThan(FLOOR);
      expect(state.wiring).toBe(false);
      return false;
    }, rng);
    expect(events).toEqual([]);
    expect(state.corridors.some((c) => c.laid.includes(true))).toBe(false);
  });

  it('moves smoothly from where he stood', () => {
    const { state, rng } = carried(1);
    let { x, y } = state.player;
    run(state, {}, 3, () => {
      expect(Math.hypot(state.player.x - x, state.player.y - y)).toBeLessThan(15);
      ({ x, y } = state.player);
      return false;
    }, rng);
  });

  it('is out of reach of all others', () => {
    const { state } = carried(1);
    expect([...killPlayer(state, 'spider'), ...killPlayer(state, 'rats'), ...killPlayer(state, 'spark')]).toEqual([]);
    state.enemies.push({ ...rat(), x: state.player.x - 40, facing: 1 } as Enemy);
    expect(types(run(state, {}, 0.2))).toEqual([]);
  });
  const rat = () => createHouse(oneColumn({ kind: 'rat', corridor: 1, x: 900 })).enemies[0]!;

  it('is dropped if the bat dies in flight, or if he is no longer there', () => {
    const { state, bat } = carried(1);
    run(state, {}, 0.3);
    state.corridors[1] = complete(state.corridors[1]!);
    expect(types(tap(state, {}))).toEqual(['dropped', 'electrocuted']);
    expect(state.player.mode).toBe('air');

    const gone = carried(1);
    Object.assign(gone.state.player, createPlayer(100, corridorFloor(2)));
    tap(gone.state, {});
    expect(gone.bat.mode).toBe('flying');
    expect(bat.mode).toBe('away');
  });
});

describe('the drop', () => {
  /** Follows many flights to their end. */
  const flights = (def?: HouseDef) =>
    Array.from({ length: 60 }, (_, i) => {
      const { state, bat, rng } = carried(i + 1, def);
      let steps = 0;
      const events = run(state, {}, 10, () => {
        steps++;
        expect(isBlocked(state.layout.terrain, playerBody(state.player))).toBe(false);
        return state.player.mode !== 'carried';
      }, rng);
      expect(types(events)).toEqual(['dropped']);
      return { state, bat, rng, seconds: steps / SIM_HZ, x: state.player.x, y: state.player.y };
    });

  it.each([
    ['one column', oneColumn(BAT)],
    ['two columns', twoColumns(BAT)],
  ])('comes after 1 to 2.5 s, in a corridor or by a ladder: %s', (_, def) => {
    const drops = flights(def);
    for (const { seconds, x } of drops) {
      expect(seconds).toBeGreaterThan(0.95);
      expect(seconds).toBeLessThan(2.5);
      const outside = LADDERS.some((l) => Math.abs(l - x) <= 20);
      expect(outside || (x > HOUSE_LEFT && x < HOUSE_RIGHT)).toBe(true);
      if (def.columns === 2) expect(x > GAP_LEFT - 20 && x < GAP_RIGHT + 20).toBe(false);
    }
    const outside = drops.filter(({ x }) => x < HOUSE_LEFT || x > HOUSE_RIGHT).length;
    expect(outside).toBeGreaterThan(5);
    expect(outside).toBeLessThan(55);
    expect(new Set(drops.map(({ x }) => Math.round(x / 50))).size).toBeGreaterThan(8);
  });

  it('starts a new fall from there, with nothing left over from before', () => {
    for (const { state, y } of flights()) expect(state.player).toMatchObject({ mode: 'air', fallFrom: y, vx: 0, vy: 0 });
    const { state } = carried(1);
    // A long way up, long ago; and Space just pressed.
    Object.assign(state.player, { fallFrom: -3000, jumpBuffer: 0.1, coyote: 0.08 });
    let top = Infinity;
    const events = run(state, { jump: true }, 6, () => {
      if (state.player.mode === 'air') top = Math.min(top, state.player.vy);
      return state.player.mode === 'ground';
    });
    expect(types(events)).toEqual(['dropped']);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(state.player.mode).toBe('ground');
  });

  it('beside the house can be survived from any height by holding Up', () => {
    const rng = createRng(9);
    for (let c = 0; c < 4; c++) {
      for (const ladder of LADDERS) {
        const { state, bat } = scene(100, 4, tallHouse());
        const x = ladder + range(rng, -20, 20);
        const y = corridorFloor(c) - 18;
        Object.assign(state.player, createPlayer(x, y), { mode: 'carried' });
        Object.assign(bat, { mode: 'carrying', timer: 0, goal: c, crossing: false, x, y: y - 92, course: { x: ladder, y: y - 92 } });
        expect(types(run(state, { up: true }, 0.2))).toEqual(['dropped']);
        expect(state.player).toMatchObject({ mode: 'ladder', x: ladder });
      }
    }
  });

  it('is followed by 4 s in which the bat leaves him alone', () => {
    expect(SATED_SECONDS).toBe(4);
    const { state, bat, rng } = carried(1);
    run(state, {}, 5, () => state.player.mode === 'air', rng);
    run(state, {}, 0.5, undefined, rng);
    const harass = () => (Object.assign(bat, { course: { x: state.player.x, y: state.player.y - 62 } }), false);
    expect(run(state, {}, SATED_SECONDS - 0.6, harass, rng)).toEqual([]);
    expect(types(run(state, {}, 0.3, () => harass() || state.player.mode === 'carried', rng))).toEqual(['grabbed']);
  });
});

describe('the warning', () => {
  /** Seconds for which the player at x in corridor 1 has been warned when he is grabbed. */
  function warning(x: number, seed: number): number {
    const state = standAt(oneColumn(BAT), 1, x);
    const bat = state.enemies[0] as Bat;
    bat.timer = 0;
    let warned = 0;
    const events = run(state, {}, 60, () => {
      if (state.player.mode === 'carried') return true;
      warned = isComing(state, bat) ? warned + DT : 0;
      return false;
    }, createRng(seed));
    expect(types(events)).toEqual(['grabbed']);
    return warned;
  }

  it('comes in time wherever he stands', () => {
    for (const seed of SEEDS) for (const x of [400, 440, 700, 1100, 1500]) expect(warning(x, seed)).toBeGreaterThan(1.2);
  });

  it('comes on a ladder too', () => {
    const { state, bat } = scene(100, 4, tallHouse());
    Object.assign(bat, { crossing: false, goal: 3, course: { x: 240, y: corridorFloor(0) } });
    Object.assign(state.player, createPlayer(240, corridorFloor(2)), { mode: 'ladder' });
    tap(state, {});
    expect(isComing(state, bat)).toBe(false);
    run(state, {}, 5, () => isComing(state, bat));
    expect(state.player.y - bat.y).toBeGreaterThan(400);
    expect(types(run(state, {}, 1.2))).toEqual([]);
  });

  it('is not given for a bat that flies elsewhere, away, or has just let him go', () => {
    const { state, bat } = scene(600);
    tap(state, {});
    expect(isComing(state, bat)).toBe(true);
    for (const change of [{ goal: 0 }, { facing: -1 }, { ignoreFor: 1 }, { mode: 'away' }] as const) {
      expect(isComing(state, { ...bat, ...change })).toBe(false);
    }
  });
});

it('a bat is plain data', () => {
  const { state } = carried(1);
  expect(JSON.parse(JSON.stringify(state))).toEqual(state);
});
