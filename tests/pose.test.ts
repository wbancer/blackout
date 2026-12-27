import { describe, expect, it } from 'vitest';
import { ARM, BLEND_SECONDS, bend, BOOT, createPoser, HEAD_TOP, IDLE_SECONDS, LEG, shoulderOf, type Figure, type Pose } from '../src/render/actors/pose';
import { createPlayer, DUCK_H, PLAYER_H, type Player } from '../src/sim/player';

const FRAME = 1 / 60;
const standing = (changes: Partial<Player> = {}): Player => ({ ...createPlayer(500, 1000), mode: 'ground', ...changes });

/** What is seen after so many seconds in the same state. */
function after(player: Player, seconds: number, wiring = false, poser = createPoser()): Figure {
  let figure = poser.update(player, 0, wiring);
  for (let t = FRAME; t < seconds + FRAME / 2; t += FRAME) figure = poser.update(player, FRAME, wiring);
  return figure;
}

/** The figures of somebody who walks to the right for so many units. */
function walk(units: number, changes: Partial<Player> = {}, wiring = false) {
  const poser = createPoser();
  const at = (phase: number) => standing({ x: 500 + phase, vx: 300, phase, ...changes });
  after(at(0), 0.2, wiring, poser);
  return Array.from({ length: units }, (_, phase) => ({ phase, pose: poser.update(at(phase), 1 / 300, wiring).pose }));
}

const top = (pose: Pose) => pose.head.y + HEAD_TOP;
const lowest = ({ feet }: Pose) => Math.max(...feet.map((f) => f.y));

describe('the electrician', () => {
  it('stands with both feet on the floor, and is as high as his hitbox', () => {
    for (const seconds of [0.2, 1, 2.3]) {
      const { pose } = after(standing(), seconds);
      expect(pose.feet.map((f) => f.y)).toEqual([0, 0]);
      expect(Math.abs(top(pose) + PLAYER_H)).toBeLessThanOrEqual(1.5);
    }
  });

  it('is as high as his hitbox when he walks and when he ducks', () => {
    for (const { pose } of [...walk(200), ...walk(200, {}, true)]) {
      expect(top(pose)).toBeGreaterThanOrEqual(-PLAYER_H - 1);
      expect(top(pose)).toBeLessThanOrEqual(-PLAYER_H + 4);
      expect(lowest(pose)).toBeLessThanOrEqual(0);
      expect(lowest(pose)).toBeGreaterThan(-6);
    }
    const ducked = after(standing({ ducking: true }), 0.2).pose;
    expect(Math.abs(top(ducked) + DUCK_H)).toBeLessThanOrEqual(1);
    expect(lowest(ducked)).toBe(0);
  });

  it('does not slide: a foot on the floor stays where it is until it is lifted', () => {
    const steps = walk(400);
    for (const side of [0, 1] as const) {
      let onFloor = 0;
      steps.slice(1).forEach(({ phase, pose }, i) => {
        const [before, now] = [steps[i]!.pose.feet[side], pose.feet[side]];
        if (before.y !== 0 || now.y !== 0) return;
        onFloor++;
        expect(now.x + phase).toBeCloseTo(before.x + steps[i]!.phase, 6);
      });
      expect(onFloor).toBeGreaterThan(80);
    }
  });

  it('climbs hand over hand: one always holds on, and that one does not slip, up or down', () => {
    for (const dir of [-1, 1]) {
      const poser = createPoser();
      after(standing({ mode: 'ladder' }), 0.2, false, poser);
      const steps = Array.from({ length: 200 }, (_, i) => {
        const y = 1000 + dir * i;
        return { y, hands: poser.update(standing({ mode: 'ladder', y }), 1 / 240, false).pose.hands };
      });
      steps.slice(1).forEach(({ y, hands }, i) => {
        const slips = hands.map((hand, side) => Math.abs(hand.y + y - steps[i]!.hands[side]!.y - steps[i]!.y));
        expect(Math.min(...slips)).toBeLessThan(1e-6);
      });
    }
  });

  const POSES: [string, () => Pose[]][] = [
    ['standing', () => [after(standing(), 1).pose]],
    ['idle', () => Array.from({ length: 40 }, (_, i) => after(standing(), IDLE_SECONDS + i / 5).pose)],
    ['walking', () => walk(100).map((s) => s.pose)],
    ['laying cable', () => walk(100, {}, true).map((s) => s.pose)],
    ['ducking', () => [after(standing({ ducking: true }), 1).pose, ...walk(100, { ducking: true }).map((s) => s.pose)]],
    ['in the air', () => [-530, -200, 0, 200, 900].map((vy) => after(standing({ mode: 'air', vy }), 0.2).pose)],
    ['climbing', () => [0, 9, 20, 31, 40].map((y) => after(standing({ mode: 'ladder', y }), 0.2).pose)],
  ];

  it.each(POSES)('%s: is not wider than his hitbox, apart from hands, elbows and cap', (_name, poses) => {
    for (const pose of poses()) {
      const knees = pose.feet.map((foot, side) => bend(pose.hip, { x: foot.x, y: foot.y - BOOT.ankle }, LEG, pose.knees[side]!));
      const edges = [pose.hip.x - 11, pose.hip.x + 11, pose.neck.x - 10, pose.neck.x + 10, pose.head.x - 12, pose.head.x + 12];
      const feet = pose.feet.flatMap((f) => [f.x - BOOT.heel, f.x + BOOT.toe]);
      for (const x of [...edges, ...feet, ...knees.map((k) => k.x)]) expect(Math.abs(x)).toBeLessThanOrEqual(22);
    }
  });

  it('bends his limbs and never tears them', () => {
    for (const length of [5, 15, 25]) {
      const elbow = bend({ x: 0, y: 0 }, { x: 0, y: length }, ARM, 1);
      expect(Math.hypot(elbow.x, elbow.y)).toBeCloseTo(Math.hypot(elbow.x, length - elbow.y));
      expect(Math.hypot(elbow.x, elbow.y)).toBeCloseTo(ARM);
      expect(elbow.x).toBeGreaterThan(0);
    }
    // Out of reach, the limb is straight.
    expect(bend({ x: 0, y: 0 }, { x: 0, y: 40 }, ARM, 1)).toEqual({ x: 0, y: 20 });
  });

  it('has his hand at the cable while he lays it, standing or walking', () => {
    for (const pose of [after(standing(), 0.5, true).pose, ...walk(100, {}, true).map((s) => s.pose)]) {
      const hand = pose.hands[1];
      expect(hand.y).toBeLessThan(-PLAYER_H);
      expect(Math.hypot(hand.x - shoulderOf(pose).x, hand.y - shoulderOf(pose).y)).toBeLessThan(2 * ARM * 1.45);
    }
  });

  it('puts his arms up as he comes down, and stretches as he goes up', () => {
    const up = after(standing({ mode: 'air', vy: -500 }), 0.2).pose;
    const down = after(standing({ mode: 'air', vy: 500 }), 0.2).pose;
    for (const hand of down.hands) expect(hand.y).toBeLessThan(top(down) + 8);
    expect(Math.max(...up.hands.map((h) => h.y))).toBeGreaterThan(-45);
  });

  it('bends his knees when he lands, for a moment', () => {
    const poser = createPoser();
    after(standing({ mode: 'air', vy: 550 }), 0.3, false, poser);
    const heights = Array.from({ length: 30 }, () => top(poser.update(standing(), FRAME, false).pose));
    expect(Math.max(...heights)).toBeGreaterThan(-PLAYER_H + 4);
    for (const y of heights.slice(Math.ceil(0.2 / FRAME))) expect(y).toBeLessThan(-PLAYER_H + 1.5);
  });

  it('does something after a while of standing about, and stops at once when he is needed', () => {
    const still = after(standing(), IDLE_SECONDS - 0.1);
    expect(still.pose.look).toBe(1);
    const looks = Array.from({ length: 90 }, (_, i) => after(standing(), IDLE_SECONDS + i / 10).pose);
    expect(Math.min(...looks.map((p) => p.look))).toBeLessThan(-0.5);
    // Scratching his cap.
    expect(Math.min(...looks.map((p) => p.hands[1].y))).toBeLessThan(-70);
  });
});

