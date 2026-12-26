import { describe, expect, it } from 'vitest';
import { DT, SIM_HZ, STOREY } from '../src/sim/constants';
import { buildHouse, corridorFloor, CORRIDOR_H } from '../src/sim/house/layout';
import {
  canStand,
  createPlayer,
  DUCK_H,
  MAX_FALL_SPEED,
  PLAYER_H,
  stepPlayer,
  WALK_SPEED,
  type Player,
} from '../src/sim/player';
import type { Ladder, Terrain } from '../src/sim/terrain';
import { noInput, type Input } from '../src/sim/types';

const FLOOR = 1000;
const ground = { x: 0, y: FLOOR, w: 4000, h: 100 };
const terrain = (parts: Partial<Terrain> = {}): Terrain => ({ solids: [ground], platforms: [], ladders: [], ...parts });
const open = terrain();

/** Steps with the given keys held until `until` holds or the time is up; `watch` sees every step. */
function run(
  p: Player,
  world: Terrain,
  keys: Partial<Input>,
  { seconds = 5, until = () => false, watch }: { seconds?: number; until?: () => boolean; watch?: () => void } = {},
) {
  for (let i = 0; i < Math.round(seconds * SIM_HZ) && !until(); i++) {
    stepPlayer(p, { ...noInput, ...keys }, world);
    watch?.();
  }
}

const step = (p: Player, world: Terrain, keys: Partial<Input> = {}) => run(p, world, keys, { seconds: DT });

/** A player standing at (x, y), settled for one step. */
function standing(world: Terrain, x: number, y = FLOOR) {
  const p = createPlayer(x, y);
  step(p, world);
  expect(p.mode).toBe('ground');
  return p;
}

/** A player who has just grabbed the ladder at (x, y). */
function climbingAt(world: Terrain, x: number, y: number) {
  const p = createPlayer(x, y);
  step(p, world, { up: true });
  expect(p.mode).toBe('ladder');
  return p;
}

/** Highest rise above `from` while running with the given keys until landing. */
function apexOf(p: Player, world: Terrain, keys: Partial<Input>) {
  const from = p.y;
  let top = p.y;
  run(p, world, keys, { seconds: 1, watch: () => (top = Math.min(top, p.y)) });
  return from - top;
}

describe('walking', () => {
  it('reaches walking speed quickly, faces its direction and stops quickly', () => {
    const p = standing(open, 1000);
    run(p, open, { left: true }, { seconds: 0.15 });
    expect(p.vx).toBe(-WALK_SPEED);
    expect(p.facing).toBe(-1);
    run(p, open, { right: true }, { seconds: 1 });
    expect(p.vx).toBe(WALK_SPEED);
    expect(p.facing).toBe(1);
    const releasedAt = p.x;
    run(p, open, {}, { seconds: 0.2 });
    expect(p.vx).toBe(0);
    expect(p.x - releasedAt).toBeLessThan(25);
    expect(p.y).toBe(FLOOR);
  });

  it('advances the animation phase only while actually moving', () => {
    const p = standing(open, 1000);
    run(p, open, { right: true }, { seconds: 0.5 });
    expect(p.phase).toBeCloseTo(p.x - 1000);
    run(p, open, {}, { seconds: 0.2 });
    const { phase } = p;
    run(p, open, {}, { seconds: 0.2 });
    expect(p.phase).toBe(phase);
  });

  it('is stopped by walls on both sides', () => {
    const world = terrain({ solids: [ground, { x: 1200, y: 800, w: 5, h: 200 }, { x: 800, y: 800, w: 5, h: 200 }] });
    const p = standing(world, 1000);
    run(p, world, { right: true }, { seconds: 2 });
    expect(p.x).toBe(1180);
    run(p, world, { left: true }, { seconds: 3 });
    expect(p.x).toBe(825);
    expect(p.mode).toBe('ground');
  });
});

