import { describe, expect, it } from 'vitest';
import { DT, SIM_HZ } from '../src/sim/constants';
import { PROTECTION_SECONDS, RESPAWN_SECONDS } from '../src/sim/life';
import { PLAYER_H, PLAYER_HALF_W, WALK_SPEED } from '../src/sim/player';
import { createRng } from '../src/sim/rng';
import { CROC_H, CROC_LENGTH, CROC_SPEED, createCrocodile, JAWS_W, TURN_SECONDS, type Crocodile } from '../src/sim/sewer/crocodile';
import { COLUMN_W, SEWER_SLAB_H, TIER_H, tierFloor } from '../src/sim/sewer/layout';
import { createSewer, stepSewer, type SewerState } from '../src/sim/sewer/step';
import { noInput, type Input } from '../src/sim/types';
import { columnX, run, standAt, types } from './sewer';

/** From the tip of the jaws to the player's nearer side, when he is in front of it. */
const gap = ({ player }: SewerState, croc: Crocodile) => croc.facing * (player.x - noseX(croc)) - PLAYER_HALF_W;
const noseX = ({ x, facing }: Crocodile) => x + (facing * JAWS_W) / 2;
const tailX = (croc: Crocodile) => noseX(croc) - croc.facing * CROC_LENGTH;

/** One crocodile, the tip of its jaws at `nose`, that turns only at the closed ends unless told otherwise. */
function add(state: SewerState, tier: number, nose: number, facing: 1 | -1, changes: Partial<Crocodile> = {}): Crocodile {
  const croc = { ...createCrocodile(nose - (facing * JAWS_W) / 2, tier, facing, [0, state.layout.width], Infinity), ...changes };
  state.crocodiles = [croc];
  return croc;
}

/** Someone who stands far away from everything that matters. */
const alone = () => standAt(1, 0);

it('is 170 long and 44 high, walks at 110, and has jaws of 55', () => {
  expect([CROC_LENGTH, CROC_H, CROC_SPEED, JAWS_W, TURN_SECONDS]).toEqual([170, 44, 110, 55, 0.5]);
});

describe('on its way', () => {
  it('walks through walls, but not through the ends of the sewer', () => {
    const state = alone();
    const croc = add(state, 1, 5 * COLUMN_W, 1);
    const { x } = croc;
    run(state, {}, 2);
    expect(croc.x - x).toBeCloseTo(2 * CROC_SPEED);
    let [min, max] = [Infinity, -Infinity];
    run(state, {}, 60, () => {
      min = Math.min(min, noseX(croc), tailX(croc));
      max = Math.max(max, noseX(croc), tailX(croc));
      croc.turnIn = Infinity;
      return false;
    });
    // All of it stays inside, and it uses the whole tier.
    expect(min).toBeGreaterThanOrEqual(0);
    expect(min).toBeLessThan(2);
    expect(max).toBeLessThanOrEqual(state.layout.width);
    expect(max).toBeGreaterThan(state.layout.width - 2);
    expect(croc.y).toBe(tierFloor(1));
  });

  it('turns after 5 to 9 s, for which it stands still for half a second', () => {
    const waits = Array.from({ length: 30 }, (_, seed) => {
      const state = alone();
      const croc = add(state, 3, 700, -1, { turnIn: 0 });
      const rng = createRng(seed);
      run(state, {}, DT, undefined, rng);
      const { x } = croc;
      run(state, {}, TURN_SECONDS - 2 * DT, undefined, rng);
      expect(croc).toMatchObject({ x, facing: -1, mode: 'turning' });
      run(state, {}, 3 * DT, undefined, rng);
      expect(croc).toMatchObject({ facing: 1, mode: 'walking' });
      let steps = 0;
      run(state, {}, 10, () => croc.mode === 'turning' || (steps++, false), rng);
      return steps / SIM_HZ;
    });
    expect(Math.min(...waits)).toBeGreaterThan(4.9);
    expect(Math.min(...waits)).toBeLessThan(5.6);
    expect(Math.max(...waits)).toBeLessThan(9.1);
    expect(Math.max(...waits)).toBeGreaterThan(8.4);
  });

  it('turns at the ends of its beat', () => {
    const state = alone();
    const croc = add(state, 3, 1300, 1, { beat: [1000, 1400] });
    const xs: number[] = [];
    run(state, {}, 20, () => (xs.push(croc.x), false));
    expect(Math.min(...xs)).toBeCloseTo(1000, -1);
    expect(Math.max(...xs)).toBeCloseTo(1400, -1);
  });

  it.each(['its time', 'the end of its beat'])('does not turn at %s within 260 of the player, but walks on until he is farther away', (why) => {
    const state = standAt(6, 2);
    const croc = add(state, 3, state.player.x - 230, 1, why === 'its time' ? { turnIn: 0 } : { beat: [0, state.player.x - 270] });
    let nearest = Infinity;
    run(state, {}, 8, () => (croc.mode === 'turning' && (nearest = Math.min(nearest, Math.abs(croc.x - state.player.x))), croc.facing < 0));
    expect(croc.facing).toBe(-1);
    expect(nearest).toBeGreaterThan(260);
    expect(nearest).toBeLessThan(265);
    expect(croc.x).toBeGreaterThan(state.player.x);
  });

  it('never moves its jaws faster than it walks, not even when it turns: only the body swings round', () => {
    const state = alone();
    const croc = add(state, 3, 600, -1, { turnIn: 1 });
    const rng = createRng(4);
    let turns = 0;
    for (let i = 0; i < 120 * SIM_HZ; i++) {
      const { x, facing } = croc;
      stepSewer(state, noInput, rng);
      expect(Math.abs(croc.x - x)).toBeLessThanOrEqual(CROC_SPEED * DT + 1e-9);
      if (croc.facing !== facing) turns++;
    }
    expect(turns).toBeGreaterThan(10);
  });
});

