import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, GAME_OVER_LOCK, pointsFor, START_LIVES, stepGame, type GameEvent, type GameState } from '../src/sim/game';
import type { HouseDef } from '../src/sim/house/def';
import { corridorFloor, HATCH } from '../src/sim/house/layout';
import { RESPAWN_SECONDS } from '../src/sim/house/death';
import { connect, disconnect, lay } from '../src/sim/house/wiring';
import { createPlayer } from '../src/sim/player';
import { noInput, type Input } from '../src/sim/types';
import { botInput } from './bot';

const house = (number: number): HouseDef => ({
  number,
  rows: 1,
  columns: 1,
  rooms: [{ color: 0xffffff, lamps: [700], appliances: [{ kind: 'tv', x: 1200 }], furniture: [] }],
  enemies: [],
});
const newGame = (startIndex?: number) => createGame([house(1), house(2)], 7, startIndex);

const tap = (state: GameState, keys: Partial<Input> = {}) => stepGame(state, { ...noInput, ...keys });
const types = (events: GameEvent[]) => events.map((e) => e.type);

function run(state: GameState, keys: Partial<Input>, seconds: number): GameEvent[] {
  return Array.from({ length: Math.round(seconds * SIM_HZ) }, () => tap(state, keys)).flat();
}

/** Stands the player at x in a corridor; `keys` have been held for a while. */
function place(state: GameState, x: number, corridor: number, keys: Partial<Input> = {}) {
  state.house.player = { ...createPlayer(x, corridorFloor(corridor)), jumpHeld: true };
  tap(state, keys);
}

/** Wires everything and leaves through the hatch, with the given keys held as well. */
function finishHouse(state: GameState, keys: Partial<Input> = {}): GameEvent[] {
  const { house } = state;
  house.corridors = house.corridors.map((c) => c.sockets.reduce((done, s) => connect(done, s.x, s.side), lay(c, 400, 1520)));
  place(state, HATCH.x, house.layout.rows, keys);
  return tap(state, { down: true, ...keys });
}

/** Falls to death, with the given keys held on impact. */
function die(state: GameState, keys: Partial<Input> = {}): GameEvent[] {
  Object.assign(state.house.player, { fallFrom: -5000, mode: 'air' });
  return tap(state, keys);
}

function loseAllLives(state: GameState): GameEvent[] {
  state.lives = 1;
  return [...die(state), ...run(state, {}, RESPAWN_SECONDS + 0.05)];
}

const waitForLock = (state: GameState) => run(state, {}, GAME_OVER_LOCK);

