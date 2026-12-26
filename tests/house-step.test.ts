import { describe, expect, it } from 'vitest';
import type { HouseDef } from '../src/sim/house/def';
import { corridorFloor } from '../src/sim/house/layout';
import { createHouse, isExitOpen, type HouseState } from '../src/sim/house/step';
import { cellAt, disconnect, lay, type Corridor } from '../src/sim/house/wiring';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer } from '../src/sim/player';
import { playHouse } from './bot';
import { complete, run, standAt, tap, types } from './house';

const room = { color: 0xffffff, furniture: [] };
const oneColumn: HouseDef = {
  number: 1,
  rows: 2,
  columns: 1,
  rooms: [
    { ...room, lamps: [700], appliances: [{ kind: 'tv', x: 1200 }] },
    { ...room, lamps: [800], appliances: [{ kind: 'fridge', x: 600 }] },
  ],
  enemies: [],
};
const twoColumns: HouseDef = {
  number: 2,
  rows: 3,
  columns: 2,
  rooms: Array.from({ length: 3 }, () => [
    { ...room, lamps: [600], appliances: [{ kind: 'tv' as const, x: 760 }] },
    { ...room, lamps: [1300], appliances: [{ kind: 'fridge' as const, x: 1100 }] },
  ]).flat(),
  enemies: [],
};

/** `oneColumn` unless told otherwise. */
const at = (corridor: number, x: number, def = oneColumn) => standAt(def, corridor, x);
const laidCount = (c: Corridor | undefined) => c!.laid.filter(Boolean).length;
const totalLaid = (state: HouseState) => state.corridors.reduce((n, c) => n + laidCount(c), 0);

