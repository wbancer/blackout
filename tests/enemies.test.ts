import { describe, expect, it } from 'vitest';
import { killPlayer } from '../src/sim/house/death';
import type { HouseDef, VerminDef } from '../src/sim/house/def';
import { STUN_SECONDS } from '../src/sim/house/enemies/caterpillar';
import { KICK_SPEED } from '../src/sim/house/enemies/rat';
import { CHEW_SECONDS, IGNORE_SECONDS, VERMIN, type Vermin } from '../src/sim/house/enemies/vermin';
import { corridorFloor } from '../src/sim/house/layout';
import { createHouse, type HouseEvent, type HouseState } from '../src/sim/house/step';
import { connect } from '../src/sim/house/wiring';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer, PLAYER_HALF_W } from '../src/sim/player';
import type { Input } from '../src/sim/types';
import { complete, of, oneColumn, run, standAt, tap, twoColumns, types } from './house';

const LAMP = 700;
const caterpillar = (x: number, corridor = 1): VerminDef => ({ kind: 'caterpillar', corridor, x });
const rat = (x: number, corridor = 1): VerminDef => ({ kind: 'rat', corridor, x });
const NOWHERE = [2, 100] as const;
/** Distance at which a rat and the player touch. */
const REACH = VERMIN.rat.halfW + PLAYER_HALF_W;

const vermin = (state: HouseState) => state.enemies as Vermin[];

/** The player stands at `x` in corridor `c`; the first enemy starts at its x with the given facing. */
function scene(def: HouseDef, [c, x]: readonly [number, number], facing?: 1 | -1) {
  const state = standAt(def, c, x);
  const enemy = vermin(state)[0]!;
  enemy.x = (def.enemies[0] as VerminDef).x;
  if (facing) enemy.facing = facing;
  return { state, enemy };
}

const connectLamp = (state: HouseState, corridor = 1, x = LAMP) =>
  (state.corridors[corridor] = connect(state.corridors[corridor]!, x, 'down'));
const lamp = (state: HouseState, corridor = 1) => state.corridors[corridor]!.sockets.find((s) => s.side === 'down')!;

/** Drops the player onto `v` from just above its back. */
function dropOnto(state: HouseState, v: Vermin): HouseEvent[] {
  Object.assign(state.player, createPlayer(v.x, v.y - VERMIN[v.kind].h - 20));
  return run(state, {}, 1, () => state.player.vy < 0);
}

describe('vermin', () => {
  it.each([['caterpillar', 55], ['rat', 110]] as const)('a %s walks at %i', (kind, speed) => {
    const { state, enemy } = scene(oneColumn({ kind, corridor: 1, x: 900 }), NOWHERE, 1);
    run(state, {}, 1);
    expect(enemy.x - 900).toBeCloseTo(speed);
    expect(enemy.y).toBe(corridorFloor(1));
  });

  it('turns round before the mains', () => {
    const { state, enemy } = scene(oneColumn(rat(600)), NOWHERE, -1);
    const xs: number[] = [];
    run(state, {}, 25, () => (xs.push(enemy.x), false));
    expect(Math.min(...xs)).toBe(430);
    expect(Math.max(...xs)).toBe(1490);
    expect(state.enemies).toEqual([enemy]);
  });

  it.each([[800, 430, 892], [1200, 1028, 1490]])('from %i stays between the main and the gap', (x, min, max) => {
    const { state, enemy } = scene(twoColumns(rat(x)), NOWHERE);
    const xs: number[] = [];
    run(state, {}, 15, () => (xs.push(enemy.x), false));
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([min, max]);
  });

  it('goes on while the player is dead', () => {
    const { state, enemy } = scene(oneColumn(rat(900)), NOWHERE, 1);
    Object.assign(state.player, { mode: 'air', fallFrom: -5000 });
    expect(types(tap(state, {}))).toEqual(['died']);
    const { x } = enemy;
    run(state, {}, RESPAWN_SECONDS / 2);
    expect(state.player.mode).toBe('dead');
    expect(enemy.x - x).toBeCloseTo(110 * (RESPAWN_SECONDS / 2));
  });
});

