import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../src/sim/constants';
import { killPlayer } from '../src/sim/house/death';
import type { VerminDef } from '../src/sim/house/def';
import { spiderTop, WAIT_SECONDS, WARN_SECONDS } from '../src/sim/house/enemies/spider';
import { CHEW_SECONDS, IGNORE_SECONDS, VERMIN, type Vermin } from '../src/sim/house/enemies/vermin';
import { corridorFloor, GAP_LEFT, GAP_RIGHT, HOUSE_LEFT, HOUSE_RIGHT } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import { PULLS_TO_TEAR, spinWeb, webHolding, WEBS_PER_CORRIDOR } from '../src/sim/house/web';
import { connect } from '../src/sim/house/wiring';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer, PLAYER_HALF_W } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import type { Input } from '../src/sim/types';
import { complete, of, oneColumn, run, standAt, tap, twoColumns, types } from './house';

const spider = (x: number, corridor = 1): VerminDef => ({ kind: 'spider', corridor, x });
const rat = (x: number, corridor = 1): VerminDef => ({ kind: 'rat', corridor, x });
const FLOOR = corridorFloor(1);
const TOP = spiderTop(1);
const FRIDGE = 1200;

/** The player stands at x in corridor 1, or out of the way; the spider will not come down by itself. */
function scene(at: number, playerX?: number, def = oneColumn(spider(at))) {
  const state = playerX === undefined ? standAt(def, 2, 100) : standAt(def, 1, playerX);
  const enemy = state.enemies[0] as Vermin;
  Object.assign(enemy, { x: at, dropIn: 1e6 });
  return { state, enemy };
}

/** A spider that begins to tremble with the next step. */
function dropping(at = 900, playerX?: number, def = oneColumn(spider(at))) {
  const all = scene(at, playerX, def);
  all.enemy.dropIn = 0;
  return all;
}
const until = (state: HouseState, enemy: Vermin, mode: Vermin['mode']) => {
  const events = run(state, {}, 10, () => enemy.mode === mode);
  expect(enemy.mode).toBe(mode);
  return events;
};

describe('spider on the ceiling', () => {
  it('walks at 80, and turns before the ceiling ends', () => {
    const { state, enemy } = scene(900);
    enemy.facing = 1;
    run(state, {}, 1);
    expect(enemy.x - 900).toBeCloseTo(80);
    const xs: number[] = [];
    run(state, {}, 40, () => (xs.push(enemy.x), false));
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([470, 1450]);
    expect(enemy.y).toBe(TOP);
  });

  it('chews appliance sockets, by the same rules as other vermin, but not those of lamps', () => {
    const { state, enemy } = scene(1300);
    state.corridors[1] = connect(connect(state.corridors[1]!, FRIDGE, 'up'), 700, 'down');
    enemy.facing = -1;
    until(state, enemy, 'chewing');
    expect(enemy.x).toBe(FRIDGE + VERMIN.spider.halfW);
    expect(run(state, {}, CHEW_SECONDS - 0.05)).toEqual([]);
    expect(run(state, {}, 0.1)).toEqual([{ type: 'socketLost', corridor: 1, x: FRIDGE, side: 'up' }]);
    state.corridors[1] = connect(state.corridors[1]!, FRIDGE, 'up');
    enemy.x = FRIDGE + VERMIN.spider.halfW + 5;
    run(state, {}, IGNORE_SECONDS - 0.2);
    expect(enemy.mode).toBe('walking');
    expect(run(state, {}, 10)).toEqual([]);
    expect(state.corridors[1].sockets.every((s) => s.connected)).toBe(true);
  });

  it('is no danger to someone who stands or walks below, but to someone who jumps', () => {
    const { state, enemy } = scene(900, 880);
    enemy.facing = 1;
    run(state, {}, 0.5);
    expect(run(state, { right: true }, 0.5)).toEqual([]);
    const jumper = scene(900, 900).state;
    expect(run(jumper, { jump: true }, 0.4)).toEqual([{ type: 'died', cause: 'spider' }]);
  });
});

