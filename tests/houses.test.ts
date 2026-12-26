import { describe, expect, it } from 'vitest';
import { HOUSES, startFrom } from '../src/data/houses';
import { FURNISHING_W, type EnemyKind, type HouseDef, type RoomDef } from '../src/sim/house/def';
import { buildHouse, corridorFloor, ROOMS_LEFT, ROOMS_RIGHT, SLAB_H } from '../src/sim/house/layout';
import { createHouse } from '../src/sim/house/step';
import { createRng } from '../src/sim/rng';
import { floorsAt } from '../src/sim/terrain';
import { playHouse } from './bot';
import { of, run } from './house';

const LAMP_W = 60;
/** Far enough apart that a socket is never confused with its neighbour. */
const SOCKET_SPACING = 60;

const placed = ({ enemies }: HouseDef) => enemies.flatMap((e) => ('corridor' in e ? [e] : []));

it('starts with house 1, and house 2 is the first with two columns', () => {
  expect(HOUSES[0]).toMatchObject({ number: 1, rows: 3, columns: 1 });
  expect(HOUSES[1]).toMatchObject({ number: 2, rows: 3, columns: 2 });
});

it.each([
  ['', 0],
  ['?house=1', 0],
  ['?house=2', 1],
  ['?house=3', 0],
  ['?house=4', 2],
  ['?house=7', 4],
  ['?house=8', 5],
  ['?house=12', 7],
  ['?house=', 0],
  ['?house=x', 0],
])('the address "%s" starts at house index %i', (search, index) => {
  expect(startFrom(search)).toEqual([index, 'house']);
});

it.each([
  ['?sewer=2', [1, 'sewer']],
  ['?seed=5&sewer=1', [0, 'sewer']],
  ['?sewer=3', [0, 'house']],
  // Nothing comes after the last one.
  ['?sewer=10', [6, 'sewer']],
  ['?sewer=12', [0, 'house']],
])('the address "%s" starts at %j', (search, start) => {
  expect(startFrom(search)).toEqual(start);
});

it('introduces the enemies one by one, and then mixes them', () => {
  const kinds = HOUSES.map((h) => [...new Set(h.enemies.map((e) => e.kind))].sort());
  expect(kinds).toEqual([
    ['caterpillar'],
    ['caterpillar', 'rat'],
    ['bat', 'caterpillar', 'rat'],
    ['bat', 'rat', 'spider'],
    ...Array(4).fill(['bat', 'caterpillar', 'rat', 'spark', 'spider']),
  ]);
  const rats = placed(HOUSES[1]!).filter((e) => e.kind === 'rat');
  expect([0, 1, 2].map((c) => rats.filter((r) => r.corridor === c).length)).toContain(2);
  const count = (kind: EnemyKind) => HOUSES.map((h) => h.enemies.filter((e) => e.kind === kind).length);
  expect(count('bat')).toEqual([0, 0, 1, 1, 1, 1, 1, 1]);
  expect(count('spark')).toEqual([0, 0, 0, 0, 1, 1, 1, 2]);
  expect(count('spider')).toEqual([0, 0, 0, 2, 3, 2, 3, 4]);
  // Two sparks begin at different mains.
  expect(HOUSES[7]!.enemies.filter((e) => e.kind === 'spark')).toEqual([{ kind: 'spark' }, { kind: 'spark', from: 'left' }]);
});

it('has eight houses of different shapes', () => {
  expect(HOUSES.map((h) => [h.number, h.columns, h.rows])).toEqual([
    [1, 1, 3],
    [2, 2, 3],
    [4, 1, 4],
    [5, 2, 3],
    [7, 2, 4],
    [8, 1, 5],
    [10, 2, 4],
    [12, 2, 5],
  ]);
});

it('furnishes no room of the last three houses like another one', () => {
  const rooms = HOUSES.flatMap((h) => h.rooms);
  const first = rooms.indexOf(HOUSES[5]!.rooms[0]!);
  const content = ({ appliances, furniture }: RoomDef) => [...appliances, ...furniture].sort((a, b) => a.x - b.x).map((f) => f.kind);
  const isAlike = (a: RoomDef, b: RoomDef) => a !== b && a.lamps.length === b.lamps.length && content(a).join() === content(b).join();
  for (const room of rooms.slice(first)) expect(rooms.filter((other) => isAlike(room, other))).toEqual([]);
});

