import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { FULL_CHARGE } from '../src/sim/battery';
import { SIM_HZ, WORLD_W } from '../src/sim/constants';
import { createGame, createSewerAfter, stepGame, type GameEvent } from '../src/sim/game';
import type { EnemyKind } from '../src/sim/house/def';
import type { Enemy } from '../src/sim/house/enemies/step';
import { spiderTop } from '../src/sim/house/enemies/spider';
import type { Vermin } from '../src/sim/house/enemies/vermin';
import { CABLE_H, corridorFloor, floorSpan, HOUSE_LEFT, HOUSE_RIGHT, MAINS_X } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import { webHolding, WEBS_PER_CORRIDOR } from '../src/sim/house/web';
import { createPlayer, playerBody } from '../src/sim/player';
import { chance, createRng, int, range, type Rng } from '../src/sim/rng';
import { CROC_LENGTH, JAWS_W } from '../src/sim/sewer/crocodile';
import { creatureBody } from '../src/sim/sewer/creature';
import { EGGS_AT_ONCE } from '../src/sim/sewer/egg';
import { COLUMN_W, HATCH_Y, tierFloor, WATER_Y } from '../src/sim/sewer/layout';
import { DECK_Y, RAFT_W } from '../src/sim/sewer/raft';
import { stepSewer, type SewerEvent, type SewerState } from '../src/sim/sewer/step';
import { isBlocked } from '../src/sim/terrain';
import { noInput, type Input } from '../src/sim/types';
import { botInput, struggling } from './bot';
import { houseOf } from './house';
import { sewerBotInput, stepsLeft } from './sewer-bot';

const MINUTES = 3;
const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Longest time in the claws of the bat, and in a web for one who tries to get out and for one who presses anything. */
const MAX_CARRIED = 3 * SIM_HZ;
const MAX_HELD = { bot: 1 * SIM_HZ, monkey: 30 * SIM_HZ };

/** Soon empty, and then full: with that he sees both within the time. */
const lowCharge = (rng: Rng) => range(rng, 0, FULL_CHARGE / 3);

const isBetween = (x: number, min: number, max: number) => x >= min && x <= max;

const isFinite = (value: unknown): boolean =>
  typeof value === 'number' ? Number.isFinite(value) : typeof value !== 'object' || value === null || Object.values(value).every(isFinite);

function verminProblem(v: Vermin, { corridors, layout }: HouseState): string | null {
  const floor = corridorFloor(v.corridor);
  const [left, right] = floorSpan(layout, v.corridor, v.x);
  if (v.mode === 'kicked') {
    return isBetween(v.x, HOUSE_LEFT, HOUSE_RIGHT) && isBetween(v.y, floor, layout.height) ? null : 'kicked out of bounds';
  }
  if (v.mode === 'gone' || !isBetween(v.x, left, right)) return 'not in its corridor';
  if (!corridors[v.corridor]!.live && !isBetween(v.x, 430, 1490)) return 'too close to a main';
  if ((v.mode === 'chewing') !== (v.socket !== null)) return 'chewing nothing';
  if (v.kind !== 'spider') return v.y === floor ? null : 'not on its floor';
  const top = spiderTop(v.corridor);
  if (!isBetween(v.y, top, floor)) return 'not on its thread';
  return ['walking', 'chewing', 'trembling'].includes(v.mode) && v.y !== top ? 'not on the ceiling' : null;
}

function enemyProblem(e: Enemy, state: HouseState): string | null {
  const { corridors, layout } = state;
  switch (e.kind) {
    case 'bat': {
      const isThere = isBetween(e.x, -70, WORLD_W + 70) && isBetween(e.y, 0, corridorFloor(layout.rows - 1));
      const isInLive = e.mode !== 'away' && isBetween(e.x, ...MAINS_X) && corridors[e.goal]!.live;
      return e.mode !== 'away' && !isThere ? 'out of bounds' : isInLive ? 'in a live corridor' : null;
    }
    case 'spark': {
      const onMain = MAINS_X.some((x) => x === e.x) && isBetween(e.y, corridorFloor(0) - CABLE_H, corridorFloor(layout.rows) - CABLE_H);
      const onCable = isBetween(e.x, ...MAINS_X) && corridors.some((c, i) => c.live && e.y === corridorFloor(i) - CABLE_H);
      return onMain || onCable ? null : 'off the wires';
    }
    default:
      return verminProblem(e, state);
  }
}

