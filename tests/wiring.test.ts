import { describe, expect, it } from 'vitest';
import {
  cellAt,
  CELLS,
  connect,
  createCorridor,
  disconnect,
  lay,
  socketInReach,
  type Corridor,
} from '../src/sim/house/wiring';

const LAMP = { x: 700, side: 'down' } as const;
const TV = { x: 1200, side: 'up' } as const;
const bare = () => createCorridor([LAMP, TV]);
const laidCells = (c: Corridor) => c.laid.flatMap((laid, cell) => (laid ? [cell] : []));

describe('laying', () => {
  it('starts with 56 empty cells between the mains', () => {
    expect(bare().laid).toEqual(Array(56).fill(false));
    expect(CELLS).toBe(56);
    expect(bare().live).toBe(false);
  });

  it('covers every cell on the way, in both directions, starting anywhere', () => {
    expect(laidCells(lay(bare(), 905, 975))).toEqual([25, 26, 27, 28]);
    expect(laidCells(lay(bare(), 975, 905))).toEqual([25, 26, 27, 28]);
    expect(laidCells(lay(bare(), 950, 950))).toEqual([27]);
  });

  it('reaches the end cells at the mains and ignores the part outside', () => {
    expect(laidCells(lay(bare(), 390, 401))).toEqual([0]);
    expect(laidCells(lay(bare(), 1505, 1600))).toEqual([55]);
    expect(cellAt(1520)).toBe(55);
  });

  it('returns the same object when nothing changes', () => {
    const c = lay(bare(), 500, 600);
    expect(lay(c, 510, 590)).toBe(c);
    expect(lay(c, 300, 399)).toBe(c);
    expect(lay(c, 1521, 1600)).toBe(c);
  });

  it('does not modify its argument', () => {
    const c = bare();
    lay(c, 500, 600);
    connect(c, 700, 'down');
    expect(c).toEqual(bare());
  });
});

describe('connecting', () => {
  it('needs the right side and a socket within reach', () => {
    const c = bare();
    expect(connect(c, 700, 'up')).toBe(c);
    expect(connect(c, 730, 'down')).toBe(c);
    expect(connect(c, 720, 'down').sockets.map((s) => s.connected)).toEqual([true, false]);
    expect(connect(c, 1180, 'up').sockets.map((s) => s.connected)).toEqual([false, true]);
  });

  it('counts the cell of the socket as laid', () => {
    expect(laidCells(connect(bare(), 720, 'down'))).toEqual([cellAt(700)]);
  });

  it('picks the nearest unconnected socket', () => {
    const c = createCorridor([{ x: 700, side: 'down' }, { x: 730, side: 'down' }]);
    const once = connect(c, 718, 'down');
    expect(once.sockets.map((s) => s.connected)).toEqual([false, true]);
    expect(connect(once, 718, 'down').sockets.every((s) => s.connected)).toBe(true);
    expect(socketInReach(once, 740, 'down')).toBeUndefined();
  });
});

describe('going live', () => {
  const steps = {
    cable: (c: Corridor) => lay(c, 400, 1520),
    lamp: (c: Corridor) => connect(c, 700, 'down'),
    tv: (c: Corridor) => connect(c, 1200, 'up'),
  };

  it.each([
    ['cable', 'lamp', 'tv'],
    ['lamp', 'tv', 'cable'],
    ['tv', 'cable', 'lamp'],
  ] as const)('happens with the last piece only: %s, %s, %s', (...order) => {
    let c = bare();
    const live = order.map((step) => (c = steps[step](c)).live);
    expect(live).toEqual([false, false, true]);
  });

  it('fails with a single missing cell', () => {
    const c = steps.tv(steps.lamp(lay(lay(bare(), 400, 959), 981, 1520)));
    expect(c.laid.filter((l) => !l)).toHaveLength(1);
    expect(c.live).toBe(false);
    expect(lay(c, 970, 970).live).toBe(true);
  });

  it('needs only the cable in a corridor without sockets', () => {
    expect(lay(createCorridor([]), 400, 1520).live).toBe(true);
  });
});

describe('disconnecting', () => {
  it('undoes a connection but leaves the cable', () => {
    const c = connect(bare(), 700, 'down');
    const chewed = disconnect(c, 0);
    expect(chewed.sockets[0]!.connected).toBe(false);
    expect(chewed.laid).toEqual(c.laid);
    expect(connect(chewed, 700, 'down').sockets[0]!.connected).toBe(true);
    // Remembered, so that points are given only once.
    expect(chewed.sockets.map((s) => s.everConnected)).toEqual([true, false]);
  });

  it('does nothing to a live corridor or an unconnected socket', () => {
    const live = connect(connect(lay(bare(), 400, 1520), 700, 'down'), 1200, 'up');
    expect(disconnect(live, 0)).toBe(live);
    const c = bare();
    expect(disconnect(c, 0)).toBe(c);
  });
});

describe('snapping to the mains', () => {
  it('fills the last few cells when cable is laid close to a main', () => {
    const left = lay(createCorridor([]), 450, 500);
    expect(left.laid.slice(0, 6)).toEqual([true, true, true, true, true, true]);
    const right = lay(createCorridor([]), 1400, 1470);
    expect(right.laid.slice(-6)).toEqual([true, true, true, true, true, true]);
  });

  it('leaves the ends alone when cable starts further away', () => {
    expect(lay(createCorridor([]), 470, 500).laid[0]).toBe(false);
    expect(lay(createCorridor([]), 1420, 1450).laid.at(-1)).toBe(false);
  });
});
