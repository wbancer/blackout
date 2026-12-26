import { expect, it } from 'vitest';
import { DT, SIM_HZ } from '../src/sim/constants';
import { createLife, isRespawnDue, kill, PROTECTION_SECONDS, rememberSafe, RESPAWN_SECONDS, stepRespawn } from '../src/sim/life';
import { createPlayer } from '../src/sim/player';

const terrain = { solids: [], platforms: [{ x1: 0, x2: 500, y: 100 }], ladders: [] };
const start = () => ({ ...createLife({ x: 200, y: 100 }), layout: { terrain } });

it('begins alive at the start, which is safe', () => {
  expect(start()).toMatchObject({ player: { x: 200, y: 100 }, safe: { x: 200, y: 100 }, respawnIn: 0, protectedFor: 0 });
});

it.each(['fall', 'water', 'battery'] as const)('kills once, and under protection only by a %s', (cause) => {
  const life = start();
  life.protectedFor = 1;
  expect(kill(life, 'spider')).toEqual([]);
  expect(kill(life, cause)).toEqual([{ type: 'died', cause }]);
  expect(life).toMatchObject({ player: { mode: 'dead', deathCause: cause }, respawnIn: RESPAWN_SECONDS, protectedFor: 0 });
  expect(kill(life, cause)).toEqual([]);
});

it('brings him back to the last safe spot after a pause, protected for a while', () => {
  const life = start();
  kill(life, 'spark');
  life.safe = { x: 300, y: 100 };
  let steps = 1;
  for (; !isRespawnDue(life); steps++) expect(stepRespawn(life)).toBe(false);
  expect(steps).toBeCloseTo(RESPAWN_SECONDS * SIM_HZ, -1);
  expect(stepRespawn(life)).toBe(true);
  expect(life).toMatchObject({ player: { mode: 'air', x: 300, y: 100 }, protectedFor: PROTECTION_SECONDS });
  expect(life.respawnIn).toBeLessThan(DT);
});

it('remembers only spots with floor on both sides, where he stands', () => {
  const life = start();
  const at = (x: number, mode: 'ground' | 'air') => {
    life.player = { ...createPlayer(x, 100), mode };
    rememberSafe(life);
    return life.safe.x;
  };
  expect(at(300, 'ground')).toBe(300);
  expect(at(350, 'air')).toBe(300);
  expect(at(480, 'ground')).toBe(300);
});