/** What is wrong with the house, if anything. */
function problems(state: HouseState): string[] {
  const { player, enemies, webs, tvs, layout, safe, respawnIn, protectedFor, charge } = state;
  const { height, terrain } = layout;
  const found: string[] = [];
  const check = (ok: boolean, what: string, thing: object) => ok || found.push(`${what}: ${JSON.stringify(thing)}`);

  for (const thing of [player, ...enemies, ...webs, ...tvs, safe, { respawnIn, protectedFor, charge }]) check(isFinite(thing), 'not a number', thing);
  check(isBetween(player.x, 40, WORLD_W - 40) && isBetween(player.y, 0, height), 'player out of bounds', player);
  check(!isBlocked(terrain, playerBody(player)), 'player in a solid', player);
  check(isBetween(charge, 0, FULL_CHARGE) && (charge > 0 || !['ground', 'ladder'].includes(player.mode)), 'going on without a battery', { charge, player });
  check((player.mode === 'carried') === enemies.some((e) => e.mode === 'carrying'), 'carried by nobody', player);
  for (const e of enemies) {
    const problem = enemyProblem(e, state);
    check(problem === null, problem!, e);
  }
  for (const { corridor } of webs) check(webs.filter((w) => w.corridor === corridor).length <= WEBS_PER_CORRIDOR, 'too many webs', webs);
  for (const tv of tvs) check(isBetween(tv.x, -50, WORLD_W) && isBetween(tv.y, 0, height), 'TV out of bounds', tv);
  return found;
}

/** Keys pressed at random, each combination for a while. */
function createMonkey(rng: Rng): () => Input {
  let input: Input = noInput;
  let left = 0;
  return () => {
    if (left-- <= 0) {
      left = int(rng, 1, 0.8 * SIM_HZ);
      const right = chance(rng, 0.5);
      input = { left: !right, right, up: chance(rng, 0.3), down: chance(rng, 0.3), jump: chance(rng, 0.4), wire: chance(rng, 0.6) };
    }
    return input;
  };
}

describe.each(HOUSES)('house $number with its enemies', { timeout: 60_000 }, (house) => {
  /** A player who never runs out of lives. */
  function play(seed: number, who: 'bot' | 'monkey') {
    const state = createGame([house], seed);
    const rng = createRng(seed);
    const monkey = createMonkey(rng);
    /** Any one, but every other time that of the bat, which would not find him often in a high house. */
    const corridorFor = ({ enemies }: HouseState, step: number) => {
      const bat = enemies.find((e) => e.kind === 'bat');
      return bat && step % (20 * SIM_HZ) === 0 ? bat.goal : int(rng, 0, house.rows);
    };
    // The bot itself leaves nothing to chance.
    for (const enemy of houseOf(state).enemies) {
      if (!('corridor' in enemy)) continue;
      enemy.x += range(rng, -50, 50);
      enemy.facing = chance(rng, 0.5) ? 1 : -1;
    }
    if (who === 'monkey') houseOf(state).charge = lowCharge(rng);
    const begin = structuredClone(state);
    const events: GameEvent[] = [];
    const inputs: Input[] = [];
    let carried = 0;
    let held = 0;
    for (let i = 0; i < MINUTES * 60 * SIM_HZ; i++) {
      state.lives = 6;
      // At random he would hardly ever leave the ground.
      if (who === 'monkey' && i % (10 * SIM_HZ) === 0 && !['dead', 'carried'].includes(houseOf(state).player.mode)) {
        Object.assign(houseOf(state).player, createPlayer(range(rng, 460, 860), corridorFloor(corridorFor(houseOf(state), i))));
      }
      const input = state.status !== 'playing' ? { ...noInput, jump: i % 2 === 0 } : who === 'bot' ? struggling(houseOf(state), botInput(houseOf(state)), i) : monkey();
      inputs.push(input);
      events.push(...stepGame(state, input));
      carried = houseOf(state).player.mode === 'carried' ? carried + 1 : 0;
      held = webHolding(houseOf(state)) ? held + 1 : 0;
      const wrong = problems(houseOf(state));
      if (carried > MAX_CARRIED || held > MAX_HELD[who]) wrong.push('stuck');
      if (wrong.length > 0) throw new Error(`step ${i}: ${wrong.join('; ')}`);
    }
    return { begin, state, events, inputs };
  }
  const count = (runs: { events: GameEvent[] }[], type: GameEvent['type']) =>
    runs.flatMap((r) => r.events).filter((e) => e.type === type).length;

  it('stays in order with a bot', () => {
    const runs = SEEDS.map((seed) => play(seed, 'bot'));
    expect(count(runs, 'socketConnected')).toBeGreaterThan(0);
    expect(count(runs, 'electrocuted')).toBeGreaterThan(0);
  });

  it('stays in order with random keys', () => {
    const runs = SEEDS.map((seed) => play(seed, 'monkey'));
    for (const type of ['stomped', 'socketLost'] as const) expect(count(runs, type), type).toBeGreaterThan(0);
    const has = (kind: EnemyKind) => house.enemies.some((e) => e.kind === kind);
    const causes = runs.flatMap((r) => r.events).flatMap((e) => (e.type === 'died' ? [e.cause] : []));
    if (has('rat')) expect(count(runs, 'kicked')).toBeGreaterThan(0);
    if (has('bat')) expect(count(runs, 'dropped')).toBeGreaterThan(20);
    if (has('spider')) expect(count(runs, 'webTorn')).toBeGreaterThan(5);
    expect(causes).toContain('battery');
    for (const kind of ['spider', 'spark'] as const) expect(causes.includes(kind), kind).toBe(has(kind));
  });

  it('replays to the same state', () => {
    const { begin: replayed, state, events, inputs } = play(5, 'bot');
    const again = inputs.flatMap((input) => {
      replayed.lives = 6;
      return stepGame(replayed, input);
    });
    expect(again).toEqual(events);
    expect(replayed).toEqual(state);
  });
});

