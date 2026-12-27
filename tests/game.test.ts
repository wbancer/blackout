import { describe, expect, it } from 'vitest';
import { HOUSES } from '../src/data/houses';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, ENDING_SECONDS, GAME_OVER_LOCK, pointsFor, START_LIVES, stepGame, win, type GameEvent, type GameState } from '../src/sim/game';
import type { HouseDef } from '../src/sim/house/def';
import { corridorFloor, HATCH } from '../src/sim/house/layout';
import { connect, disconnect, lay } from '../src/sim/house/wiring';
import { RESPAWN_SECONDS } from '../src/sim/life';
import { createPlayer } from '../src/sim/player';
import { createBulb } from '../src/sim/sewer/bulb';
import { noInput, type Input } from '../src/sim/types';
import { botInput } from './bot';
import { gameInput } from './game-bot';
import { houseOf } from './house';
import { sewerOf } from './sewer';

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
  houseOf(state).player = { ...createPlayer(x, corridorFloor(corridor)), jumpHeld: true };
  tap(state, keys);
}

/** Wires everything and leaves through the hatch, with the given keys held as well. */
function finishHouse(state: GameState, keys: Partial<Input> = {}): GameEvent[] {
  const house = houseOf(state);
  house.corridors = house.corridors.map((c) => c.sockets.reduce((done, s) => connect(done, s.x, s.side), lay(c, 400, 1520)));
  place(state, HATCH.x, house.layout.rows, keys);
  return tap(state, { down: true, ...keys });
}

/** Falls to death, with the given keys held on impact. */
function die(state: GameState, keys: Partial<Input> = {}): GameEvent[] {
  Object.assign(state.stage.player, { fallFrom: -5000, mode: 'air' });
  return tap(state, keys);
}

function loseAllLives(state: GameState): GameEvent[] {
  state.lives = 1;
  return [...die(state), ...run(state, {}, RESPAWN_SECONDS + 0.05)];
}

const waitForLock = (state: GameState) => run(state, {}, state.lockedFor);

