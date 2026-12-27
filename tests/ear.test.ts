import { describe, expect, it } from 'vitest';
import type { Cue } from '../src/audio/cue';
import { createEar } from '../src/audio/ear';
import { HOUSES } from '../src/data/houses';
import { LOW_CHARGE } from '../src/sim/battery';
import { SIM_HZ } from '../src/sim/constants';
import { createGame, stepGame, type GameEvent, type GameState } from '../src/sim/game';
import { corridorFloor } from '../src/sim/house/layout';
import { createPlayer, type DeathCause } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { DECK_Y, createRaft } from '../src/sim/sewer/raft';
import { createSewer } from '../src/sim/sewer/step';
import { noInput, type Input } from '../src/sim/types';
import { complete, houseOf } from './house';
import { columnX, dividedSewer, sewerOf } from './sewer';

const names = (cues: Cue[]) => cues.map((cue) => cue.sound);
const only = (cues: Cue[], ...sounds: Cue['sound'][]) => cues.filter((cue) => sounds.includes(cue.sound));

/** A game with nobody but the player, who stands at x in the given corridor. */
function inHouse(x = 960, corridor = 1, index = 0): GameState {
  const state = createGame(HOUSES, 5, index);
  const house = houseOf(state);
  house.enemies = [];
  house.player = createPlayer(x, corridorFloor(corridor));
  stepGame(state, noInput);
  return state;
}

/** In a sewer with a raft, on which he stands. */
function onRaft(): GameState {
  const state = createGame(HOUSES, 5, 1, 'sewer');
  const layout = dividedSewer();
  state.stage = { ...createSewer(1, 2, createRng(1), 0), layout, found: layout.walls.map(() => false), raft: createRaft(layout) };
  state.stage.player = createPlayer(columnX(4), DECK_Y - 1);
  stepGame(state, noInput);
  return state;
}

/** All that is heard while the keys are held for so long. */
function play(state: GameState, keys: Partial<Input>, seconds: number, ear = createEar(() => 0.5)): Cue[] {
  ear.hear(state, []);
  return Array.from({ length: Math.round(seconds * SIM_HZ) }, () => ear.hear(state, stepGame(state, { ...noInput, ...keys }))).flat();
}
/** What is heard of an event by itself. */
const heard = (event: GameEvent, state = inHouse()) => createEar(() => 0.5).hear(state, [event]);

describe('the electrician', () => {
  it('is heard step by step, as quick as his feet, and not when he stands', () => {
    const steps = play(inHouse(600), { right: true }, 2);
    // 300 units per second, a step every 48.
    expect(steps.length).toBeGreaterThan(10);
    expect(steps.length).toBeLessThan(14);
    expect(new Set(names(steps))).toEqual(new Set(['step']));
    expect(play(inHouse(600), {}, 2)).toEqual([]);
  });

  it('is heard on metal when he climbs, and on wood on the raft', () => {
    const state = inHouse();
    houseOf(state).player = createPlayer(240, corridorFloor(3));
    const climbing = play(state, { up: true }, 1);
    expect(new Set(names(climbing))).toEqual(new Set(['rung']));
    expect(climbing.length).toBeGreaterThan(7);
    expect(new Set(names(play(onRaft(), { right: true }, 0.25)))).toEqual(new Set(['plank']));
  });

  it('varies a little from step to step', () => {
    const steps = play(inHouse(600), { right: true }, 2, createEar());
    expect(new Set(steps.map((s) => s.pitch)).size).toBeGreaterThan(5);
    for (const { pitch } of steps) expect(Math.abs(pitch - 1)).toBeLessThan(0.12);
  });

  it('swishes when he jumps, and lands', () => {
    expect(names(play(inHouse(), { jump: true }, 1))).toEqual(['jump', 'land']);
    // Running into the void is no jump.
    const state = inHouse(900, 1, 1);
    expect(only(play(state, { right: true }, 0.4), 'jump')).toEqual([]);
  });

  it('lands with a thud after a fall, the louder the deeper it was', () => {
    const fall = (depth: number) => {
      const state = inHouse(100, 3);
      Object.assign(houseOf(state).player, { y: corridorFloor(3) - depth, fallFrom: corridorFloor(3) - depth, mode: 'air' });
      return play(state, {}, 2);
    };
    expect(names(fall(400))).toEqual(['thud']);
    expect(fall(800)[0]!.volume).toBeGreaterThan(fall(400)[0]!.volume);
    expect(names(fall(60))).toEqual(['land']);
  });

  it('makes no noise when he comes back to life', () => {
    const state = inHouse();
    houseOf(state).player = { ...createPlayer(960, corridorFloor(1)), mode: 'dead', deathCause: 'rats' };
    houseOf(state).respawnIn = 0.1;
    expect(play(state, {}, 1)).toEqual([]);
  });

  it('is caught in a web once, however long it holds him', () => {
    const state = inHouse(700);
    houseOf(state).webs = [{ corridor: 1, x: 800, pulls: 0, lastPull: null }];
    const cues = play(state, { right: true }, 1);
    expect(names(only(cues, 'tangle'))).toEqual(['tangle']);
    expect(names(play(state, { left: true }, 0.1))).toEqual([]);
  });
});