describe('jumping', () => {
  it('rises about 90 with jump held and lands again', () => {
    const p = standing(open, 1000);
    expect(apexOf(p, open, { jump: true })).toBeCloseTo(90, 0);
    expect(p.y).toBe(FLOOR);
    expect(p.mode).toBe('ground');
  });

  it('carries a runner about 200 far', () => {
    const p = standing(open, 1000);
    run(p, open, { right: true }, { seconds: 0.3 });
    const from = p.x;
    step(p, open, { right: true, jump: true });
    run(p, open, { right: true, jump: true }, { until: () => p.mode === 'ground' });
    expect(p.x - from).toBeGreaterThan(190);
    expect(p.x - from).toBeLessThan(215);
  });

  it('does not repeat while jump stays held', () => {
    const p = standing(open, 1000);
    run(p, open, { jump: true }, { seconds: 1 });
    expect(apexOf(p, open, { jump: true })).toBe(0);
  });

  it('fits a full jump under a corridor ceiling', () => {
    const world = terrain({ solids: [ground, { x: 0, y: FLOOR - CORRIDOR_H - 200, w: 4000, h: 200 }] });
    expect(apexOf(standing(world, 1000), world, { jump: true })).toBeCloseTo(90, 0);
  });

  it('stops at a low ceiling and falls back', () => {
    const world = terrain({ solids: [ground, { x: 0, y: 880, w: 4000, h: 10 }] });
    const p = standing(world, 1000);
    expect(apexOf(p, world, { jump: true })).toBe(FLOOR - 890 - PLAYER_H);
    expect(p.y).toBe(FLOOR);
  });

  it('is lower the earlier jump is released', () => {
    const heights = [1, 8, 60].map((steps) => {
      const p = standing(open, 1000);
      let top = p.y;
      const watch = () => (top = Math.min(top, p.y));
      run(p, open, { jump: true }, { seconds: steps * DT, watch });
      run(p, open, {}, { seconds: 1, watch });
      return FLOOR - top;
    });
    expect(heights[0]).toBeGreaterThan(8);
    expect(heights[1]).toBeGreaterThan(heights[0]! + 5);
    expect(heights[2]).toBeGreaterThan(heights[1]! + 5);
  });

  it('can be steered in the air', () => {
    const p = standing(open, 1000);
    step(p, open, { jump: true });
    run(p, open, { jump: true, right: true }, { until: () => p.mode === 'ground' });
    expect(p.x).toBeGreaterThan(1050);
  });

  const ledge = terrain({ solids: [{ x: 0, y: FLOOR, w: 1000, h: 100 }] });
  const leaveLedge = () => {
    const p = standing(ledge, 900);
    run(p, ledge, { right: true }, { until: () => p.mode === 'air' });
    return p;
  };

  it('still works just after leaving a ledge (coyote time)', () => {
    const early = leaveLedge();
    run(early, ledge, { right: true }, { seconds: 0.05 });
    step(early, ledge, { right: true, jump: true });
    expect(early.vy).toBeLessThan(0);

    const late = leaveLedge();
    run(late, ledge, { right: true }, { seconds: 0.12 });
    step(late, ledge, { right: true, jump: true });
    expect(late.vy).toBeGreaterThan(0);
  });

  it('does not allow a second jump in the air', () => {
    const p = standing(open, 1000);
    step(p, open, { jump: true });
    step(p, open);
    const { vy } = p;
    step(p, open, { jump: true });
    expect(p.vy).toBeGreaterThan(vy);
  });

  it('is remembered when pressed just before landing (jump buffer)', () => {
    const pressAbove = (height: number) => {
      const p = createPlayer(1000, FLOOR - 200);
      run(p, open, {}, { until: () => p.y > FLOOR - height });
      let jumped = false;
      run(p, open, { jump: true }, { seconds: 0.4, watch: () => (jumped ||= p.vy < 0) });
      return jumped;
    };
    expect(pressAbove(50)).toBe(true);
    expect(pressAbove(150)).toBe(false);
  });
});

describe('ducking', () => {
  it('lowers the body, stops walking and ends when Down is released', () => {
    const p = standing(open, 1000);
    run(p, open, { right: true }, { seconds: 0.5 });
    run(p, open, { right: true, down: true }, { seconds: 0.2 });
    expect(p.ducking).toBe(true);
    expect(p.vx).toBe(0);
    step(p, open, { right: true });
    expect(p.ducking).toBe(false);
    expect(p.vx).toBeGreaterThan(0);
  });

  it('cannot stand up or jump into a solid, but can walk out', () => {
    const world = terrain({ solids: [ground, { x: 990, y: 0, w: 60, h: FLOOR - DUCK_H - 2 }] });
    const p = createPlayer(1000, FLOOR);
    p.ducking = true;
    expect(apexOf(p, world, { jump: true })).toBe(0);
    expect(p.ducking).toBe(true);
    expect(canStand(p, world)).toBe(false);
    run(p, world, { right: true }, { seconds: 1 });
    expect(p.ducking).toBe(false);
    expect(p.x).toBeGreaterThan(1070);
  });
});

