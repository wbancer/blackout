import { chance, createRng, int, range, type Rng } from '../sim/rng';
import { SEWER_SLAB_H, TIER_H, tierFloor, TIERS, type SewerLayout } from '../sim/sewer/layout';

// Where the scenery of a sewer stands. All of it follows from the building number and from the ladders,
// and nothing from the walls, as it would give them away.

/** 'arch' leads into the dark, 'grate' has bars in front, 'bricked' is closed for good. */
export const ARCHES = ['arch', 'grate', 'bricked'] as const;
export type FixtureKind = (typeof ARCHES)[number] | 'outlet' | 'streak' | 'moss' | 'pipe' | 'cable' | 'roots' | 'drain' | 'warning';

export interface Fixture {
  kind: FixtureKind;
  tier: number;
  /** Its middle. */
  x: number;
  w: number;
  /** On the back wall, or hanging from the ceiling in front of it. */
  zone: 'wall' | 'ceiling';
  /** For the small irregularities. */
  seed: number;
}

/** To the right of the ladder to a house there is a sign: nothing else stands there. */
export const SIGN_ROOM = 250;
/** Free space beside the middle of a ladder. */
const LADDER_ROOM = 34;
const BETWEEN = 12;
/** An arch keeps so far away from those on the tier above. */
const OUT_OF_STEP = 170;

const WIDTH: Record<FixtureKind, readonly [number, number]> = {
  arch: [132, 132],
  grate: [106, 106],
  bricked: [106, 106],
  outlet: [46, 46],
  streak: [34, 80],
  moss: [80, 170],
  pipe: [300, 760],
  cable: [130, 260],
  roots: [70, 150],
  drain: [92, 92],
  warning: [56, 56],
};

/** What there is on each tier, from the street down to the water, and how far apart it is. */
const TIERS_PLAN: { wall: readonly FixtureKind[]; arches: readonly FixtureKind[]; archEvery: readonly [number, number]; ceiling: readonly FixtureKind[]; ceilingEvery: readonly [number, number] }[] = [
  { wall: ['streak', 'moss', 'streak', 'outlet'], arches: ['grate', 'bricked'], archEvery: [900, 1900], ceiling: ['roots', 'roots', 'cable'], ceilingEvery: [160, 620] },
  { wall: ['outlet', 'streak', 'moss'], arches: ['arch', 'bricked'], archEvery: [1000, 2100], ceiling: ['pipe', 'pipe', 'cable'], ceilingEvery: [120, 420] },
  { wall: ['streak', 'moss', 'outlet', 'streak'], arches: ['arch', 'grate', 'arch'], archEvery: [560, 1200], ceiling: ['cable', 'pipe'], ceilingEvery: [420, 1300] },
  { wall: ['moss', 'streak', 'moss', 'outlet'], arches: ['bricked', 'grate'], archEvery: [1100, 2300], ceiling: ['pipe', 'roots', 'cable'], ceilingEvery: [260, 900] },
  { wall: ['moss', 'streak', 'moss'], arches: ['drain'], archEvery: [520, 1100], ceiling: ['roots'], ceilingEvery: [500, 1400] },
];

export function tunnelPlan({ width, houses, goal, crossing, terrain: { ladders } }: SewerLayout): Fixture[] {
  const rng = createRng(100 * goal.number + 7);
  const plan: Fixture[] = [];
  const isArch = (f: Fixture) => (ARCHES as readonly FixtureKind[]).includes(f.kind);

  const isFree = (f: Fixture) => {
    const [left, right] = [f.x - f.w / 2, f.x + f.w / 2];
    if (left < 0 || right > width) return false;
    const [floor, ceiling] = [tierFloor(f.tier), tierFloor(f.tier) - TIER_H + SEWER_SLAB_H];
    if (f.zone === 'wall') {
      if (ladders.some((l) => l.top < floor && l.bottom > ceiling && Math.abs(l.x - f.x) < f.w / 2 + LADDER_ROOM)) return false;
      if (f.tier === 0 && houses.some((h) => right > h.x && left < h.x + SIGN_ROOM)) return false;
      if (isArch(f) && plan.some((o) => isArch(o) && o.tier === f.tier - 1 && Math.abs(o.x - f.x) < OUT_OF_STEP)) return false;
    }
    return plan.every((o) => o.tier !== f.tier || o.zone !== f.zone || Math.abs(o.x - f.x) >= (o.w + f.w) / 2 + BETWEEN);
  };
  /** Puts it there, or a little farther on if something is in the way. Returns where. */
  const put = (kind: FixtureKind, tier: number, zone: Fixture['zone'], from: number): number => {
    const fixture = { kind, tier, zone, w: Math.round(range(rng, ...WIDTH[kind])), seed: int(rng, 0, 1e6), x: Math.round(from) };
    for (let tries = 0; tries < 12; tries++, fixture.x += 40) {
      if (!isFree(fixture)) continue;
      plan.push(fixture);
      break;
    }
    return fixture.x;
  };

  if (crossing) for (const [x, side] of [[crossing[0], -1], [crossing[1], 1]] as const) plan.push({ kind: 'warning', tier: TIERS, zone: 'wall', x: x + side * 69, w: WIDTH.warning[0], seed: 0 });
  TIERS_PLAN.forEach(({ wall, arches, archEvery, ceiling, ceilingEvery }, tier) => {
    along(rng, width, archEvery, (x, i) => put(arches[i % arches.length]!, tier, 'wall', x));
    along(rng, width, [130, 520], (x, i) => put(wall[i % wall.length]!, tier, 'wall', x));
    along(rng, width, ceilingEvery, (x, i) => put(ceiling[i % ceiling.length]!, tier, 'ceiling', x + (chance(rng, 0.5) ? 60 : 0)));
  });
  return plan;
}

/** Calls `put` again and again on the way through the sewer, each time a random step on from where the last thing has come to stand. */
function along(rng: Rng, width: number, step: readonly [number, number], put: (x: number, i: number) => number) {
  let i = 0;
  for (let x = range(rng, 40, step[1]); x < width; x = put(x, i++) + range(rng, ...step));
}