describe('wiring', () => {
  it('ticks only while the cable gets longer', () => {
    const state = inHouse(600);
    // A tick for each piece of 20 units.
    const ticks = only(play(state, { right: true, wire: true }, 1), 'coil');
    expect(ticks.length).toBeGreaterThan(12);
    expect(ticks.length).toBeLessThan(17);
    play(state, { left: true }, 0.2);
    expect(only(play(state, { left: true, wire: true }, 0.7), 'coil')).toEqual([]);
  });

  it('clicks at a socket, and crackles from its side when it is chewed off', () => {
    expect(heard({ type: 'socketConnected', corridor: 1, x: 960, side: 'up', first: true })).toEqual([{ sound: 'connected', volume: 1, pan: 0, pitch: 1 }]);
    const [near] = heard({ type: 'socketLost', corridor: 1, x: 700, side: 'down' });
    const [far] = heard({ type: 'socketLost', corridor: 3, x: 1300, side: 'down' });
    expect(near!.sound).toBe('chewed');
    expect(near!.pan).toBeLessThan(0);
    expect(far!.pan).toBeGreaterThan(0);
    expect(far!.volume).toBeLessThan(near!.volume);
    // It matters wherever it is.
    expect(far!.volume).toBeGreaterThan(0.2);
  });

  it.each([0, 4, 7])('sounds higher with each corridor of a house, and ends on the last chord (house %i)', (index) => {
    const state = inHouse(960, 1, index);
    const house = houseOf(state);
    const all = house.corridors.map((_, corridor) => {
      house.corridors[corridor] = complete(house.corridors[corridor]!);
      return heard({ type: 'corridorLive', corridor }, state);
    });
    const steps = all.map(([cue]) => Number(/^live(\d)$/.exec(cue!.sound)![1]));
    expect(steps.at(-1)).toBe(6);
    steps.slice(1).forEach((step, i) => expect(step).toBe(steps[i]! + 1));
    for (const [cue] of all) expect(cue).toMatchObject({ volume: 1, pan: 0, pitch: 1 });
  });

  it('opens the hatch only when the last chord has been heard', () => {
    const [cue] = heard({ type: 'exitOpened' });
    expect(cue!.sound).toBe('exit');
    expect(cue!.wait).toBeGreaterThan(1);
  });
});