/** What is wrong with the sewer, if anything. */
function sewerProblems(state: SewerState): string[] {
  const { player, crocodiles, eggs, bulbs, creatures, raft, layout, safe, respawnIn, protectedFor, charge } = state;
  const { terrain, width, crossing } = layout;
  const found: string[] = [];
  const check = (ok: boolean, what: string, thing: object) => ok || found.push(`${what}: ${JSON.stringify(thing)}`);
  const isFloor = (y: number) => [0, 1, 2, 3].some((tier) => tierFloor(tier) === y);

  for (const thing of [player, ...crocodiles, ...eggs, ...bulbs, ...creatures, raft ?? {}, safe, { respawnIn, protectedFor, charge }]) check(isFinite(thing), 'not a number', thing);
  check(isBetween(player.x, 20, width - 20) && isBetween(player.y, HATCH_Y, raft ? WATER_Y + 250 : tierFloor(3)), 'player out of bounds', player);
  check(isBetween(charge, 0, FULL_CHARGE) && (charge > 0 || !['ground', 'ladder'].includes(player.mode)), 'going on without a battery', { charge, player });
  check(isFloor(safe.y), 'safe where he cannot be', safe);
  if (raft && player.y > tierFloor(3)) {
    check(isBetween(player.x, crossing![0] - 400, crossing![1] + 400), 'under the floor', player);
    if (player.mode === 'ground') check(player.y === DECK_Y && Math.abs(player.x - raft.x) < RAFT_W / 2 + 20, 'standing on nothing', player);
    else check(player.mode === 'dead' || player.y <= WATER_Y, 'alive in the water', player);
  }
  if (raft) check(isBetween(raft.x, ...crossing!), 'raft out of bounds', raft);
  check(player.mode === 'ladder' || !isBlocked(terrain, playerBody(player)), 'player in a solid', player);
  for (const croc of crocodiles) {
    const nose = croc.x + (croc.facing * JAWS_W) / 2;
    check([nose, nose - croc.facing * CROC_LENGTH].every((x) => isBetween(x, 0, width)) && isFloor(croc.y), 'crocodile out of bounds', croc);
    check(crocodiles.every((c) => c === croc || c.y !== croc.y || Math.abs(c.x - croc.x) > 700), 'crocodiles too close', croc);
  }
  check(eggs.length <= EGGS_AT_ONCE, 'too many eggs', eggs);
  for (const egg of eggs) {
    check(isFloor(egg.y) && !isBlocked(terrain, { ...egg, halfW: 15, h: 30 }), 'egg in a wall', egg);
    check(terrain.ladders.every((l) => Math.abs(l.x - egg.x) > 40), 'egg on a ladder', egg);
  }
  for (const thing of [...bulbs, ...creatures]) check(isBetween(thing.x, 0, width) && isBetween(thing.y, tierFloor(0) - 170, tierFloor(3)), 'out of bounds', thing);
  for (const creature of creatures) check(!isBlocked(terrain, creatureBody(creature)), 'creature in a wall', creature);
  return found;
}