describe('chewing', () => {
  /** A caterpillar that has just begun to chew the lamp branch of corridor 1. */
  function chewing(kind: 'caterpillar' | 'rat' = 'caterpillar') {
    const { state, enemy } = scene(oneColumn({ kind, corridor: 1, x: 800 }), NOWHERE, -1);
    connectLamp(state);
    run(state, {}, 5, () => enemy.mode === 'chewing');
    expect(enemy.mode).toBe('chewing');
    return { state, enemy };
  }

  it('takes 1.5 s, standing with the nose at the branch, and undoes the connection', () => {
    const { state, enemy } = chewing();
    expect(CHEW_SECONDS).toBe(1.5);
    expect(enemy.x + enemy.facing * VERMIN.caterpillar.halfW).toBe(LAMP);
    const { x } = enemy;
    expect(run(state, {}, CHEW_SECONDS - 0.05)).toEqual([]);
    expect(lamp(state).connected).toBe(true);
    expect(enemy.x).toBe(x);
    expect(run(state, {}, 0.1)).toEqual([{ type: 'socketLost', corridor: 1, x: LAMP, side: 'down' }]);
    expect(lamp(state)).toMatchObject({ connected: false, everConnected: true });
    expect(enemy.mode).toBe('walking');
  });

  it('passes by sockets that are not connected, and those in the ceiling', () => {
    const { state, enemy } = scene(oneColumn(rat(1300)), NOWHERE, -1);
    state.corridors[1] = connect(state.corridors[1]!, 1200, 'up');
    run(state, {}, 7);
    expect(enemy.x).toBeLessThan(LAMP - 40);
    expect(state.corridors[1].sockets.filter((s) => s.connected)).toHaveLength(1);
  });

  it('is followed by 3 s in which it ignores sockets', () => {
    expect(IGNORE_SECONDS).toBe(3);
    const { state, enemy } = chewing();
    run(state, {}, CHEW_SECONDS + 0.05);
    connectLamp(state);
    // Back to the branch at once, in vain; then once more after the 3 s.
    enemy.x = LAMP + VERMIN.caterpillar.halfW + 5;
    run(state, {}, IGNORE_SECONDS - 0.2);
    expect(enemy.mode).toBe('walking');
    enemy.x = LAMP + VERMIN.caterpillar.halfW + 15;
    run(state, {}, 1);
    expect(enemy.mode).toBe('chewing');
  });

  it('is given up after a stomp, and starts from the beginning the next time', () => {
    const { state, enemy } = chewing();
    run(state, {}, CHEW_SECONDS - 0.2);
    expect(types(dropOnto(state, enemy))).toEqual(['stomped']);
    Object.assign(state.player, createPlayer(100, corridorFloor(2)));
    // The caterpillar wakes up and leaves the branch alone.
    expect(run(state, {}, STUN_SECONDS + IGNORE_SECONDS)).toEqual([]);
    expect(enemy.x).toBeLessThan(LAMP - VERMIN.caterpillar.halfW);
    run(state, {}, 20, () => enemy.mode === 'chewing');
    expect(run(state, {}, CHEW_SECONDS - 0.05)).toEqual([]);
    expect(types(run(state, {}, 0.1))).toEqual(['socketLost']);
  });

  it('is given up by a rat that is landed on', () => {
    const { state, enemy } = chewing('rat');
    dropOnto(state, enemy);
    expect(enemy).toMatchObject({ mode: 'walking', socket: null });
    expect(of('socketLost', run(state, {}, 1))).toEqual([]);
    expect(lamp(state).connected).toBe(true);
  });

  it('is given up by a rat that is kicked', () => {
    const { state, enemy } = chewing('rat');
    Object.assign(state.player, createPlayer(enemy.x + REACH + 5, enemy.y));
    expect(types(run(state, { left: true }, 0.3))).toEqual(['kicked']);
    run(state, {}, 0.1);
    expect(enemy.mode).toBe('kicked');
    expect(lamp(state).connected).toBe(true);
  });

  it('by two at once costs the socket once', () => {
    const { state } = scene(oneColumn(caterpillar(800), caterpillar(805)), NOWHERE);
    vermin(state).forEach((e) => (e.facing = -1));
    connectLamp(state);
    expect(of('socketLost', run(state, {}, 6))).toHaveLength(1);
    expect(state.enemies.map((e) => e.mode)).toEqual(['walking', 'walking']);
  });

  it('ends in a zap when the corridor goes live', () => {
    const { state } = chewing();
    state.corridors[1] = complete(state.corridors[1]!);
    expect(types(run(state, {}, 2))).toEqual(['electrocuted']);
    expect(lamp(state).connected).toBe(true);
    expect(state.enemies).toEqual([]);
  });
});