describe('its jaws', () => {
  it('kill someone who stands in their way as soon as they arrive', () => {
    for (const facing of [1, -1] as const) {
      const state = standAt(6, 3);
      const croc = add(state, 3, state.player.x - facing * 200, facing);
      const events = run(state, {}, 5, () => state.player.mode === 'dead');
      expect(events).toContainEqual({ type: 'died', cause: 'croc' });
      expect(gap(state, croc)).toBeLessThan(0);
      expect(gap(state, croc)).toBeGreaterThan(-1);
    }
  });

  it('kill someone who comes down on them, or walks into them from behind', () => {
    const above = standAt(6, 3);
    add(above, 3, above.player.x + 30, 1);
    Object.assign(above.player, { y: tierFloor(3) - 80, mode: 'air' });
    expect(run(above, {}, 1)).toContainEqual({ type: 'died', cause: 'croc' });

    const behind = standAt(6, 3);
    add(behind, 3, behind.player.x + 150, 1);
    expect(run(behind, { right: true }, 2)).toContainEqual({ type: 'died', cause: 'croc' });
  });

  it('cannot get at anyone above them', () => {
    const state = standAt(6, 3);
    const croc = add(state, 3, state.player.x + 27, 1);
    Object.assign(state.player, { y: tierFloor(3) - CROC_H - 30, vy: -200, mode: 'air' });
    run(state, {}, 0.1);
    expect(state.player.mode).toBe('air');
    expect(gap(state, croc)).toBeLessThan(0);
  });

  it('spare a protected player', () => {
    const state = standAt(6, 3);
    add(state, 3, state.player.x + 27, 1);
    state.protectedFor = 1;
    expect(types(run(state, {}, 0.9))).toEqual([]);
  });

  it('get someone on a ladder only at the height of their floor', () => {
    // Column 4: from tier 0 over tier 1 to tier 2.
    const x = columnX(4);
    const bitten = (y: number) => {
      const state = standAt(4, 0);
      Object.assign(state.player, { mode: 'ladder', y });
      const croc = add(state, 1, x + 27, 1);
      run(state, {}, DT);
      expect(croc.y).toBe(tierFloor(1));
      return state.player.mode === 'dead';
    };
    const floor = tierFloor(1);
    expect(bitten(floor)).toBe(true);
    expect(bitten(floor - 35)).toBe(true);
    expect(bitten(floor - 37)).toBe(false);
    // His head is up there already, his feet are not.
    expect(bitten(floor + 1)).toBe(false);
    expect(bitten(floor + PLAYER_H)).toBe(false);
  });
});