it('is finished in house 1 by a scripted player who takes no notice of its enemies', () => {
  const state = createHouse(HOUSES[0]!);
  const events = playHouse(state, 240);
  expect(state.status).toBe('complete');
  expect(events.filter((e) => e.type === 'died')).toEqual([]);
});

describe.each(HOUSES)('house $number', (house) => {
  const layout = buildHouse(house);

  it('defines every room, each with something to connect', () => {
    expect(house.rooms).toHaveLength(house.rows * house.columns);
    for (const { lamps, appliances } of house.rooms) {
      expect(lamps.length).toBeGreaterThan(0);
      expect(appliances.length).toBeGreaterThan(0);
    }
  });

  it('has exactly one TV and colours that differ from room to room', () => {
    expect(house.rooms.flatMap((r) => r.appliances).filter((a) => a.kind === 'tv')).toHaveLength(1);
    expect(new Set(house.rooms.map((r) => r.color)).size).toBe(house.rooms.length);
  });

  it('keeps everything inside its room and apart', () => {
    house.rooms.forEach(({ lamps, appliances, furniture }, i) => {
      const { x, w } = layout.rooms[i]!;
      const lampItems = lamps.map((at) => ({ x: at, w: LAMP_W }));
      const floorItems = [...appliances, ...furniture].map((f) => ({ x: f.x, w: FURNISHING_W[f.kind] }));
      for (const items of [lampItems, floorItems]) {
        items.sort((a, b) => a.x - b.x);
        items.forEach((item, n) => {
          expect(item.x - item.w / 2).toBeGreaterThanOrEqual(x + SLAB_H);
          expect(item.x + item.w / 2).toBeLessThanOrEqual(x + w - SLAB_H);
          const next = items[n + 1];
          if (next) expect(next.x - next.w / 2).toBeGreaterThan(item.x + item.w / 2);
        });
      }
    });
  });

  it('keeps the sockets of a corridor apart, each with a floor to stand on', () => {
    createHouse(house).corridors.forEach(({ sockets }, c) => {
      const xs = sockets.map((s) => s.x).sort((a, b) => a - b);
      xs.slice(1).forEach((x, i) => expect(x - xs[i]!).toBeGreaterThanOrEqual(SOCKET_SPACING));
      for (const x of xs) expect(floorsAt(layout.terrain, x)).toContain(corridorFloor(c));
    });
  });

  it('places vermin above the basement, on a floor, and well away from where the player comes in', () => {
    for (const { corridor, x } of placed(house)) {
      expect(corridor).toBeGreaterThanOrEqual(0);
      expect(corridor).toBeLessThan(house.rows);
      expect(floorsAt(layout.terrain, x)).toContain(corridorFloor(corridor));
      // He lands on the ledges outside the rooms.
      expect(x).toBeGreaterThanOrEqual(ROOMS_LEFT + 200);
      expect(x).toBeLessThanOrEqual(ROOMS_RIGHT - 200);
    }
  });

  it('leaves a player who stays where he comes in, or at the ladder, in peace', () => {
    for (const x of [120, 240]) {
      for (let seed = 1; seed <= 5; seed++) {
        const state = createHouse(house);
        state.player.x = x;
        expect(of('died', run(state, {}, 40, undefined, createRng(seed)))).toEqual([]);
        expect(state.player).toMatchObject({ x, mode: 'ground' });
      }
    }
  });

  it('can be finished by a scripted player, enemies aside', () => {
    const state = createHouse({ ...house, enemies: [] });
    const events = playHouse(state, 240);
    expect(state.status).toBe('complete');
    const count = (type: string) => events.filter((e) => e.type === type).length;
    expect(count('died')).toBe(0);
    expect(count('corridorLive')).toBe(house.rows + 1);
    expect(count('socketConnected')).toBe(state.corridors.flatMap((c) => c.sockets).length);
    expect(count('exitOpened')).toBe(1);
  });
});