describe('changes of pose', () => {
  const STATES: [string, Player, boolean][] = [
    ['standing', standing(), false],
    ['ducking', standing({ ducking: true }), false],
    ['laying cable', standing(), true],
    ['climbing', standing({ mode: 'ladder' }), false],
    ['falling', standing({ mode: 'air', vy: 400 }), false],
    ['carried', standing({ mode: 'carried' }), false],
    ['dead', standing({ mode: 'dead', deathCause: 'fall' }), false],
  ];
  const numbers = (pose: Pose): number[] => {
    const flat = (v: unknown): number[] => (typeof v === 'number' ? [v] : Object.values(v as object).flatMap(flat));
    return flat(pose);
  };
  const distance = (a: Pose, b: Pose) => Math.max(...numbers(a).map((v, i) => Math.abs(v - numbers(b)[i]!)));

  it('are as quick as the controls need them', () => {
    expect(BLEND_SECONDS).toBeLessThanOrEqual(0.08);
  });

  it.each(STATES)('%s: is reached smoothly, and within that time', (name, player, wiring) => {
    for (const [other, from, wired] of STATES) {
      if (other === name) continue;
      const poser = createPoser();
      const start = after(from, 0.5, wired, poser).pose;
      const goal = after(player, BLEND_SECONDS, wiring).pose;
      const first = poser.update(player, 1 / 240, wiring).pose;
      expect(distance(first, start)).toBeLessThan(0.35 * distance(goal, start) + 2);
      let pose = first;
      for (let t = 1 / 240; t < BLEND_SECONDS; t += 1 / 240) pose = poser.update(player, 1 / 240, wiring).pose;
      // Landing takes a bit longer, but only bends his knees.
      if (other !== 'falling') expect(distance(pose, goal)).toBeLessThan(1.5);
    }
  });

  it('turning the screw takes his hand to the socket, and is over soon', () => {
    for (const [side, isThere] of [['down', (y: number) => y > -40], ['up', (y: number) => y < -PLAYER_H]] as const) {
      const poser = createPoser();
      after(standing(), 0.3, true, poser);
      poser.connect(side);
      const figures = Array.from({ length: 40 }, () => poser.update(standing(), FRAME, true));
      const there = figures.filter((f) => f.tool === 'driver');
      expect(there.some((f) => isThere(f.pose.hands[1].y))).toBe(true);
      expect(new Set(there.map((f) => f.twist)).size).toBeGreaterThan(5);
      expect(figures.at(-1)!.tool).toBe('roller');
    }
  });
});
