import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { FURNISHING_W } from '../src/sim/house/def';
import { buildHouse, corridorFloor, SLAB_H } from '../src/sim/house/layout';
import { createHouse } from '../src/sim/house/step';
import { floorsAt } from '../src/sim/terrain';
import { playHouse } from './bot';

const LAMP_W = 60;
/** Far enough apart that a socket is never confused with its neighbour. */
const SOCKET_SPACING = 60;

it('house 1 has one column, three rows and a TV', () => {
  const house = HOUSES[0]!;
  expect(house).toMatchObject({ number: 1, rows: 3, columns: 1 });
  expect(house.rooms.flatMap((r) => r.appliances).filter((a) => a.kind === 'tv')).toHaveLength(1);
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

  it('can be finished by a scripted player', () => {
    const state = createHouse(house);
    const events = playHouse(state, 240);
    expect(state.status).toBe('complete');
    const count = (type: string) => events.filter((e) => e.type === type).length;
    expect(count('died')).toBe(0);
    expect(count('corridorLive')).toBe(house.rows + 1);
    expect(count('socketConnected')).toBe(state.corridors.flatMap((c) => c.sockets).length);
    expect(count('exitOpened')).toBe(1);
  });
});