describe('createGame', () => {
  it('starts with six lives, no points and the first house', () => {
    const state = newGame();
    expect(START_LIVES).toBe(6);
    expect(state).toMatchObject({ score: 0, lives: 6, houseIndex: 0, status: 'playing' });
    expect(state.house.def.number).toBe(1);
  });

  it('can start at a later house', () => {
    expect(newGame(1)).toMatchObject({ houseIndex: 1, house: { def: { number: 2 } } });
  });

  it('is plain data', () => {
    const state = newGame();
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('score', () => {
  it('gives 10 for a socket, but only for its first connection', () => {
    const state = newGame();
    place(state, 700, 0);
    tap(state, { wire: true, down: true });
    expect(state.score).toBe(10);
    state.house.corridors[0] = disconnect(state.house.corridors[0]!, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected']);
    expect(state.score).toBe(10);
  });

  it('gives 250 for a live corridor on top', () => {
    const state = newGame();
    state.house.corridors[0] = lay(state.house.corridors[0]!, 400, 1520);
    place(state, 700, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected', 'corridorLive']);
    expect(state.score).toBe(260);
  });

  it('gives nothing for repairing what vermin have chewed', () => {
    const state = createGame([{ ...house(1), enemies: [{ kind: 'rat', corridor: 0, x: 640 }] }], 7);
    Object.assign(state.house.enemies[0]!, { facing: 1 });
    state.house.corridors[0] = connect(state.house.corridors[0]!, 700, 'down');
    expect(types(run(state, {}, 3))).toEqual(['socketLost']);
    place(state, 700, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected']);
    expect(state.score).toBe(0);
  });

  it('gives 100 for an electrocution and 150 after a kick', () => {
    const state = createGame([{ ...house(1), enemies: [{ kind: 'rat', corridor: 0, x: 900 }] }], 7);
    const [rat] = state.house.enemies;
    const event = { type: 'electrocuted', kind: 'rat', x: 0, y: 0, facing: 1 } as const;
    expect(pointsFor({ ...event, kicked: false })).toBe(100);
    expect(pointsFor({ ...event, kicked: true })).toBe(150);
    rat!.mode = 'kicked';
    expect(types(run(state, {}, 1))).toEqual(['electrocuted']);
    expect(state.score).toBe(150);
  });

  it('gives 500 and a life for the TV', () => {
    const state = newGame();
    Object.assign(state.house.tvs[0]!, { mode: 'walking', x: 120, y: corridorFloor(1) });
    expect(types(tap(state))).toEqual(['tvCaught']);
    expect(state).toMatchObject({ score: 500, lives: START_LIVES + 1 });
  });

  it('gives 1000 for a complete house', () => {
    const state = newGame();
    expect(types(finishHouse(state))).toEqual(['houseComplete']);
    expect(state.score).toBe(1000);
  });
});

describe('lives', () => {
  it('loses one per death and goes on in the same house', () => {
    const state = newGame();
    expect(types(die(state))).toEqual(['died']);
    expect(state).toMatchObject({ lives: 5, status: 'playing' });
    expect(types(run(state, {}, RESPAWN_SECONDS + 0.1))).toEqual(['respawned']);
    expect(state.lives).toBe(5);
  });

  it('ends the game with the last one, after the usual pause but without a respawn', () => {
    const state = newGame();
    state.lives = 1;
    expect(types(die(state))).toEqual(['died']);
    expect(run(state, { jump: true }, RESPAWN_SECONDS - 0.05)).toEqual([]);
    expect(state).toMatchObject({ lives: 0, status: 'playing' });
    expect(types(run(state, {}, 0.1))).toEqual(['gameOver']);
    expect(state).toMatchObject({ lives: 0, status: 'gameOver' });
    expect(run(state, { right: true }, 2 * RESPAWN_SECONDS)).toEqual([]);
    expect(state.house.player.mode).toBe('dead');
  });
});

describe('going on after a house', () => {
  it('waits for a fresh press of Space', () => {
    const state = newGame();
    finishHouse(state, { jump: true });
    expect(state.status).toBe('houseComplete');
    expect(run(state, { jump: true }, 0.5)).toEqual([]);
    expect(run(state, { right: true }, 0.5)).toEqual([]);
    expect(tap(state, { jump: true })).toEqual([{ type: 'houseStarted' }]);
    expect(state).toMatchObject({ status: 'playing', houseIndex: 1, house: { def: { number: 2 }, status: 'playing' } });
  });

  it('keeps score and lives', () => {
    const state = newGame();
    die(state);
    finishHouse(state);
    tap(state);
    tap(state, { jump: true });
    expect(state).toMatchObject({ score: 1000, lives: 5 });
  });

  it('wins with the last house', () => {
    const state = newGame(1);
    expect(types(finishHouse(state))).toEqual(['houseComplete', 'won']);
    expect(state).toMatchObject({ status: 'won', score: 1000 });
  });
});

describe('starting again', () => {
  it.each([
    ['game over', loseAllLives],
    ['winning', finishHouse],
  ] as const)('begins a new game after %s', (_, end) => {
    const state = newGame(1);
    state.score = 500;
    end(state);
    expect(state.status).not.toBe('playing');
    waitForLock(state);
    tap(state);
    expect(tap(state, { jump: true })).toEqual([{ type: 'houseStarted' }]);
    const { house, ...rest } = newGame(1);
    expect(state).toEqual({ ...rest, jumpHeld: true, rng: state.rng, house: { ...house, player: { ...house.player, jumpHeld: true } } });
  });

  it('does not take a key held since before the end for a press', () => {
    const state = newGame();
    state.lives = 1;
    die(state, { jump: true });
    expect(types(run(state, { jump: true }, RESPAWN_SECONDS + GAME_OVER_LOCK + 0.5))).toEqual(['gameOver']);
    expect(state.status).toBe('gameOver');
  });

  it('ignores panicked presses for a moment after game over', () => {
    const state = newGame();
    loseAllLives(state);
    expect(state.status).toBe('gameOver');
    for (let t = 0; t < GAME_OVER_LOCK - 0.1; t += 2 / SIM_HZ) {
      expect([...tap(state, { jump: true }), ...tap(state)]).toEqual([]);
    }
    run(state, {}, 0.1);
    expect(types(tap(state, { jump: true }))).toEqual(['houseStarted']);
    expect(state.status).toBe('playing');
  });
});

it.each([['next house', finishHouse], ['new game', loseAllLives]] as const)('the press for a %s is not a jump', (_, end) => {
  const state = newGame();
  end(state);
  waitForLock(state);
  tap(state);
  tap(state, { jump: true });
  const { y } = state.house.player;
  for (let i = 0; i < SIM_HZ; i++) {
    tap(state, { jump: true });
    expect(state.house.player.y).toBe(y);
  }
  tap(state);
  tap(state, { jump: true });
  expect(state.house.player.y).toBeLessThan(y);
});

describe('all houses, enemies aside', () => {
  const peaceful = HOUSES.map((h) => ({ ...h, enemies: [] }));

  /** Plays every house, dying once on the way, wins, and starts again. */
  function record() {
    const state = createGame(peaceful, 1984);
    const inputs: Input[] = [];
    const events: GameEvent[] = [];
    const press = (input: Input) => {
      inputs.push(input);
      events.push(...stepGame(state, input));
    };
    // Up the ladder and off it, outwards: a deadly fall.
    while (state.house.player.y > corridorFloor(0)) press({ ...noInput, up: true, right: state.house.player.mode !== 'ladder' });
    while (state.lives === START_LIVES) press({ ...noInput, left: true, jump: true });
    for (let i = 0; state.status !== 'won' && i < 240 * HOUSES.length * SIM_HZ; i++) {
      press(state.status === 'playing' ? botInput(state.house) : { ...noInput, jump: i % 2 === 0 });
    }
    const won = structuredClone(state);
    press(noInput);
    press({ ...noInput, jump: true });
    for (let i = 0; i < 5 * SIM_HZ; i++) press(botInput(state.house));
    return { state, won, inputs, events };
  }
  const { state, won, inputs, events } = record();

  it('are won by a scripted player who dies once', () => {
    // A TV may walk into his arms.
    const tvs = types(events.slice(0, events.findIndex((e) => e.type === 'won'))).filter((t) => t === 'tvCaught').length;
    expect(won).toMatchObject({ status: 'won', lives: START_LIVES - 1 + tvs, houseIndex: HOUSES.length - 1 });
    const sockets = HOUSES.flatMap((h) => h.rooms).flatMap((r) => [...r.lamps, ...r.appliances]).length;
    const corridors = HOUSES.reduce((n, h) => n + h.rows + 1, 0);
    expect(won.score).toBe(10 * sockets + 250 * corridors + 1000 * HOUSES.length + 500 * tvs);
    expect(types(events).filter((t) => t === 'houseStarted')).toHaveLength(HOUSES.length);
  });

  it('replay to exactly the same state from the same seed and inputs', () => {
    const replayed = createGame(peaceful, 1984);
    expect(inputs.flatMap((input) => stepGame(replayed, input))).toEqual(events);
    expect(replayed).toEqual(state);
  });
});