describe('createHouse', () => {
  it('gives corridor c the lamps of row c and the appliances of row c-1', () => {
    const sockets = createHouse(oneColumn).corridors.map((c) => c.sockets.map((s) => [s.x, s.side]));
    expect(sockets).toEqual([[[700, 'down']], [[800, 'down'], [1200, 'up']], [[600, 'up']]]);
  });

  it('is plain data', () => {
    const state = createHouse(oneColumn);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('laying cable', () => {
  it('lays while walking with Wire held, in the current corridor only', () => {
    const state = at(1, 900);
    const events = run(state, { wire: true, right: true }, 0.5);
    const { laid } = state.corridors[1]!;
    expect(laid.slice(cellAt(900), cellAt(state.player.x) + 1)).not.toContain(false);
    expect(laidCount(state.corridors[1])).toBe(totalLaid(state));
    expect(types(events)).toContain('cableLaid');
    expect(events[0]).toMatchObject({ corridor: 1 });
  });

  it('leaves no holes at any speed', () => {
    const state = at(1, 500);
    state.player.vx = 9000;
    run(state, { wire: true, right: true }, 0.05);
    expect(state.player.x).toBeGreaterThan(800);
    expect(state.corridors[1]!.laid.slice(cellAt(500), cellAt(state.player.x) + 1)).not.toContain(false);
  });

  it('lays nothing without Wire', () => {
    const state = at(1, 500);
    expect(run(state, { right: true }, 2)).toEqual([]);
    expect(totalLaid(state)).toBe(0);
  });

  it('lays nothing outside the mains', () => {
    const state = at(1, 380);
    run(state, { wire: true, left: true }, 0.2);
    const onGround = at(2, 100);
    run(onGround, { wire: true, right: true }, 0.5);
    expect(totalLaid(state) + totalLaid(onGround)).toBe(0);
  });

  it('spans the gap when jumping over it', () => {
    const state = at(1, 700, twoColumns);
    run(state, { wire: true, right: true }, 2, () => state.player.x > 890);
    run(state, { wire: true, right: true, jump: true }, 2, () => state.player.x > 1100);
    expect(state.player.y).toBe(corridorFloor(1));
    expect(state.corridors[1]!.laid.slice(cellAt(700), cellAt(1100))).not.toContain(false);
  });

  it('lays nothing while falling between two corridors', () => {
    const state = at(1, 700, twoColumns);
    state.player = createPlayer(960, corridorFloor(1) + 10);
    run(state, { wire: true }, 2, () => state.player.y > corridorFloor(1) + 200);
    expect(totalLaid(state)).toBe(0);
  });
});

describe('connecting sockets', () => {
  it('connects with Wire and the direction of the socket', () => {
    const state = at(1, 1190);
    expect(tap(state, { up: true })).toEqual([]);
    expect(types(tap(state, { wire: true, down: true }))).not.toContain('socketConnected');
    expect(tap(state, { wire: true, up: true })).toContainEqual({
      type: 'socketConnected', corridor: 1, x: 1200, side: 'up', first: true,
    });
    expect(types(tap(state, { wire: true, up: true }))).toEqual([]);
  });

  it('tells a repaired connection from a first one', () => {
    const state = at(1, 1200);
    tap(state, { wire: true, up: true });
    state.corridors[1] = disconnect(state.corridors[1]!, 1);
    expect(tap(state, { wire: true, up: true })).toEqual([
      { type: 'socketConnected', corridor: 1, x: 1200, side: 'up', first: false },
    ]);
  });

  it('is not possible out of reach or in the air', () => {
    const far = at(1, 1150);
    tap(far, { wire: true, up: true });
    const airborne = at(1, 1200);
    tap(airborne, { jump: true });
    tap(airborne, { jump: true, wire: true, up: true });
    expect(airborne.player.mode).toBe('air');
    for (const { corridors } of [far, airborne]) expect(corridors[1]!.sockets.some((s) => s.connected)).toBe(false);
  });

  it('keeps the player upright and walking', () => {
    const state = at(1, 600);
    run(state, { wire: true, down: true, right: true }, 0.5);
    expect(state.player.ducking).toBe(false);
    expect(state.player.x).toBeGreaterThan(700);
    run(state, { down: true }, 0.1);
    expect(state.player.ducking).toBe(true);
  });

  it('reports the corridor going live once', () => {
    const state = at(0, 420);
    const events = run(state, { wire: true, right: true, down: true }, 5, () => state.player.x > 1515);
    // The first two cells, left of the start.
    events.push(...run(state, { wire: true, left: true }, 5, () => state.player.x < 401));
    expect(state.corridors[0]!.live).toBe(true);
    expect(events.filter((e) => e.type === 'corridorLive')).toEqual([{ type: 'corridorLive', corridor: 0 }]);
    expect(types(events)).not.toContain('exitOpened');
  });
});

it('ladders work with Wire held', () => {
  const state = at(2, 240);
  run(state, { wire: true, up: true }, 0.5);
  expect(state.player.mode).toBe('ladder');
  expect(state.player.y).toBeLessThan(corridorFloor(2) - 100);
});

describe('exit', () => {
  const HATCH = 960;

  it('stays closed while any corridor is not live', () => {
    const state = at(2, HATCH);
    state.corridors = state.corridors.map((c, i) => (i === 1 ? c : complete(c)));
    expect(isExitOpen(state)).toBe(false);
    expect(run(state, { down: true }, 0.2)).toEqual([]);
    expect(state.status).toBe('playing');
    expect(state.player.ducking).toBe(true);
  });

  it('opens with the last piece of the last corridor', () => {
    const state = at(2, 595);
    state.corridors = state.corridors.map((c, i) => (i === 2 ? lay(c, 400, 1520) : complete(c)));
    // Wakes the TV, which is not the point here.
    tap(state, {});
    expect(types(tap(state, { wire: true, up: true }))).toEqual(['socketConnected', 'corridorLive', 'exitOpened']);
    expect(isExitOpen(state)).toBe(true);
  });

  it.each([true, false])('completes the house with Down, Wire held: %s', (wire) => {
    const state = at(2, HATCH + 20);
    state.corridors = state.corridors.map(complete);
    expect(tap(state, { down: true, wire })).toEqual([{ type: 'houseComplete', charge: state.charge }]);
    expect(state.status).toBe('complete');
    const { x } = state.player;
    expect(run(state, { right: true }, 0.5)).toEqual([]);
    expect(state.player.x).toBe(x);
  });

  it('needs the player to be on the hatch', () => {
    for (const [corridor, x] of [[2, HATCH + 80], [1, HATCH]] as const) {
      const state = at(corridor, x);
      state.corridors = state.corridors.map(complete);
      run(state, { down: true }, 0.2);
      expect(state.status).toBe('playing');
    }
  });
});

describe('dying', () => {
  /** Walks with cable from x=700 in the attic into the gap: three storeys, deadly. */
  function fall() {
    const state = at(0, 700, twoColumns);
    const events = run(state, { wire: true, right: true }, 5, () => state.player.mode === 'air');
    // Steering on would land him in the next corridor.
    events.push(...run(state, { wire: true }, 5, () => state.player.mode === 'dead'));
    expect(state.player.mode).toBe('dead');
    return { state, events };
  }

  it('is reported once, then the player returns to the last safe spot after a pause', () => {
    const { state, events } = fall();
    expect(events.filter((e) => e.type === 'died')).toEqual([{ type: 'died', cause: 'fall' }]);
    expect(run(state, {}, RESPAWN_SECONDS - 0.05)).toEqual([]);
    expect(state.player.mode).toBe('dead');
    expect(types(run(state, {}, 0.1))).toEqual(['respawned']);
    expect(state.player.y).toBe(corridorFloor(0));
    expect(state.player.x).toBeGreaterThan(800);
    expect(state.player.x).toBeLessThan(912 - 20);
    run(state, {}, 1);
    expect(state.player).toMatchObject({ mode: 'ground', y: corridorFloor(0) });
  });

  it('keeps the wiring', () => {
    const { state } = fall();
    const wired = structuredClone(state.corridors);
    expect(totalLaid(state)).toBeGreaterThan(8);
    run(state, { wire: true, up: true }, RESPAWN_SECONDS - 0.05);
    run(state, {}, 1);
    expect(state.corridors).toEqual(wired);
  });

  it('protects the returned player for a while', () => {
    const { state } = fall();
    expect(state.protectedFor).toBe(0);
    run(state, {}, 2 * RESPAWN_SECONDS, () => state.player.mode !== 'dead');
    expect(state.protectedFor).toBe(PROTECTION_SECONDS);
    run(state, {}, PROTECTION_SECONDS - 0.05);
    expect(state.protectedFor).toBeGreaterThan(0);
    run(state, {}, 0.1);
    expect(state.protectedFor).toBe(0);
  });

  it('is not prevented by the protection when falling', () => {
    const { state } = fall();
    run(state, {}, 2 * RESPAWN_SECONDS, () => state.player.mode !== 'dead');
    run(state, { right: true }, 1, () => state.player.x > 940);
    let before = 0;
    const events = run(state, {}, PROTECTION_SECONDS, () => {
      if (state.player.mode === 'dead') return true;
      before = state.protectedFor;
      return false;
    });
    expect(before).toBeGreaterThan(0);
    expect(events).toEqual([{ type: 'died', cause: 'fall' }]);
    expect(state.protectedFor).toBe(0);
  });
});

it.each([oneColumn, twoColumns])('a scripted player finishes a house with $columns column(s)', (def) => {
  const state = createHouse(def);
  const events = playHouse(state, 240);
  expect(types(events)).not.toContain('died');
  expect(state.status).toBe('complete');
});