describe.each(HOUSES.slice(1).map((next, i) => [HOUSES[i]!.number, next.number, i] as const))('the sewer from house %i to house %i', { timeout: 60_000 }, (from, _, index) => {
  /** Deaths in a row without getting any nearer to the goal. */
  const MAX_DEATHS_IN_PLACE = 3;
  type Event = SewerEvent & { into?: string; cause?: string };

  function play(seed: number, who: 'bot' | 'monkey') {
    const rng = createRng(seed);
    const monkey = createMonkey(createRng(seed));
    const events: Event[] = [];
    const inputs: Input[] = [];
    let state = createSewerAfter(HOUSES, index, rng);
    if (who === 'monkey') state.charge = lowCharge(rng);
    let nearest = Infinity;
    let inPlace = 0;
    for (let i = 0; i < MINUTES * 60 * SIM_HZ; i++) {
      if (state.status === 'complete') {
        state = createSewerAfter(HOUSES, index, rng);
        nearest = Infinity;
      }
      const { player, layout } = state;
      if (who === 'monkey' && i % (10 * SIM_HZ) === 0 && player.mode !== 'dead') {
        Object.assign(player, createPlayer((int(rng, 3, layout.width / COLUMN_W - 3) + 0.5) * COLUMN_W, tierFloor(int(rng, 0, 3))));
        // Every other time to an egg, or he would hardly ever catch what comes out of one.
        const egg = state.eggs[0];
        if (egg && i % (20 * SIM_HZ) !== 0) Object.assign(player, { x: (Math.floor(egg.x / COLUMN_W) + 0.5) * COLUMN_W, y: egg.y });
        // The other times onto the raft, which he would hardly ever find.
        if (state.raft && i % (20 * SIM_HZ) === 0) Object.assign(player, { x: state.raft.x, y: DECK_Y });
      }
      const input = who === 'bot' ? sewerBotInput(state) : monkey();
      inputs.push(input);
      const wrong: string[] = [];
      for (const event of stepSewer(state, input, rng)) {
        events.push(event);
        if (event.type !== 'died' || who === 'monkey') continue;
        const left = stepsLeft(state);
        inPlace = left < nearest ? 1 : inPlace + 1;
        nearest = Math.min(nearest, left);
        if (inPlace > MAX_DEATHS_IN_PLACE) wrong.push('dies again and again');
      }
      wrong.push(...sewerProblems(state));
      if (wrong.length > 0) throw new Error(`step ${i}: ${wrong.join('; ')}`);
    }
    return { state, events, inputs };
  }
  const has = (events: Event[], what: string) => events.some((e) => [e.type, e.into, e.cause].includes(what));

  it('stays in order with a bot, which dies but gets on', () => {
    const events = SEEDS.flatMap((seed) => play(seed, 'bot').events);
    for (const what of ['sewerComplete', 'croc', 'eggLaid', 'creature']) expect(has(events, what), what).toBe(true);
    expect(has(events, 'water')).toBe(false);
  });

  it('stays in order with random keys', () => {
    const events = SEEDS.flatMap((seed) => play(seed, 'monkey').events);
    for (const what of ['croc', 'bounced', 'eggLaid', 'bulb', 'creature', 'creatureGone', 'bulbCaught', 'battery']) expect(has(events, what), what).toBe(true);
    expect(has(events, 'water')).toBe(from > 1);
  });

  it('replays to the same state', () => {
    const { state, events, inputs } = play(5, 'bot');
    const rng = createRng(5);
    let replayed = createSewerAfter(HOUSES, index, rng);
    const again = inputs.flatMap((input) => {
      if (replayed.status === 'complete') replayed = createSewerAfter(HOUSES, index, rng);
      return stepSewer(replayed, input, rng);
    });
    expect(again).toEqual(events);
    expect(replayed).toEqual(state);
  });
});