it('a player whom it kills in mid-air falls to the floor before he returns', () => {
  const { state } = scene(900, 900);
  expect(types(run(state, { jump: true }, 2, () => state.player.mode === 'dead'))).toEqual(['died']);
  expect(state.player.y).toBeLessThan(FLOOR - 40);
  expect(run(state, { jump: true, right: true }, RESPAWN_SECONDS - 0.1)).toEqual([]);
  expect(state.player).toMatchObject({ mode: 'dead', deathCause: 'spider', x: 900, y: FLOOR });
  expect(types(run(state, {}, 0.2))).toEqual(['respawned']);
});

describe('spider on its thread', () => {
  it('trembles for 0.6 s, comes down, waits, leaves a web and climbs back', () => {
    expect(WARN_SECONDS).toBe(0.6);
    const { state, enemy } = dropping();
    tap(state, {});
    expect(enemy.mode).toBe('trembling');
    const { x } = enemy;
    run(state, {}, WARN_SECONDS - 0.05);
    expect(enemy).toMatchObject({ mode: 'trembling', x, y: TOP });
    until(state, enemy, 'lowering');
    expect(state.webs).toEqual([]);
    until(state, enemy, 'waiting');
    expect(enemy).toMatchObject({ x, y: FLOOR });
    expect(state.webs).toEqual([{ corridor: 1, x, pulls: 0, lastPull: null }]);
    run(state, {}, WAIT_SECONDS - 0.05);
    expect(enemy.y).toBe(FLOOR);
    until(state, enemy, 'climbing');
    until(state, enemy, 'walking');
    expect(enemy).toMatchObject({ x, y: TOP });
  });

  it('comes down again after 4 to 7 s, the first time after 7 s', () => {
    const { state, enemy } = scene(800);
    enemy.dropIn = 7;
    const rng = createRng(3);
    const starts: number[] = [];
    let was: Vermin['mode'] = 'walking';
    let walked = 0;
    run(state, {}, 200, () => {
      if (enemy.mode === 'walking') walked++;
      if (enemy.mode === 'trembling' && was !== 'trembling') {
        starts.push(walked / SIM_HZ);
        walked = 0;
      }
      was = enemy.mode;
      return false;
    }, rng);
    expect(starts[0]).toBeCloseTo(7, 1);
    expect(starts.length).toBeGreaterThan(10);
    // Later than that only if there is a gap or a main below.
    const later = starts.slice(1);
    expect(Math.min(...later)).toBeGreaterThanOrEqual(3.9);
    expect(later.filter((s) => s <= 7.1).length).toBeGreaterThan(later.length / 2);
    expect(new Set(later).size).toBeGreaterThan(5);
  });

  it.each(['trembling', 'lowering', 'waiting', 'climbing'] as const)('kills whoever touches it while %s', (mode) => {
    const { state, enemy } = dropping();
    until(state, enemy, mode);
    if (mode === 'lowering' || mode === 'climbing') run(state, {}, 0.4);
    expect(enemy.mode).toBe(mode);
    Object.assign(state.player, createPlayer(enemy.x + 30, Math.min(enemy.y + 20, FLOOR)));
    expect(tap(state, {})).toEqual([{ type: 'died', cause: 'spider' }]);
  });

  it('has a harmless thread', () => {
    const { state, enemy } = dropping();
    until(state, enemy, 'waiting');
    // In the air above it, where the thread is.
    Object.assign(state.player, createPlayer(enemy.x, FLOOR - VERMIN.spider.h - 10));
    expect(tap(state, {})).toEqual([]);
  });

  it('spares a protected player', () => {
    const { state, enemy } = dropping(900, 880);
    state.protectedFor = PROTECTION_SECONDS;
    run(state, {}, PROTECTION_SECONDS - 0.1);
    expect(enemy.mode).toBe('waiting');
    expect(state.player.mode).toBe('ground');
    expect(types(run(state, {}, 0.2))).toEqual(['died']);
  });

  it('never comes down into the gap or onto its edge, nor by the mains', () => {
    for (const x of [500, 800, 1100, 1400]) {
      const { state, enemy } = dropping(x, undefined, twoColumns(spider(x)));
      const rng = createRng(x);
      const spots = new Set<number>();
      run(state, {}, 120, () => {
        if (enemy.mode === 'walking') enemy.dropIn = Math.min(enemy.dropIn, 0.5);
        if (enemy.mode === 'waiting') spots.add(enemy.x);
        return false;
      }, rng);
      expect(spots.size).toBeGreaterThan(5);
      const [left, right] = x < 960 ? [HOUSE_LEFT, GAP_LEFT] : [GAP_RIGHT, HOUSE_RIGHT];
      for (const spot of spots) {
        expect(spot).toBeGreaterThanOrEqual(left + 145);
        expect(spot).toBeLessThanOrEqual(right - 145);
      }
    }
  });
});