describe('live wire', () => {
  it('kills on the first lamp branch', () => {
    const { state, enemy } = scene(oneColumn(caterpillar(1100)), NOWHERE, -1);
    state.corridors[1] = complete(state.corridors[1]!);
    const events = run(state, {}, 10);
    expect(events).toEqual([
      { type: 'electrocuted', kind: 'caterpillar', x: enemy.x, y: corridorFloor(1), facing: -1, kicked: false },
    ]);
    expect(enemy.x - LAMP).toBeCloseTo(VERMIN.caterpillar.halfW, 0);
    expect(run(state, {}, 30)).toEqual([]);
    expect(state.enemies).toEqual([]);
  });

  it('kills at a main, which it no longer avoids', () => {
    const { state, enemy } = scene(oneColumn(rat(1300)), NOWHERE, 1);
    state.corridors[1] = complete(state.corridors[1]!);
    expect(types(run(state, {}, 10))).toEqual(['electrocuted']);
    expect(enemy.x).toBeGreaterThan(1480);
  });

  it('kills all vermin on both sides of a gap, stunned ones included', () => {
    const { state } = scene(twoColumns(rat(500), rat(800), caterpillar(1100), caterpillar(1300)), NOWHERE);
    Object.assign(state.enemies[3]!, { mode: 'stunned', timer: 5 });
    state.corridors[1] = complete(state.corridors[1]!);
    expect(types(tap(state, {}))).toEqual(['electrocuted']);
    expect(types(run(state, {}, 15))).toEqual(['electrocuted', 'electrocuted', 'electrocuted']);
  });

  it('spares vermin in other corridors', () => {
    const { state } = scene(oneColumn(rat(900, 0)), NOWHERE);
    state.corridors[1] = complete(state.corridors[1]!);
    run(state, {}, 20);
    expect(state.enemies).toHaveLength(1);
  });
});

describe('caterpillar', () => {
  it('is harmless to touch and does not get in the way', () => {
    const { state } = scene(oneColumn(caterpillar(900)), [1, 850]);
    expect(run(state, { right: true }, 1)).toEqual([]);
    expect(state.player.x).toBeGreaterThan(1100);
  });

  it('is stunned for 5 s by a landing, with a small bounce, then goes on', () => {
    expect(STUN_SECONDS).toBe(5);
    const { state, enemy } = scene(oneColumn(caterpillar(1000)), NOWHERE);
    expect(dropOnto(state, enemy)).toEqual([{ type: 'stomped', kind: 'caterpillar', x: enemy.x, y: enemy.y }]);
    const { x } = enemy;
    let top = state.player.y;
    // The second landing, on the stunned one, does nothing.
    expect(run(state, {}, STUN_SECONDS - 0.05, () => ((top = Math.min(top, state.player.y)), false))).toEqual([]);
    expect(corridorFloor(1) - top).toBeGreaterThan(VERMIN.caterpillar.h + 5);
    expect(corridorFloor(1) - top).toBeLessThan(VERMIN.caterpillar.h + 30);
    expect(state.player.mode).toBe('ground');
    expect(enemy).toMatchObject({ mode: 'stunned', x });
    run(state, {}, 0.2);
    expect(enemy.mode).toBe('walking');
    expect(enemy.x).not.toBe(x);
  });

  it('is not stunned by someone who comes in from the side, low in the air', () => {
    const { state, enemy } = scene(oneColumn(caterpillar(1000)), NOWHERE);
    Object.assign(state.player, createPlayer(enemy.x, enemy.y - 12), { vy: 300 });
    expect(run(state, {}, 0.5)).toEqual([]);
  });

  it('is not stunned by a jump from beside it that has not come down yet', () => {
    const { state, enemy } = scene(oneColumn(caterpillar(1000)), [1, 1000]);
    run(state, { jump: true }, 0.2);
    expect(state.player.vy).toBeLessThan(0);
    expect(enemy.mode).toBe('walking');
  });
});

