import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { houseGlows, roomLights } from '../src/render/house-lights';
import { corridorFloor, HATCH } from '../src/sim/house/layout';
import { createHouse } from '../src/sim/house/step';
import { createCorridor } from '../src/sim/house/wiring';
import { complete } from './house';

const house7 = () => createHouse(HOUSES.find((h) => h.number === 7)!);

describe('the light in the rooms', () => {
  it('is out while nothing is live', () => {
    for (const room of roomLights(house7(), [null, null, null, null, null])) {
      expect(room).toMatchObject({ powered: false, lamps: 0, flood: 0 });
      expect(room.appliances.every((level) => level === 0)).toBe(true);
    }
  });

  it('comes from the corridor above, and the current for the appliances from the one below', () => {
    const rooms = roomLights(house7(), [null, Infinity, null, null, null]);
    // Two rooms in a row: the first row is above corridor 1, the second one below it.
    expect(rooms.map((r) => r.lamps)).toEqual([0, 0, 1, 1, 0, 0, 0, 0]);
    expect(rooms.map((r) => r.powered)).toEqual([true, true, false, false, false, false, false, false]);
    expect(rooms.map((r) => r.appliances)).toEqual([[1], [1], [0], [0, 0], [0], [0], [0, 0], [0]]);
  });

  it('lets the appliances above a corridor start one after the other, over both rooms', () => {
    const levels = roomLights(house7(), [null, null, null, null, 0.55]).slice(6).flatMap((r) => r.appliances);
    // Washer at 510, stereo at 760, computer at 1110.
    expect(levels[0]).toBe(1);
    expect(levels[1]!).toBeGreaterThan(0);
    expect(levels[1]!).toBeLessThan(1);
    expect(levels[2]!).toBe(0);
  });
});

describe('the small lights', () => {
  const kinds = (state: ReturnType<typeof house7>) => houseGlows(state).map((g) => g.kind);

  it('go with the player, except when his battery is empty', () => {
    const state = house7();
    state.player.x = 700;
    const near = (s: typeof state) => houseGlows(s).filter((g) => g.kind === 'player');
    expect(near(state)).toMatchObject([{ x: 700 }]);
    state.player.mode = 'dead';
    state.player.deathCause = 'fall';
    expect(near(state)).toHaveLength(1);
    state.player.deathCause = 'battery';
    expect(near(state)).toHaveLength(0);
  });

  it('mark every socket that is still to be connected', () => {
    const state = house7();
    const sockets = state.corridors.flatMap((c) => c.sockets).length;
    expect(kinds(state).filter((kind) => kind === 'socket')).toHaveLength(sockets);
    state.corridors = state.corridors.map(complete);
    expect(kinds(state)).not.toContain('socket');
  });

  it('show the way out once it is open', () => {
    const state = house7();
    expect(kinds(state)).not.toContain('hatch');
    state.corridors = state.corridors.map(complete);
    expect(houseGlows(state).find((g) => g.kind === 'hatch')).toMatchObject({ x: HATCH.x, y: corridorFloor(4) });
  });

  it('go with sparks and walking TVs, but not with a TV that stands in its room', () => {
    const state = house7();
    const [tv] = state.tvs;
    expect(houseGlows(state).some((g) => g.kind === 'tv')).toBe(false);
    Object.assign(tv!, { mode: 'walking', x: 611 });
    expect(houseGlows(state).filter((g) => g.kind === 'tv')).toMatchObject([{ x: 611 }]);
    Object.assign(tv!, { mode: 'gone' });
    expect(houseGlows(state).some((g) => g.kind === 'tv')).toBe(false);
    const spark = state.enemies.find((e) => e.kind === 'spark')!;
    expect(houseGlows(state).filter((g) => g.x === spark.x && g.y === spark.y).length).toBeGreaterThan(0);
  });

  it('warn of vermin at a connection', () => {
    const state = house7();
    const rat = state.enemies.find((e) => e.kind === 'rat')!;
    Object.assign(rat, { mode: 'chewing', socket: 0 });
    expect(kinds(state).filter((kind) => kind === 'chewing')).toHaveLength(1);
  });
});

it('a corridor without sockets has nothing to mark', () => {
  const state = house7();
  state.corridors = state.corridors.map(() => createCorridor([]));
  expect(houseGlows(state).filter((g) => g.kind === 'socket')).toEqual([]);
});