it.each([[240, 'right'], [1680, 'left']] as const)('never hangs where a jump from the ladder at %i lands', (ladder, inward) => {
  const landings = Array.from({ length: 37 }, (_, i) => {
    const state = standAt(oneColumn(), 2, 100);
    Object.assign(state.player, { x: ladder, y: FLOOR + 80 - 5 * i, mode: 'ladder' });
    run(state, { jump: true, [inward]: true }, 2, () => state.player.mode === 'ground');
    expect(state.player.y).toBe(FLOOR);
    return state.player.x;
  });
  for (let x = VERMIN.spider.mainMargin + 400; x <= 1520 - VERMIN.spider.mainMargin; x += 5) {
    const { state, enemy } = dropping(x);
    tap(state, {});
    if (enemy.mode !== 'trembling') continue;
    for (const landing of landings) expect(Math.abs(landing - enemy.x), `${x}`).toBeGreaterThanOrEqual(VERMIN.spider.halfW + PLAYER_HALF_W);
  }
});

describe('spider in a live corridor', () => {
  it.each([[1300, -1, FRIDGE], [1300, 1, 1520], [900, 1, FRIDGE], [900, -1, 400]] as const)(
    'from %i towards %i dies at the first wire, %i',
    (x, facing, wire) => {
      const { state, enemy } = scene(x);
      enemy.facing = facing;
      state.corridors[1] = complete(state.corridors[1]!);
      const events = run(state, {}, 15);
      expect(events).toEqual([{ type: 'electrocuted', kind: 'spider', x: enemy.x, y: TOP, facing, kicked: false }]);
      expect(Math.abs(enemy.x - wire)).toBeGreaterThan(VERMIN.spider.halfW - 1);
      expect(Math.abs(enemy.x - wire)).toBeLessThanOrEqual(VERMIN.spider.halfW);
      expect(state.enemies).toEqual([]);
    },
  );

  it.each(['trembling', 'lowering', 'waiting', 'climbing'] as const)('climbs back first when %s', (mode) => {
    const { state, enemy } = dropping(FRIDGE);
    until(state, enemy, mode);
    run(state, {}, 0.2);
    const webs = state.webs.length;
    state.corridors[1] = complete(state.corridors[1]!);
    expect(types(until(state, enemy, 'gone'))).toEqual(['electrocuted']);
    expect(enemy.y).toBe(TOP);
    expect(state.webs).toHaveLength(webs);
  });
});