describe('platforms', () => {
  it('hold from above and let a jump through from below', () => {
    const world = terrain({ platforms: [{ x1: 900, x2: 1100, y: FLOOR - 40 }] });
    const p = standing(world, 1000);
    run(p, world, { jump: true }, { seconds: 1 });
    expect(p.y).toBe(FLOOR - 40);
    expect(p.mode).toBe('ground');
    run(p, world, { right: true }, { seconds: 1 });
    expect(p.y).toBe(FLOOR);
  });
});

describe('ladders between joined floors', () => {
  const LADDER_X = 1000;
  const [top, middle] = [FLOOR - 800, FLOOR - 400];
  const world = terrain({
    platforms: [top, middle].map((y) => ({ x1: 900, x2: 2000, y })),
    ladders: [{ x: LADDER_X, top, bottom: FLOOR }],
  });
  const climbing = (y: number) => climbingAt(world, LADDER_X, y);

  it('are grabbed within reach only, and centre the player', () => {
    const near = standing(world, LADDER_X - 25);
    step(near, world, { up: true });
    expect(near).toMatchObject({ mode: 'ladder', x: LADDER_X, vx: 0 });
    const far = standing(world, LADDER_X - 45);
    step(far, world, { up: true });
    expect(far.mode).toBe('ground');
  });

  it('are climbed at a steady speed, through platforms, and hold still without keys', () => {
    const p = climbing(FLOOR);
    const from = p.y;
    run(p, world, { up: true }, { seconds: 2 });
    expect(from - p.y).toBeCloseTo(480);
    const { y, phase } = p;
    run(p, world, {}, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ladder', y, phase });
  });

  it('end standing on the top floor', () => {
    const p = climbing(middle);
    run(p, world, { up: true }, { seconds: 3 });
    expect(p).toMatchObject({ mode: 'ground', x: LADDER_X, y: top });
  });

  it('are entered from above with Down and end standing on the ground', () => {
    const p = standing(world, LADDER_X, top);
    step(p, world, { down: true });
    expect(p).toMatchObject({ mode: 'ladder', ducking: false });
    run(p, world, { down: true }, { seconds: 6 });
    expect(p).toMatchObject({ mode: 'ground', y: FLOOR });
    step(p, world);
    step(p, world, { down: true });
    expect(p).toMatchObject({ mode: 'ground', ducking: true });
  });

  it('ignore left and right between floors', () => {
    const p = climbing(middle - 150);
    const { y } = p;
    run(p, world, { right: true }, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ladder', x: LADDER_X, y });
  });

  it.each([-20, 20])('let the player step off %i from a floor', (offset) => {
    const p = climbing(middle + offset);
    run(p, world, { right: true }, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ground', y: middle, facing: 1 });
    expect(p.x).toBeGreaterThan(LADDER_X + 100);
  });

  it.each([
    ['up', middle, top],
    ['down', top, middle],
  ] as const)('holding %s and right climbs away, then walks off at the next floor', (key, from, to) => {
    const p = standing(world, LADDER_X - 10, from);
    const keys = { [key]: true, right: true };
    step(p, world, keys);
    expect(p.mode).toBe('ladder');
    run(p, world, keys, { seconds: 2.5 });
    expect(p).toMatchObject({ mode: 'ground', y: to });
    expect(p.x).toBeGreaterThan(LADDER_X + 100);
  });
});

describe('ladders outside a house', () => {
  const world = buildHouse({ rows: 3, columns: 2 }).terrain;
  const attic = corridorFloor(0);
  const basement = corridorFloor(3);
  const [left, right] = world.ladders as [Ladder, Ladder];
  const sides = [
    ['left', left, { right: true }, { left: true }],
    ['right', right, { left: true }, { right: true }],
  ] as const;
  const landed = (p: Player) => ({ until: () => p.mode === 'ground' || p.mode === 'dead' });

  it('hold the player at the top, where there is no floor', () => {
    const p = climbingAt(world, left.x, attic + 100);
    run(p, world, { up: true }, { seconds: 2 });
    run(p, world, {}, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ladder', y: left.top });
  });

  it('cannot be left by walking at the height of an upper floor', () => {
    const p = climbingAt(world, left.x, corridorFloor(1));
    const { y } = p;
    run(p, world, { right: true }, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ladder', x: left.x, y });
  });

  it('are let go only by a jump with a direction', () => {
    const p = climbingAt(world, left.x, corridorFloor(1));
    run(p, world, { jump: true }, { seconds: 1 });
    expect(p.mode).toBe('ladder');
    step(p, world);
    run(p, world, { up: true, jump: true, left: true }, { seconds: 0.4 });
    expect(p.mode).toBe('air');
    expect(p.x).toBeLessThan(left.x - 60);
  });

  it.each(sides)('%s: a jump reaches the floor from 80 below it to 100 above it', (_side, ladder, inward) => {
    for (const c of [0, 1, 2]) {
      for (let offset = -100; offset <= 80; offset += 5) {
        const p = createPlayer(ladder.x, corridorFloor(c) + offset);
        p.mode = 'ladder';
        run(p, world, { ...inward, jump: true }, { seconds: 2, ...landed(p) });
        expect(p, `corridor ${c}, offset ${offset}`).toMatchObject({ mode: 'ground', y: corridorFloor(c) });
      }
    }
  });

  it.each(sides)('%s: a short tap of jump reaches the same floors', (_side, ladder, inward) => {
    for (const steps of [1, 3, 8, 20]) {
      for (let offset = -100; offset <= 80; offset += 5) {
        const p = createPlayer(ladder.x, corridorFloor(1) + offset);
        p.mode = 'ladder';
        run(p, world, { ...inward, jump: true }, { seconds: steps * DT });
        run(p, world, inward, { seconds: 2, ...landed(p) });
        expect(p, `${steps} steps, offset ${offset}`).toMatchObject({ mode: 'ground', y: corridorFloor(1) });
      }
    }
  });

  it.each(sides)('%s: a jump from the ledge with Up held grabs the ladder', (_side, ladder, _inward, outward) => {
    for (const c of [0, 1, 2]) {
      for (const fromEdge of [-15, 0, 20, 40]) {
        const edge = ladder.x === left.x ? 380 : 1540;
        const p = standing(world, edge + (ladder.x === left.x ? fromEdge : -fromEdge), corridorFloor(c));
        run(p, world, { ...outward, up: true, jump: true }, { seconds: 1, until: () => p.mode === 'ladder' });
        expect(p, `corridor ${c}, ${fromEdge} from the edge`).toMatchObject({ mode: 'ladder', x: ladder.x });
      }
    }
  });

  it('are out of reach for someone who just walks off the ledge without grabbing', () => {
    const p = standing(world, 420, corridorFloor(2));
    run(p, world, { left: true }, { until: () => p.y > corridorFloor(2) + 200 });
    expect(p.mode).toBe('air');
  });

  it('end standing on the ground', () => {
    const p = climbingAt(world, left.x, basement - 50);
    run(p, world, { down: true }, { seconds: 1 });
    expect(p).toMatchObject({ mode: 'ground', y: basement });
  });

  it('can be grabbed in mid-fall, which cancels the fall', () => {
    const p = createPlayer(left.x, attic - 1000);
    run(p, world, {}, { until: () => p.y > corridorFloor(2) });
    expect(p.mode).toBe('air');
    step(p, world, { up: true });
    expect(p).toMatchObject({ mode: 'ladder', vy: 0 });
    step(p, world);
    run(p, world, { jump: true, left: true }, landed(p));
    expect(p.deathCause).toBeNull();
  });
});

describe('gap and falls', () => {
  const house = buildHouse({ rows: 3, columns: 2 });
  const world = house.terrain;
  const tall = buildHouse({ rows: 5, columns: 2 }).terrain;
  const landed = (p: Player) => ({ until: () => p.mode === 'ground' || p.mode === 'dead' });

  it.each([850, 890, 930])('a running jump from x=%i clears the gap', (jumpAt) => {
    const p = standing(world, 600, corridorFloor(1));
    run(p, world, { right: true }, { until: () => p.x >= jumpAt });
    step(p, world, { right: true, jump: true });
    run(p, world, { right: true, jump: true }, landed(p));
    expect(p.y).toBe(corridorFloor(1));
    expect(p.x).toBeGreaterThan(988);
  });

  it('works from right to left too', () => {
    const p = standing(world, 1300, corridorFloor(1));
    run(p, world, { left: true }, { until: () => p.x <= 1030 });
    run(p, world, { left: true, jump: true }, { seconds: 0.7 });
    expect(p.y).toBe(corridorFloor(1));
    expect(p.x).toBeLessThan(932);
  });

  it('walking into the gap without jumping falls', () => {
    const p = standing(world, 600, corridorFloor(1));
    run(p, world, { right: true }, { until: () => p.y > corridorFloor(1) + 100 });
    expect(p.mode).toBe('air');
    expect(p.x).toBeLessThanOrEqual(988);
  });

  it.each([
    [1, corridorFloor(2)],
    [2, corridorFloor(1)],
  ])('a fall of %i storeys down the gap survives', (_storeys, from) => {
    const p = createPlayer(960, from);
    run(p, world, {}, landed(p));
    expect(p).toMatchObject({ mode: 'ground', y: corridorFloor(3), deathCause: null });
  });

  it('two storeys with a jump at the start survives', () => {
    const p = standing(world, 925, corridorFloor(1));
    step(p, world, { jump: true });
    run(p, world, { jump: true, right: true }, { until: () => p.x >= 940 });
    run(p, world, { jump: true, left: true }, { until: () => p.vx <= 0 });
    run(p, world, { jump: true }, { until: () => p.y > corridorFloor(1) + 300 });
    run(p, world, {}, landed(p));
    expect(p).toMatchObject({ mode: 'ground', y: corridorFloor(3), deathCause: null });
  });

  it('three storeys kills, and a dead player ignores input', () => {
    const p = createPlayer(960, corridorFloor(0));
    run(p, world, {}, landed(p));
    expect(p).toMatchObject({ mode: 'dead', y: corridorFloor(3), deathCause: 'fall' });
    const dead = { ...p };
    run(p, world, { right: true, jump: true }, { seconds: 1 });
    expect(p).toEqual(dead);
  });

  it('a player killed in mid-air falls to the floor, whatever is pressed', () => {
    const p = { ...createPlayer(960, corridorFloor(2) + 10), mode: 'dead' as const };
    run(p, world, { right: true, up: true, jump: true }, { seconds: 1 });
    expect(p).toMatchObject({ x: 960, y: corridorFloor(3), mode: 'dead', deathCause: null, vy: 0 });
  });

  it('the gap can be escaped by steering onto a block at full fall speed', () => {
    const p = createPlayer(960, corridorFloor(0));
    run(p, tall, {}, { until: () => p.y > corridorFloor(1) + 20 });
    run(p, tall, { left: true }, landed(p));
    expect(p).toMatchObject({ mode: 'ground', y: corridorFloor(2), deathCause: null });

    const fast = createPlayer(960, corridorFloor(3) + 20);
    fast.vy = MAX_FALL_SPEED;
    run(fast, tall, { right: true }, landed(fast));
    expect(fast.y).toBe(corridorFloor(4));
  });

  it('walking off the outside falls to the ground, from the attic fatally', () => {
    for (const [corridor, mode] of [[2, 'ground'], [0, 'dead']] as const) {
      const p = standing(world, 420, corridorFloor(corridor));
      run(p, world, { left: true }, { until: () => p.mode === 'air' });
      expect(p.x).toBeLessThanOrEqual(360);
      run(p, world, { left: true }, landed(p));
      expect(p).toMatchObject({ mode, y: corridorFloor(3) });
    }
  });

  it('keeps the player inside the world', () => {
    const p = standing(world, 200, corridorFloor(3));
    run(p, world, { left: true }, { seconds: 2 });
    expect(p.x).toBe(40);
    run(p, world, { right: true }, { seconds: 10 });
    expect(p.x).toBe(1880);
  });

  it('caps the fall speed and never tunnels through a thin floor', () => {
    const thin = terrain({ solids: [{ x: 0, y: FLOOR, w: 4000, h: 1 }] });
    for (let offset = 0; offset < 10; offset++) {
      const p = createPlayer(1000, FLOOR - 5 * STOREY + offset);
      let fastest = 0;
      run(p, thin, {}, { ...landed(p), watch: () => (fastest = Math.max(fastest, p.vy)) });
      expect(p.y).toBe(FLOOR);
      expect(fastest).toBeLessThanOrEqual(MAX_FALL_SPEED);
    }
  });
});