describe('events', () => {
  const at = { x: 1200, y: corridorFloor(1) };
  it.each<[GameEvent, string[]]>([
    [{ type: 'electrocuted', kind: 'rat', ...at, facing: 1, kicked: false }, ['zap']],
    [{ type: 'stomped', kind: 'caterpillar', ...at }, ['stomp']],
    [{ type: 'kicked', ...at }, ['kick']],
    [{ type: 'bounced', ...at }, ['spring']],
    [{ type: 'grabbed', ...at }, ['grab']],
    [{ type: 'dropped', ...at }, ['drop']],
    [{ type: 'webTorn', ...at }, ['tear']],
    [{ type: 'tvAwake', ...at }, ['tvAwake']],
    [{ type: 'tvCaught', ...at }, ['tvCaught']],
    [{ type: 'tvEscaped' }, ['tvEscaped']],
    [{ type: 'bulbCaught', ...at }, ['bulbCaught']],
    [{ type: 'wallFound', wall: 1, ...at }, ['scrape']],
    [{ type: 'gateLocked', number: 3, ...at }, ['locked']],
    [{ type: 'sewerComplete' }, ['bell']],
    [{ type: 'eggLaid', ...at }, ['plop']],
    [{ type: 'hatched', ...at, into: 'bulb' }, ['crack', 'bulb']],
    [{ type: 'hatched', ...at, into: 'creature' }, ['crack', 'hiss']],
    [{ type: 'creatureGone', ...at, facing: 1 }, ['splat']],
    // Told by music, or not worth a noise.
    [{ type: 'houseComplete', charge: 5000 }, []],
    [{ type: 'gameOver' }, []],
    [{ type: 'ratFell', ...at }, []],
    [{ type: 'respawned' }, []],
  ])('$type gives its sound', (event, sounds) => {
    const cues = heard(event);
    expect(names(cues)).toEqual(sounds);
    for (const { volume, pan } of cues) {
      expect(volume).toBeGreaterThan(0);
      expect(volume).toBeLessThanOrEqual(1);
      if ('x' in event) expect(pan).toBeGreaterThanOrEqual(0);
    }
  });

  it.each<[DeathCause, string]>([['fall', 'deathFall'], ['rats', 'deathBite'], ['spider', 'deathBite'], ['croc', 'deathBite'], ['creature', 'deathBite'], ['water', 'deathSplash'], ['spark', 'deathZap'], ['battery', 'deathDark']])(
    'death by %s has a sound of its own', (cause, sound) => {
      expect(names(heard({ type: 'died', cause }))).toEqual([sound]);
    },
  );
});

describe('what is noticed without an event', () => {
  it('a spider that trembles is heard once, from its side', () => {
    const state = inHouse(960);
    const house = houseOf(state);
    house.enemies = createGame(HOUSES, 1, 3).stage.kind === 'house' ? houseOf(createGame(HOUSES, 1, 3)).enemies.filter((e) => e.kind === 'spider').slice(0, 1) : [];
    Object.assign(house.enemies[0]!, { corridor: 1, x: 700, y: corridorFloor(1) - 140, facing: 1, dropIn: 0.2 });
    const cues = play(state, {}, 0.7);
    expect(names(cues)).toEqual(['tremble']);
    expect(cues[0]!.pan).toBeLessThan(0);
  });

  it('a low battery warns once per charge', () => {
    const state = inHouse();
    const ear = createEar(() => 0.5);
    state.stage.charge = LOW_CHARGE + 10;
    expect(names(play(state, {}, 3, ear))).toEqual(['batteryLow']);
    // In the sewer it goes on with the same charge.
    const { charge } = state.stage;
    const sewer = createGame(HOUSES, 5, 0, 'sewer');
    sewerOf(sewer).charge = charge;
    sewerOf(sewer).crocodiles = [];
    expect(play(sewer, {}, 2, ear)).toEqual([]);
    sewer.stage.charge = LOW_CHARGE + 10;
    ear.hear(sewer, []);
    expect(names(play(sewer, {}, 3, ear))).toEqual(['batteryLow']);
  });

  it('nothing is made of a new place or a new game', () => {
    const ear = createEar(() => 0.5);
    play(inHouse(600), { right: true }, 0.3, ear);
    const other = inHouse(300, 3);
    expect(ear.hear(other, [])).toEqual([]);
  });
});