describe('the front of a rat', () => {
  it.each([1, -1] as const)('pushes a standing player along at its own speed, facing %i', (facing) => {
    const { state, enemy } = scene(oneColumn(rat(900)), [1, 900 + facing * 60], facing);
    run(state, {}, 1);
    const { x } = state.player;
    expect(run(state, {}, 1)).toEqual([]);
    expect((state.player.x - x) * facing).toBeCloseTo(110, 0);
    expect((state.player.x - enemy.x) * facing).toBeCloseTo(REACH, 0);
  });

  it('cannot be walked through, with Wire held or not', () => {
    for (const wire of [true, false]) {
      const { state, enemy } = scene(oneColumn(rat(900)), [1, 1000], 1);
      expect(of('kicked', run(state, { left: true, wire }, 2))).toEqual([]);
      expect(state.player.x).toBeGreaterThan(1050);
      expect(state.player.x - enemy.x).toBeGreaterThan(REACH - 5);
    }
  });

  it('can be run away from', () => {
    const { state, enemy } = scene(oneColumn(rat(700)), [1, 760], 1);
    run(state, {}, 0.5);
    expect(state.player.x - enemy.x).toBeLessThan(REACH + 1);
    expect(run(state, { right: true }, 1)).toEqual([]);
    expect(state.player.x - enemy.x).toBeGreaterThan(REACH + 50);
  });

  it('pushes over the edge of the gap', () => {
    const { state } = scene(twoColumns(rat(760)), [1, 850], 1);
    run(state, {}, 4);
    expect(state.player.y).toBe(corridorFloor(2));
  });

  it('pushes in small steps only, even out of a full overlap, and never into a wall', () => {
    const { state, enemy } = scene(oneColumn(rat(900)), [1, 700], 1);
    state.player.x = enemy.x + 5;
    let last = state.player.x;
    run(state, {}, 0.5, () => {
      expect(Math.abs(state.player.x - last)).toBeLessThanOrEqual(6);
      last = state.player.x;
      return false;
    });
    expect(last).toBeGreaterThan(900 + REACH);

    // No house has a wall in a corridor, so it takes one more.
    const blocked = scene(oneColumn(rat(900)), [1, 960], 1).state;
    blocked.layout.terrain.solids.push({ x: 1000, y: corridorFloor(1) - 100, w: 20, h: 100 });
    run(blocked, {}, 0.6);
    expect(blocked.player.x).toBe(1000 - PLAYER_HALF_W);
  });

  it('can be jumped over', () => {
    const { state, enemy } = scene(oneColumn(rat(1000)), [1, 780], -1);
    run(state, { right: true }, 1, () => enemy.x - state.player.x < 110);
    const events = run(state, { right: true, jump: true }, 0.65);
    expect(events).toEqual([]);
    expect(state.player.x - enemy.x).toBeGreaterThan(REACH);
  });

  it('only bounces a player who lands on it', () => {
    const { state, enemy } = scene(oneColumn(rat(1000)), NOWHERE);
    expect(dropOnto(state, enemy)).toEqual([{ type: 'stomped', kind: 'rat', x: enemy.x, y: enemy.y }]);
    expect(enemy.mode).toBe('walking');
    expect(state.player.mode).toBe('air');
  });

  it('leaves a protected player alone', () => {
    const { state } = scene(oneColumn(rat(900)), [1, 960], 1);
    state.protectedFor = PROTECTION_SECONDS;
    run(state, {}, 1.5);
    expect(state.player.x).toBe(960);
  });
});

describe('the rear of a rat', () => {
  const kick = (def: HouseDef, x: number, facing: 1 | -1) => {
    const { state, enemy } = scene(def, [1, x - facing * 80], facing);
    const keys: Partial<Input> = facing > 0 ? { right: true } : { left: true };
    const events = run(state, keys, 1, () => enemy.mode === 'kicked');
    expect(events).toEqual([{ type: 'kicked', x: enemy.x, y: enemy.y }]);
    return { state, enemy };
  };

  it.each([[1, 1520], [-1, 400]] as const)('kicked towards %i it slides into the main', (facing, main) => {
    // The main counts although the corridor is not live, and the branch on the way is ignored.
    const { state, enemy } = kick(oneColumn(rat(960)), 960, facing);
    connectLamp(state);
    const { x } = enemy;
    run(state, {}, 0.25);
    expect((enemy.x - x) * facing).toBeCloseTo(KICK_SPEED / 4);
    const events = run(state, {}, 1.5);
    expect(events).toEqual([{ type: 'electrocuted', kind: 'rat', x: enemy.x, y: corridorFloor(1), facing, kicked: true }]);
    expect(Math.abs(enemy.x - main)).toBeLessThanOrEqual(VERMIN.rat.halfW);
    expect(lamp(state).connected).toBe(true);
    expect(state.enemies).toEqual([]);
  });

  it('does not get past a main from any distance', () => {
    for (let x = 1400; x < 1410; x += 0.7) {
      const { state } = kick(oneColumn(rat(x)), x, 1);
      expect(types(run(state, {}, 1))).toEqual(['electrocuted']);
    }
  });

  it('kicked into the gap it falls out of play', () => {
    const { state } = kick(twoColumns(rat(700)), 700, 1);
    const events = run(state, {}, 3);
    expect(types(events)).toEqual(['ratFell']);
    expect(state.enemies).toEqual([]);
  });

  it('is not kicked by someone who merely stands there or walks away', () => {
    for (const keys of [{}, { left: true }]) {
      const { state, enemy } = scene(oneColumn(rat(900)), [1, 870], 1);
      expect(run(state, keys, 1)).toEqual([]);
      expect(enemy.mode).toBe('walking');
    }
  });

  it('is kicked with Wire held as well', () => {
    const { state } = scene(oneColumn(rat(900)), [1, 800], 1);
    expect(types(run(state, { right: true, wire: true }, 1))).toContain('kicked');
  });
});