describe('the rest of it', () => {
  it('is harmless to stand in and to walk through', () => {
    const state = standAt(6, 3);
    const croc = add(state, 3, state.player.x + JAWS_W + PLAYER_HALF_W + 1, 1);
    expect(types(run(state, {}, 3))).toEqual([]);
    expect(croc.facing * (tailX(croc) - state.player.x)).toBeGreaterThan(0);
  });

  /** At the closed end, where it has to turn with the player near; he stands so far behind its jaws. */
  function atTheEnd(behindJaws: number) {
    const state = standAt(6, 3);
    state.player.x = state.layout.width - CROC_LENGTH - PLAYER_HALF_W - behindJaws;
    const croc = add(state, 3, state.layout.width - 117, 1);
    return { state, croc };
  }

  it('is safe to stand behind, even when it turns: the jaws are then a body away', () => {
    for (let behindTail = 0; behindTail <= 150; behindTail += 10) {
      const { state, croc } = atTheEnd(CROC_LENGTH - JAWS_W + behindTail);
      expect(types(run(state, {}, 5, () => croc.facing < 0))).toEqual([]);
      expect(gap(state, croc)).toBeGreaterThanOrEqual(CROC_LENGTH - JAWS_W);
      expect(types(run(state, {}, 1))).toEqual([]);
      expect(types(run(state, {}, 5))).toContain('died');
    }
  });

  it('gives someone who stands in it half a second to leave when it turns', () => {
    for (let behindJaws = 3; behindJaws < CROC_LENGTH - JAWS_W; behindJaws += 10) {
      const { state, croc } = atTheEnd(behindJaws);
      expect(types(run(state, {}, 1, () => croc.mode === 'turning'))).toEqual([]);
      expect(types(run(state, {}, 0.4))).toEqual([]);
      expect(types(run(state, { left: true }, 2))).toEqual([]);
    }
  });
});

describe('its back', () => {
  /** Lets the player drop onto it so far in front of its tail. */
  function dropOnto(fromTail: number, keys: Partial<Input>) {
    const state = standAt(6, 3);
    const { x } = state.player;
    const croc = add(state, 3, x - fromTail + CROC_LENGTH, 1);
    Object.assign(state.player, { y: tierFloor(3) - CROC_H - 20, mode: 'air', jumpHeld: true });
    const events = run(state, keys, 1, () => state.player.vy < 0);
    return { state, croc, events };
  }
  const topOf = (state: SewerState) => {
    let top = Infinity;
    run(state, {}, 0.6, () => ((top = Math.min(top, state.player.y)), false));
    return tierFloor(3) - top;
  };

  it('is a springboard: a low one by itself, and with Space held one as high as a full jump', () => {
    for (const fromTail of [10, 50, 90]) {
      const low = dropOnto(fromTail, {});
      expect(low.events).toEqual([{ type: 'bounced', x: low.state.player.x, y: tierFloor(3) - CROC_H }]);
      expect(topOf(low.state)).toBeCloseTo(CROC_H + 15, -1);
      const high = dropOnto(fromTail, { jump: true });
      expect(types(high.events)).toEqual(['bounced']);
      // Letting go of Space afterwards changes nothing.
      expect(topOf(high.state)).toBeCloseTo(90, 0);
    }
  });

  it('makes it stop for half a second when he jumps off it, but not when he only bounces', () => {
    const { state, croc } = dropOnto(50, { jump: true });
    const { x } = croc;
    run(state, { right: true }, 0.45);
    expect(croc.x).toBe(x);
    run(state, { right: true }, 0.3);
    expect(croc.x).toBeGreaterThan(x + 10);
    expect(croc.facing).toBe(1);
    const low = dropOnto(50, {});
    const from = low.croc.x;
    run(low.state, {}, 0.5);
    expect(low.croc.x).toBeCloseTo(from + 0.5 * CROC_SPEED);
    // So it soon leaves someone behind who just stands there.
    run(low.state, {}, 1.5);
    expect(low.state.player.mode).toBe('ground');
  });

  it('ends where the jaws begin', () => {
    expect(types(dropOnto(CROC_LENGTH - JAWS_W + 10, {}).events)).toEqual(['died']);
    // Right at the border they have walked on by the time he is down, but they never bounce him.
    expect(types(dropOnto(CROC_LENGTH - JAWS_W, {}).events)).toEqual([]);
  });

  it('does not bounce someone who walks in it or jumps up through it', () => {
    const state = standAt(6, 3);
    add(state, 3, state.player.x + 100, 1);
    const events = run(state, { jump: true }, 0.3);
    expect(types(events)).toEqual([]);
    expect(state.player.y).toBeCloseTo(tierFloor(3) - 90, -1);
  });
});

