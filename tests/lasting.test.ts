import { describe, expect, it } from 'vitest';
import { lastingOf } from '../src/audio/lasting';
import { HOUSES } from '../src/data/houses';
import { createGame, type GameState } from '../src/sim/game';
import { createBat } from '../src/sim/house/enemies/bat';
import { createSpark } from '../src/sim/house/enemies/spark';
import { createVermin } from '../src/sim/house/enemies/vermin';
import { CABLE_H, corridorFloor } from '../src/sim/house/layout';
import { createPlayer } from '../src/sim/player';
import { createCreature } from '../src/sim/sewer/creature';
import { createCrocodile } from '../src/sim/sewer/crocodile';
import { tierFloor, TIERS } from '../src/sim/sewer/layout';
import { DECK_Y } from '../src/sim/sewer/raft';
import { complete, houseOf } from './house';
import { sewerOf } from './sewer';

function inHouse(x = 960, corridor = 1): GameState {
  const state = createGame(HOUSES, 5);
  houseOf(state).enemies = [];
  houseOf(state).player = { ...createPlayer(x, corridorFloor(corridor)), mode: 'ground' };
  return state;
}
function inSewer(tier = 1, x = 2000): GameState {
  const state = createGame(HOUSES, 5, 1, 'sewer');
  sewerOf(state).crocodiles = [];
  sewerOf(state).player = { ...createPlayer(x, tierFloor(tier)), mode: 'ground' };
  return state;
}
const wire = (state: GameState, ...which: number[]) => {
  const { corridors } = houseOf(state);
  for (const c of which) corridors[c] = complete(corridors[c]!);
};
const volume = (state: GameState, name: string) => (lastingOf(state) as Record<string, { volume: number }>)[name]?.volume ?? 0;

describe('a house', () => {
  it('hums the louder the more corridors are live, and the nearer they are', () => {
    const state = inHouse();
    expect(volume(state, 'hum')).toBe(0);
    wire(state, 3);
    const far = volume(state, 'hum');
    wire(state, 2);
    const nearer = volume(state, 'hum');
    wire(state, 1);
    const here = volume(state, 'hum');
    expect(far).toBeGreaterThan(0);
    expect(nearer).toBeGreaterThan(far);
    expect(here).toBeGreaterThan(nearer);
    expect(volume(state, 'choir')).toBe(0);
  });

  it('sings when all of it is live, also while it waits for Space', () => {
    const state = inHouse();
    wire(state, 0, 1, 2, 3);
    expect(volume(state, 'choir')).toBeGreaterThan(0);
    expect(volume(state, 'hum')).toBeLessThanOrEqual(1);
    state.status = 'houseComplete';
    expect(volume(state, 'choir')).toBeGreaterThan(0);
  });

  it('nearly goes silent when the battery is empty', () => {
    const state = inHouse();
    wire(state, 1);
    const before = volume(state, 'hum');
    Object.assign(state.stage.player, { mode: 'dead', deathCause: 'battery' });
    expect(volume(state, 'hum')).toBeLessThan(0.3 * before);
  });

  it('lets the wind be heard outside, and only a little inside', () => {
    expect(volume(inHouse(120, 3), 'wind')).toBe(1);
    expect(volume(inHouse(960), 'wind')).toBeLessThan(0.3);
    expect(volume(inHouse(500), 'wind')).toBeGreaterThan(volume(inHouse(960), 'wind'));
  });

  it('tells of a spark and a bat before they are there, and from which side', () => {
    const state = inHouse();
    const spark = createSpark({ kind: 'spark' });
    Object.assign(spark, { x: 960 + 520, y: corridorFloor(1) - CABLE_H });
    houseOf(state).enemies = [spark];
    // 2 s off.
    const far = lastingOf(state).spark!;
    expect(far.volume).toBeGreaterThan(0.1);
    expect(far.pan).toBeGreaterThan(0.3);
    spark.x = 960 - 260;
    const near = lastingOf(state).spark!;
    expect(near.volume).toBeGreaterThan(2 * far.volume);
    expect(near.pan).toBeLessThan(0);

    const bat = createBat();
    houseOf(state).enemies = [bat];
    Object.assign(bat, { x: 960 - 460, y: corridorFloor(1) - 60 });
    expect(volume(state, 'wings')).toBe(0);
    bat.mode = 'flying';
    expect(volume(state, 'wings')).toBeGreaterThan(0.15);
    expect(lastingOf(state).wings!.pan).toBeLessThan(0);
  });

  it('has vermin that scratch close by, and gnaw so that it is heard from far', () => {
    const state = inHouse();
    const rat = createVermin({ kind: 'rat', corridor: 1, x: 1100 });
    houseOf(state).enemies = [rat];
    expect(volume(state, 'scratch')).toBeGreaterThan(0.3);
    expect(volume(state, 'gnaw')).toBe(0);
    Object.assign(rat, { corridor: 3, y: corridorFloor(3) });
    expect(volume(state, 'scratch')).toBe(0);
    rat.mode = 'chewing';
    expect(volume(state, 'gnaw')).toBeGreaterThan(0.1);
    rat.mode = 'kicked';
    expect(volume(state, 'gnaw')).toBe(0);
  });
});