describe('web', () => {
  /** The player walks to the right into a web at 900. */
  function caught() {
    const state = standAt(oneColumn(), 1, 800);
    spinWeb(state, 1, 900);
    run(state, { right: true }, 1);
    expect(webHolding(state)).toBe(state.webs[0]);
    return state;
  }
  const pull = (state: HouseState, keys: ('left' | 'right')[], jump = false) =>
    keys.flatMap((key) => run(state, { [key]: true, jump }, 0.05));

  it('is limited to 3 per corridor, the oldest going first, and one per spot', () => {
    expect(WEBS_PER_CORRIDOR).toBe(3);
    const state = standAt(oneColumn(), 2, 100);
    for (const x of [500, 600, 700, 710, 800]) spinWeb(state, 0, x);
    spinWeb(state, 1, 900);
    expect(state.webs.map((w) => [w.corridor, w.x])).toEqual([[0, 600], [0, 710], [0, 800], [1, 900]]);
  });

  it('stops whoever walks into it, and lets him neither walk nor jump', () => {
    const state = caught();
    const { x } = state.player;
    expect(x).toBeGreaterThanOrEqual(870);
    expect(x).toBeLessThan(880);
    for (const keys of [{ right: true }, { jump: true }, { right: true, jump: true }, {}, { jump: true, up: true }] satisfies Partial<Input>[]) {
      expect(run(state, keys, 1)).toEqual([]);
      expect(state.player).toMatchObject({ x, y: FLOOR, mode: 'ground' });
    }
  });

  it('is jumped over, and catches whoever lands on it even with Space just pressed', () => {
    const over = standAt(oneColumn(), 1, 780);
    spinWeb(over, 1, 900);
    run(over, { right: true }, 1, () => over.player.x > 820);
    run(over, { right: true, jump: true }, 0.8);
    expect(over.player.x).toBeGreaterThan(930);

    const onto = standAt(oneColumn(), 1, 900);
    Object.assign(onto.player, createPlayer(900, FLOOR - 60));
    spinWeb(onto, 1, 900);
    run(onto, {}, 1, () => onto.player.y > FLOOR - 10);
    run(onto, { jump: true }, 0.5, () => onto.player.mode === 'ground' && onto.player.vy < 0);
    expect(onto.player).toMatchObject({ y: FLOOR, mode: 'ground' });
    // Nor does Space, still held, count as pressed once he is free.
    pull(onto, ['left', 'right', 'left'], true);
    run(onto, { right: true, jump: true }, 0.1);
    expect(onto.webs).toEqual([]);
    expect(onto.player.mode).toBe('ground');
  });

  it('tears at the fourth pull in turn, and the key held on the way in is none', () => {
    expect(PULLS_TO_TEAR).toBe(4);
    const state = caught();
    expect(pull(state, ['right', 'right'])).toEqual([]);
    expect(pull(state, ['left', 'left', 'right', 'left'])).toEqual([]);
    expect(state.webs[0]!.pulls).toBe(3);
    expect(pull(state, ['right'])).toEqual([{ type: 'webTorn', x: 900, y: FLOOR }]);
    expect(state.webs).toEqual([]);
    run(state, { right: true }, 0.5);
    expect(state.player.x).toBeGreaterThan(950);
  });

  it('counts nothing while both or neither are held', () => {
    const state = caught();
    for (let i = 0; i < 10; i++) run(state, i % 2 ? {} : { left: true, right: true }, 0.05);
    expect(state.webs[0]!.pulls).toBe(0);
  });

  it('leaves sockets within reach, and ducking', () => {
    const state = standAt(oneColumn(), 1, 700);
    spinWeb(state, 1, 710);
    expect(types(run(state, { wire: true, down: true }, 0.05))).toContain('socketConnected');
    run(state, { down: true }, 0.1);
    expect(state.player.ducking).toBe(true);
    expect(webHolding(state)).toBeDefined();
  });

  it('does not keep a rat from pushing the player out', () => {
    const state = standAt(oneColumn(rat(830)), 1, 905);
    spinWeb(state, 1, 900);
    Object.assign(state.enemies[0]!, { x: 840, facing: 1 });
    run(state, {}, 1);
    expect(state.player.x).toBeGreaterThan(930);
    expect(webHolding(state)).toBeUndefined();
  });

  it('neither holds a dead player nor one who has returned to it', () => {
    const state = caught();
    expect(state.safe.x).toBe(state.player.x);
    killPlayer(state, 'spark');
    expect(webHolding(state)).toBeUndefined();
    run(state, {}, RESPAWN_SECONDS + 0.2);
    expect(state.player.mode).toBe('ground');
    expect(state.webs).toEqual([]);
    const { x } = state.player;
    run(state, { left: true }, 0.5);
    expect(state.player.x).toBeLessThan(x - 50);
  });

  it('holds nobody in another corridor or in the air', () => {
    const state = standAt(oneColumn(), 0, 900);
    spinWeb(state, 1, 900);
    run(state, { right: true }, 0.5);
    expect(state.player.x).toBeGreaterThan(1000);
  });
});

it('two rats kill a player in a web', () => {
  const state = standAt(oneColumn(rat(700), rat(1200)), 1, 900);
  spinWeb(state, 1, 900);
  Object.assign(state.enemies[0]!, { x: 830, facing: 1 });
  Object.assign(state.enemies[1]!, { x: 970, facing: -1 });
  expect(of('died', run(state, {}, 1))).toEqual([{ type: 'died', cause: 'rats' }]);
});