/** Tier 0 has a solid ceiling, the others have slabs that can be jumped through. Both in runs of 4 columns or more. */
describe.each([0, 3])('jumps on tier %i', (tier) => {
  const LATEST = 3 * SIM_HZ;

  interface Attempt {
    /** Facing of the crocodile; the player always goes to the right. */
    facing: 1 | -1;
    /** Distance between the two when he takes off: of the tip of its jaws or of its tail, whichever he comes to first. */
    distance: number;
    speed: number;
    /** Keys from the take-off on. */
    keys: Partial<Input>;
  }

  /** Whether he ends up on the other side of the jaws, alive and on his feet. */
  function clears({ facing, distance, speed, keys }: Attempt): boolean {
    const state = standAt(4, tier);
    const { player } = state;
    player.vx = speed;
    const near = player.x + PLAYER_HALF_W + distance;
    const croc = add(state, tier, facing < 0 ? near : near + CROC_LENGTH, facing);
    const rng = createRng(1);
    for (let i = 0; i < LATEST; i++) {
      stepSewer(state, { ...noInput, ...keys }, rng);
      expect(player.y - PLAYER_H).toBeGreaterThanOrEqual(tierFloor(tier) - TIER_H + SEWER_SLAB_H - 1e-6);
      if (player.mode === 'dead') return false;
      const past = facing < 0 ? player.x - PLAYER_HALF_W > tailX(croc) : gap(state, croc) > 0;
      if (past && player.mode === 'ground') return true;
    }
    return false;
  }

  /** The longest unbroken row of distances from which it works. */
  function windowOf(attempt: Omit<Attempt, 'distance'>) {
    let best = { from: 0, length: 0 };
    // From behind he may take off inside the body, too.
    const nearest = attempt.facing > 0 ? JAWS_W - CROC_LENGTH : 0;
    let from = nearest;
    for (let distance = nearest; distance <= 260; distance++) {
      if (!clears({ ...attempt, distance })) from = distance + 1;
      else if (distance - from + 1 > best.length) best = { from, length: distance - from + 1 };
    }
    return best;
  }

  it('head-on with a run clear the jaws from a comfortable range', () => {
    const found = windowOf({ facing: -1, speed: WALK_SPEED, keys: { right: true, jump: true } });
    expect(found.length / (WALK_SPEED + CROC_SPEED)).toBeGreaterThan(0.28);
    const standing = windowOf({ facing: -1, speed: 0, keys: { right: true, jump: true } });
    // Until he takes off, only the crocodile moves.
    expect(standing.length / CROC_SPEED).toBeGreaterThan(1);
  });

  it('straight up do not', () => {
    expect(windowOf({ facing: -1, speed: 0, keys: { jump: true } }).length).toBe(0);
  });

  it('from behind vault the jaws off the back with Space held, and never without', () => {
    const found = windowOf({ facing: 1, speed: WALK_SPEED, keys: { right: true, jump: true } });
    expect(found.length / (WALK_SPEED - CROC_SPEED)).toBeGreaterThan(0.25);
  });
});