describe('a sewer', () => {
  it('drips, and the water gets louder on the way down', () => {
    const waters = [0, 1, 2, 3, 4].map((tier) => volume(inSewer(tier), 'water'));
    expect(volume(inSewer(), 'drips')).toBe(1);
    expect(waters).toEqual([...waters].sort((a, b) => a - b));
    expect(waters[0]).toBeLessThan(0.1);
    expect(waters[4]).toBeGreaterThan(0.7);
    expect(volume(inSewer(), 'wind')).toBe(0);
  });

  it('tells of a crocodile on his tier long before it is there, and hardly of one on another', () => {
    const state = inSewer();
    // It walks 110 units per second.
    const crocodile = createCrocodile(2000 + 440, 1, -1, [0, 9000], 9);
    sewerOf(state).crocodiles = [crocodile];
    const here = lastingOf(state).crocodile!;
    expect(here.volume).toBeGreaterThan(0.2);
    expect(here.pan).toBeGreaterThan(0.2);
    crocodile.y = tierFloor(3);
    expect(volume(state, 'crocodile')).toBe(0);
  });

  it('tells of the raft, and less while it waits', () => {
    const state = inSewer(TIERS - 1);
    const raft = sewerOf(state).raft!;
    state.stage.player.x = raft.x + 300;
    raft.timer = 0;
    const moving = lastingOf(state).raft!;
    expect(moving.volume).toBeGreaterThan(0.2);
    expect(moving.pan).toBeLessThan(0);
    raft.timer = 1;
    expect(volume(state, 'raft')).toBeLessThan(moving.volume);
    Object.assign(state.stage.player, { x: raft.x, y: DECK_Y });
    raft.timer = 0;
    expect(volume(state, 'raft')).toBeGreaterThan(moving.volume);
  });

  it('gives a creature wings, too', () => {
    const state = inSewer();
    sewerOf(state).creatures = [createCreature(2200, tierFloor(1))];
    expect(volume(state, 'wings')).toBeGreaterThan(0.3);
  });
});

it('nothing lasts on the title, when it is over, or of enemies that stand still', () => {
  expect(lastingOf(null)).toEqual({});
  const state = createGame(HOUSES, 5, 7);
  for (const status of ['gameOver', 'won'] as const) expect(lastingOf({ ...state, status })).toEqual({});
  const spark = houseOf(state).enemies.find((e) => e.kind === 'spark')!;
  Object.assign(state.stage.player, { x: spark.x, y: spark.y });
  expect(volume(state, 'spark')).toBeGreaterThan(0);
  expect(volume({ ...state, status: 'houseComplete' }, 'spark')).toBe(0);
});