describe('createGame', () => {
  it('starts with six lives, no points and the first house', () => {
    const state = newGame();
    expect(START_LIVES).toBe(6);
    expect(state).toMatchObject({ score: 0, lives: 6, houseIndex: 0, status: 'playing' });
    expect(houseOf(state).def.number).toBe(1);
  });

  it('can start at a later house', () => {
    expect(newGame(1)).toMatchObject({ houseIndex: 1, stage: { def: { number: 2 } } });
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
    houseOf(state).corridors[0] = disconnect(houseOf(state).corridors[0]!, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected']);
    expect(state.score).toBe(10);
  });

  it('gives 250 for a live corridor on top', () => {
    const state = newGame();
    houseOf(state).corridors[0] = lay(houseOf(state).corridors[0]!, 400, 1520);
    place(state, 700, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected', 'corridorLive']);
    expect(state.score).toBe(260);
  });

  it('gives nothing for repairing what vermin have chewed', () => {
    const state = createGame([{ ...house(1), enemies: [{ kind: 'rat', corridor: 0, x: 640 }] }], 7);
    Object.assign(houseOf(state).enemies[0]!, { facing: 1 });
    houseOf(state).corridors[0] = connect(houseOf(state).corridors[0]!, 700, 'down');
    expect(types(run(state, {}, 3))).toEqual(['socketLost']);
    place(state, 700, 0);
    expect(types(tap(state, { wire: true, down: true }))).toEqual(['socketConnected']);
    expect(state.score).toBe(0);
  });

  it('gives 100 for an electrocution and 150 after a kick', () => {
    const state = createGame([{ ...house(1), enemies: [{ kind: 'rat', corridor: 0, x: 900 }] }], 7);
    const [rat] = houseOf(state).enemies;
    const event = { type: 'electrocuted', kind: 'rat', x: 0, y: 0, facing: 1 } as const;
    expect(pointsFor({ ...event, kicked: false })).toBe(100);
    expect(pointsFor({ ...event, kicked: true })).toBe(150);
    rat!.mode = 'kicked';
    expect(types(run(state, {}, 1))).toEqual(['electrocuted']);
    expect(state.score).toBe(150);
  });

  it('gives 500 and a life for the TV', () => {
    const state = newGame();
    Object.assign(houseOf(state).tvs[0]!, { mode: 'walking', x: 120, y: corridorFloor(1) });
    expect(types(tap(state))).toEqual(['tvCaught']);
    expect(state).toMatchObject({ score: 500, lives: START_LIVES + 1 });
  });

  it('gives 1999 for a complete house with the battery still full', () => {
    const state = newGame();
    expect(types(finishHouse(state))).toEqual(['houseComplete']);
    expect(state.score).toBe(1999);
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
    expect(houseOf(state).player.mode).toBe('dead');
  });
});

describe('going on after a house', () => {
  it('waits for a fresh press of Space', () => {
    const state = newGame();
    finishHouse(state, { jump: true });
    expect(state.status).toBe('houseComplete');
    expect(run(state, { jump: true }, 0.5)).toEqual([]);
    expect(run(state, { right: true }, 0.5)).toEqual([]);
    expect(tap(state, { jump: true })).toEqual([{ type: 'sewerStarted' }]);
    expect(state).toMatchObject({ status: 'playing', houseIndex: 0, stage: { kind: 'sewer', status: 'playing' } });
  });

  it('keeps score and lives', () => {
    const state = newGame();
    die(state);
    finishHouse(state);
    tap(state);
    tap(state, { jump: true });
    expect(state).toMatchObject({ score: 1999, lives: 5 });
  });

  it('wins with the last house', () => {
    const state = newGame(1);
    expect(types(finishHouse(state))).toEqual(['houseComplete', 'won']);
    expect(state).toMatchObject({ status: 'won', score: 1999 });
  });
});

describe('the ending', () => {
  it('ignores Space for as long as the houses light up, and then begins a new game with it', () => {
    expect(ENDING_SECONDS).toBe(6);
    const state = newGame(1);
    finishHouse(state);
    for (let t = 0; t < ENDING_SECONDS - 0.1; t += 2 / SIM_HZ) expect([...tap(state, { jump: true }), ...tap(state)]).toEqual([]);
    expect(state.status).toBe('won');
    run(state, {}, 0.1);
    expect(types(tap(state, { jump: true }))).toEqual(['houseStarted']);
    expect(state).toMatchObject({ status: 'playing', score: 0, lives: START_LIVES, houseIndex: 1 });
  });

  it('can be shown at once, and leads to house 1', () => {
    const state = newGame();
    expect(win(state)).toEqual({ type: 'won' });
    expect(state).toMatchObject({ status: 'won', lockedFor: ENDING_SECONDS });
    waitForLock(state);
    tap(state, { jump: true });
    expect(state).toMatchObject({ status: 'playing', houseIndex: 0, stage: { kind: 'house' } });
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
    const { stage, ...rest } = newGame(1);
    expect(state).toEqual({ ...rest, jumpHeld: true, rng: state.rng, stage: { ...stage, player: { ...stage.player, jumpHeld: true } } });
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

it.each([['sewer', finishHouse], ['new game', loseAllLives]] as const)('the press for a %s is not a jump', (_, end) => {
  const state = newGame();
  end(state);
  waitForLock(state);
  tap(state);
  tap(state, { jump: true });
  const { y } = state.stage.player;
  for (let i = 0; i < SIM_HZ; i++) {
    tap(state, { jump: true });
    expect(state.stage.player.y).toBe(y);
  }
  tap(state);
  tap(state, { jump: true });
  expect(state.stage.player.y).toBeLessThan(y);
});

describe('the sewer between two houses', () => {
  /** In the sewer under house 1, at the foot of the ladder to house 2, without crocodiles. */
  function underHouse2(): GameState {
    const state = createGame([house(1), house(2), house(4)], 7, 0, 'sewer');
    const sewer = sewerOf(state);
    sewer.crocodiles = [];
    sewer.player.x = sewer.layout.goal.x;
    tap(state);
    return state;
  }

  it('is a new one every time, unless the seed is the same', () => {
    const layout = (seed: number) => {
      const state = createGame([house(1), house(2)], seed);
      finishHouse(state);
      tap(state);
      tap(state, { jump: true });
      return state.stage.layout;
    };
    expect(layout(1)).toEqual(layout(1));
    expect(layout(1)).not.toEqual(layout(2));
  });

  it('leads straight into the next house, for 500 points', () => {
    const state = underHouse2();
    expect(types(run(state, { up: true }, 2)).slice(-2)).toEqual(['sewerComplete', 'houseStarted']);
    expect(state).toMatchObject({ status: 'playing', score: 500, lives: 6, houseIndex: 1, stage: { kind: 'house', def: { number: 2 } } });
  });

  it('gives lives, protection and held keys on to what comes next', () => {
    const state = underHouse2();
    Object.assign(state, { lives: 3 });
    state.stage.protectedFor = 1.9;
    run(state, { up: true, jump: true }, 1);
    expect(state).toMatchObject({ lives: 3, stage: { kind: 'house' } });
    expect(state.stage.protectedFor).toBeGreaterThan(0.8);
    expect(state.stage.player.jumpHeld).toBe(true);
    const { protectedFor } = state.stage;
    finishHouse(state);
    tap(state);
    tap(state, { jump: true });
    expect(state.stage.kind).toBe('sewer');
    expect(state.stage.protectedFor).toBeCloseTo(protectedFor, 1);
  });

  it('has a crossing by raft from the second one on', () => {
    const rafts = HOUSES.slice(1).map((_, i) => sewerOf(createGame(HOUSES, 3, i, 'sewer')).raft !== null);
    expect(rafts).toEqual(HOUSES.slice(1).map((_, i) => i > 0));
  });

  it('has three crocodiles at first and one more every time, but not too many for its length', () => {
    const counts = HOUSES.slice(1).map((_, i) => sewerOf(createGame(HOUSES, 3, i, 'sewer')).crocodiles.length);
    expect(counts).toEqual([3, 4, 5, 6, 6, 8, 9]);
  });

  it('has bulbs, which are worth a life and 500 points', () => {
    const state = underHouse2();
    const { player, bulbs } = sewerOf(state);
    bulbs.push(createBulb(player.x, player.y));
    expect(types(tap(state))).toEqual(['bulbCaught']);
    expect(state).toMatchObject({ lives: START_LIVES + 1, score: 500 });
  });

  it('costs lives like a house, and the last one ends the game there', () => {
    const state = underHouse2();
    expect(types(die(state))).toEqual(['died']);
    expect(types(run(state, {}, RESPAWN_SECONDS + 0.1))).toEqual(['respawned']);
    expect(state.lives).toBe(5);
    expect(types(loseAllLives(state))).toEqual(['died', 'gameOver']);
    waitForLock(state);
    expect(types(tap(state, { jump: true }))).toEqual(['sewerStarted']);
    expect(state).toMatchObject({ score: 0, lives: 6, houseIndex: 0, stage: { kind: 'sewer', protectedFor: 0 } });
  });
});

describe('all houses, enemies aside', () => {
  const peaceful = HOUSES.map((h) => ({ ...h, enemies: [] }));

  /** One step without crocodiles. */
  const calmly = (state: GameState, input: Input) => {
    if (state.stage.kind === 'sewer') state.stage.crocodiles = [];
    return stepGame(state, input);
  };

  /** Plays every house and the sewers between them, dying once on the way, wins, and starts again. */
  function record() {
    const state = createGame(peaceful, 1984);
    const inputs: Input[] = [];
    const events: GameEvent[] = [];
    const press = (input: Input) => {
      inputs.push(input);
      events.push(...calmly(state, input));
    };
    // Up the ladder and off it, outwards: a deadly fall.
    while (houseOf(state).player.y > corridorFloor(0)) press({ ...noInput, up: true, right: houseOf(state).player.mode !== 'ladder' });
    while (state.lives === START_LIVES) press({ ...noInput, left: true, jump: true });
    for (let i = 0; state.status !== 'won' && i < 240 * HOUSES.length * SIM_HZ; i++) {
      press(gameInput(state, i));
    }
    const won = structuredClone(state);
    while (state.lockedFor > 0) press(noInput);
    press({ ...noInput, jump: true });
    for (let i = 0; i < 5 * SIM_HZ; i++) press(botInput(houseOf(state)));
    return { state, won, inputs, events };
  }
  const { state, won, inputs, events } = record();

  it('are won by a scripted player who dies once', () => {
    // A TV may walk into his arms.
    const tvs = types(events.slice(0, events.findIndex((e) => e.type === 'won'))).filter((t) => t === 'tvCaught').length;
    expect(won).toMatchObject({ status: 'won', lives: START_LIVES - 1 + tvs, houseIndex: HOUSES.length - 1 });
    const sockets = HOUSES.flatMap((h) => h.rooms).flatMap((r) => [...r.lamps, ...r.appliances]).length;
    const corridors = HOUSES.reduce((n, h) => n + h.rows + 1, 0);
    const charges = events.flatMap((e) => (e.type === 'houseComplete' ? [Math.floor(e.charge / 10)] : []));
    expect(charges).toHaveLength(HOUSES.length);
    const forCharge = charges.reduce((a, b) => a + b);
    expect(won.score).toBe(10 * sockets + 250 * corridors + 1000 * HOUSES.length + forCharge + 500 * (HOUSES.length - 1) + 500 * tvs);
    expect(types(events).filter((t) => t === 'houseStarted')).toHaveLength(HOUSES.length);
    expect(types(events).filter((t) => t === 'sewerStarted')).toHaveLength(HOUSES.length - 1);
  });

  it('replay to exactly the same state from the same seed and inputs', () => {
    const replayed = createGame(peaceful, 1984);
    expect(inputs.flatMap((input) => calmly(replayed, input))).toEqual(events);
    expect(replayed).toEqual(state);
  });
});
