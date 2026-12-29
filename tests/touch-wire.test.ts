import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { createTouchWire } from '../src/input/touch-wire';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, createSewerAfter, type Stage } from '../src/sim/game';
import { corridorFloor } from '../src/sim/house/layout';
import { createHouse, stepHouse, type HouseEvent, type HouseState } from '../src/sim/house/step';
import { cellAt } from '../src/sim/house/wiring';
import { createRng } from '../src/sim/rng';
import { noInput, type Input } from '../src/sim/types';
import { botInput } from './bot';
import { complete, of, oneColumn, standAt } from './house';

/** Someone on a touch screen in a house, Cable on. The lamp is at 700, in corridor 1 the fridge at 1200. */
function thumbsAt(x: number, corridor = 1, isOn = true) {
  const state = standAt(oneColumn(), corridor, x);
  const wire = createTouchWire();
  if (isOn) wire.toggle(state);
  const hold = (keys: Partial<Input>, seconds = 1 / SIM_HZ, each = () => {}) => {
    const events: HouseEvent[] = [];
    for (let i = 0; i < Math.round(seconds * SIM_HZ); i++) {
      events.push(...stepHouse(state, wire.apply({ ...noInput, ...keys }, state), createRng(1)));
      each();
    }
    return events;
  };
  return { state, wire, hold };
}
const isConnected = (state: HouseState, x: number) => state.corridors[1]!.sockets.find((s) => s.x === x)!.connected;

describe('the switch for Cable', () => {
  it('lays cable while walking once it is on', () => {
    const { state, wire, hold } = thumbsAt(800, 1, false);
    expect(wire.isOn(state)).toBe(false);
    expect(of('cableLaid', hold({ right: true }, 0.3))).toEqual([]);
    wire.toggle(state);
    expect(wire.isOn(state)).toBe(true);
    expect(of('cableLaid', hold({ right: true }, 0.3))).not.toEqual([]);
    wire.toggle(state);
    expect(wire.isOn(state)).toBe(false);
  });

  it('stays on when he dies and returns', () => {
    const { state, wire, hold } = thumbsAt(800);
    Object.assign(state.player, { mode: 'dead', deathCause: 'spark' });
    state.respawnIn = 0.2;
    hold({}, 0.5);
    expect(state.player.mode).toBe('ground');
    expect(wire.isOn(state)).toBe(true);
  });

  it('is off in each new house, also in the same one played again', () => {
    const wire = createTouchWire();
    const [first, again] = [createHouse(oneColumn()), createHouse(oneColumn())];
    wire.toggle(first);
    expect(wire.isOn(again)).toBe(false);
    wire.toggle(again);
    expect(wire.isOn(again)).toBe(true);
  });

  it('does nothing in a sewer, nor where there is no game', () => {
    const wire = createTouchWire();
    const sewer: Stage = createSewerAfter(HOUSES, 0, createRng(1));
    wire.toggle(sewer);
    expect(wire.isOn(sewer)).toBe(false);
    expect(wire.apply({ ...noInput, down: true }, sewer)).toEqual({ ...noInput, down: true });
    expect(wire.apply({ ...noInput, jump: true }, undefined)).toEqual({ ...noInput, jump: true });
  });
});