describe('a return to life', () => {
  /** Bitten where he stands, and back again. */
  function bitten() {
    const state = standAt(6, 3);
    const croc = add(state, 3, state.player.x + 130, -1);
    run(state, {}, 0.1);
    expect(types(run(state, {}, 3, () => state.player.mode === 'dead'))).toEqual(['died']);
    return { state, croc };
  }

  it('is right behind the jaws that bit him, which walk on', () => {
    const { state } = bitten();
    expect(types(run(state, {}, RESPAWN_SECONDS + 0.1))).toEqual(['respawned']);
    expect(types(run(state, {}, 10))).toEqual([]);
  });

  it.each(['left', 'right'] as const)('leaves time to get away to the %s even with the jaws on the spot', (dir) => {
    const { state, croc } = bitten();
    run(state, {}, RESPAWN_SECONDS - 0.05);
    Object.assign(croc, { x: state.safe.x, mode: 'turning', timer: TURN_SECONDS });
    run(state, {}, 0.1);
    expect(state.protectedFor).toBeGreaterThan(PROTECTION_SECONDS - 0.1);
    // He needs a second to come round.
    expect(types(run(state, {}, 1))).toEqual([]);
    run(state, { [dir]: true }, 1);
    expect(state.protectedFor).toBeLessThan(0.05);
    expect(Math.abs(state.player.x - croc.x)).toBeGreaterThan(JAWS_W / 2 + PLAYER_HALF_W + 50);
    // He is faster than it is, whether it has turned after him or not.
    expect(types(run(state, { [dir]: true }, 2))).toEqual([]);
  });
});

it('two of them, from both sides, can be escaped by a jump over either', () => {
  for (const dir of ['left', 'right'] as const) {
    const state = standAt(5, 3);
    const { x } = state.player;
    const west = add(state, 3, x - 330, 1);
    const east = add(state, 3, x + 330, -1);
    state.crocodiles = [west, east];
    const target = dir === 'left' ? west : east;
    const events = [
      ...run(state, { [dir]: true }, 2, () => gap(state, target) < 110),
      ...run(state, { [dir]: true, jump: true }, 1.5),
    ];
    expect(types(events)).not.toContain('died');
  }
});

describe.each([[1, 2, 2], [2, 4, 3], [4, 5, 4], [5, 7, 5], [10, 12, 8]])('the crocodiles from house %i to house %i', (from, to, count) => {
  const all = Array.from({ length: 200 }, (_, seed) => ({ seed, ...createSewer(from, to, createRng(seed), count, from > 1) }));
  const failing = (isWrong: (one: (typeof all)[number]) => boolean) => all.filter(isWrong).map((one) => one.seed);

  it('are as many as wanted, in the sewer and at least 700 from the start', () => {
    expect(failing(({ crocodiles }) => crocodiles.length !== count)).toEqual([]);
    const ends = (croc: Crocodile) => [noseX(croc), tailX(croc)];
    expect(failing(({ crocodiles, layout }) => crocodiles.flatMap(ends).some((x) => x < layout.start.x + 700 || x > layout.width))).toEqual([]);
  });

  it('are spread over the tiers, and never share a place: two on one tier cannot close in on anyone', () => {
    const tiers = ({ crocodiles }: SewerState) => new Set(crocodiles.map((c) => c.y)).size;
    expect(failing((one) => tiers(one) !== Math.min(count, 4))).toEqual([]);
    const apart = ({ beat: a }: Crocodile, { beat: b }: Crocodile) => Math.max(a[0], b[0]) - Math.min(a[1], b[1]);
    expect(
      failing(({ crocodiles }) => crocodiles.some((a, i) => crocodiles.some((b, j) => i < j && a.y === b.y && apart(a, b) < 1000))),
    ).toEqual([]);
  });

  it('are somewhere else in every sewer, but always the same for one seed', () => {
    expect(new Set(all.map((one) => one.crocodiles[0]!.x)).size).toBeGreaterThan(190);
    expect(new Set(all.map((one) => one.crocodiles[0]!.y)).size).toBe(4);
    expect(new Set(all.map((one) => one.crocodiles[0]!.facing)).size).toBe(2);
    expect(createSewer(from, to, createRng(7), count)).toEqual(createSewer(from, to, createRng(7), count));
    // The maze does not depend on them.
    expect(createSewer(from, to, createRng(7), 0).layout).toEqual(createSewer(from, to, createRng(7), count).layout);
  });
});