describe('a rat turning round in front of the player', () => {
  /** Pushed against the left main until the rat turns. */
  function turning(keys: Partial<Input>) {
    const { state, enemy } = scene(oneColumn(rat(520)), [1, 460], -1);
    const xs: number[] = [];
    const events = run(state, keys, 2.5, () => (xs.push(state.player.x), false));
    return { state, enemy, events, xs };
  }

  it('lets go of a player who stands still', () => {
    const { state, enemy, events } = turning({});
    expect(events).toEqual([]);
    expect(enemy.facing).toBe(1);
    expect(state.player.x).toBeCloseTo(430 - REACH, 0);
  });

  it('is kicked once by a player who walks against it, and never pushes again', () => {
    const { events, xs } = turning({ right: true });
    expect(types(events)).toEqual(['kicked', 'electrocuted']);
    // First pushed left, then free to walk right: a single change of direction.
    const directions = xs.slice(2).map((x, i) => Math.sign(x - xs[i + 1]!)).filter((d) => d !== 0);
    expect(directions.filter((d, i) => i > 0 && d !== directions[i - 1]).length).toBeLessThanOrEqual(2);
  });
});

describe('two rats', () => {
  it('kill a player whom they squeeze from both sides', () => {
    const { state } = scene(oneColumn(rat(800), rat(1100)), [1, 950], 1);
    expect(vermin(state)[1]!.facing).toBe(-1);
    const events = run(state, {}, 3, () => state.player.mode === 'dead');
    expect(events).toEqual([{ type: 'died', cause: 'rats' }]);
    expect(state).toMatchObject({ respawnIn: RESPAWN_SECONDS, wiring: false });
  });

  it('do not kill from the same side, or back to back', () => {
    const same = scene(oneColumn(rat(800), rat(810)), [1, 860], 1).state;
    expect(run(same, {}, 3)).toEqual([]);
    const { state } = scene(oneColumn(rat(870), rat(1030)), [1, 950], -1);
    vermin(state)[1]!.facing = 1;
    expect(run(state, {}, 2)).toEqual([]);
    expect(state.player.x).toBe(950);
  });

  it('spare a protected player', () => {
    const { state } = scene(oneColumn(rat(850), rat(1050)), [1, 950], 1);
    state.protectedFor = PROTECTION_SECONDS;
    expect(run(state, {}, PROTECTION_SECONDS - 0.1)).toEqual([]);
  });

  it('and anything else that strikes again cost only one life', () => {
    const { state } = scene(oneColumn(rat(900)), NOWHERE);
    expect(types([...killPlayer(state, 'rats'), ...killPlayer(state, 'spark'), ...killPlayer(state, 'fall')])).toEqual(['died']);
  });

  it('in greater numbers cost only one life', () => {
    const { state } = scene(oneColumn(rat(850), rat(1050), rat(860), rat(1040)), [1, 950], 1);
    vermin(state)[2]!.facing = 1;
    expect(of('died', run(state, {}, RESPAWN_SECONDS))).toHaveLength(1);
  });
});

it('enemies are plain data', () => {
  const state = createHouse(twoColumns(rat(700), caterpillar(1200)));
  expect(JSON.parse(JSON.stringify(state))).toEqual(state);
});