describe('Down while Cable is on', () => {
  it('connects a socket in reach', () => {
    const { state, hold } = thumbsAt(700);
    hold({ down: true });
    expect(isConnected(state, 700)).toBe(true);
  });

  it('ducks only some time after that, so that a tap does not stop him', () => {
    const { state, hold } = thumbsAt(700);
    hold({ down: true }, 0.24);
    expect(state.player.ducking).toBe(false);
    hold({ down: true }, 0.05);
    expect(state.player.ducking).toBe(true);
  });

  it('ducks at once when it is let go of and pressed again', () => {
    const { state, hold } = thumbsAt(700);
    hold({ down: true });
    hold({});
    hold({ down: true });
    expect(state.player.ducking).toBe(true);
  });

  it('ducks where there is no socket, also below one for Up', () => {
    for (const x of [900, 1200]) {
      const { state, hold } = thumbsAt(x);
      hold({ down: true });
      expect(state.player.ducking).toBe(true);
      expect(isConnected(state, 1200)).toBe(false);
    }
  });

  it('lets him run on to a socket that is close ahead, and connects it', () => {
    const { state, hold } = thumbsAt(500);
    hold({ right: true }, 0.4);
    expect(state.player.x).toBeLessThan(674);
    expect(state.player.x).toBeGreaterThan(560);
    while (state.player.x < 625) hold({ right: true });
    const { x } = state.player;
    hold({ right: true, down: true }, 0.3);
    expect(isConnected(state, 700)).toBe(true);
    expect(state.player.x).toBeGreaterThan(x + 80);
  });

  it('ducks if the socket is too far ahead, or behind him, or if he does not run', () => {
    for (const [x, keys] of [[600, { right: true }], [740, { right: true }], [650, {}]] as const) {
      const { state, hold } = thumbsAt(x);
      hold({ ...keys, down: true });
      expect(state.player.ducking).toBe(true);
    }
  });

  it('leaves no gap in the cable', () => {
    const { state, hold } = thumbsAt(800);
    for (let i = 0; i < 8; i++) {
      hold({ right: true }, 0.11 + i * 0.013);
      hold({ right: true, down: true }, 0.2);
    }
    expect(state.corridors[1]!.laid.slice(cellAt(800), cellAt(state.player.x))).not.toContain(false);
  });

  it('goes on laying in the air', () => {
    const { state, hold } = thumbsAt(800);
    hold({ right: true }, 0.2);
    hold({ right: true, jump: true });
    hold({ right: true, jump: true, down: true }, 0.4, () => expect(state.player.mode === 'ground' || state.wiring).toBe(true));
    expect(state.corridors[1]!.laid.slice(cellAt(800), cellAt(state.player.x))).not.toContain(false);
  });

  it('ducks below a spark in a live corridor', () => {
    const { state, hold } = thumbsAt(900);
    state.corridors[1] = complete(state.corridors[1]!);
    hold({ down: true });
    expect(state.player.ducking).toBe(true);
  });
});

it('Up connects an appliance, and never ducks', () => {
  const { state, hold } = thumbsAt(1200);
  hold({ up: true }, 0.3);
  expect(isConnected(state, 1200)).toBe(true);
  expect(state.player.ducking).toBe(false);
});

it('while Cable is off, Down ducks and connects nothing', () => {
  const { state, hold } = thumbsAt(700, 1, false);
  hold({ down: true });
  expect(state.player.ducking).toBe(true);
  expect(isConnected(state, 700)).toBe(false);
});

it('Wire held on another device counts as well', () => {
  const wire = createTouchWire();
  expect(wire.apply({ ...noInput, wire: true }, createHouse(oneColumn())).wire).toBe(true);
});

it('a whole house can be wired with Cable on all the time', () => {
  const state = createGame(HOUSES, 1, 0).stage as HouseState;
  const wire = createTouchWire();
  wire.toggle(state);
  const rng = createRng(1);
  const ducks = new Set<number>();
  for (let i = 0; i < 200 * SIM_HZ && state.status === 'playing'; i++) {
    // The bot holds Wire where it has to. Here only the switch does. Now and then he ducks for half a second, as below a spark.
    const isDucking = i % (3 * SIM_HZ) < SIM_HZ / 2;
    const input = { ...botInput(state), wire: false, ...(isDucking && state.player.mode === 'ground' && { left: false, right: false, up: false, jump: false, down: true }) };
    stepHouse(state, wire.apply(input, state), rng);
    if (state.player.ducking) ducks.add(Math.floor(i / SIM_HZ));
  }
  expect(state.status).toBe('complete');
  expect(ducks.size).toBeGreaterThan(5);
  expect(corridorFloor(state.layout.rows)).toBe(state.player.y);
});
