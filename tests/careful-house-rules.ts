import type { Bat } from '../src/sim/house/enemies/bat';
import type { Spark } from '../src/sim/house/enemies/spark';
import type { Vermin } from '../src/sim/house/enemies/vermin';
import { CABLE_H, corridorFloor, CORRIDOR_H, HATCH, MAINS_X } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import { WALK_SPEED } from '../src/sim/player';
import { floorsAt } from '../src/sim/terrain';
import type { Input } from '../src/sim/types';
import { isMainTaken, isOnThread, sparkAt, xNow, type Thing } from './careful-house-sight';
import { go, type Reaction, type Seen, type Senses } from './careful-senses';

/** Half of the space that a spider on its thread needs, the player's own included, and so far from it he waits. */
const THREAD_HALF_W = 65;
const WAIT_AT = 120;
/** How far a jump goes, and what has to be free beside it. */
const LEAP = 210;
const LEAP_MARGIN = 55;
/** No jump with a spark or a bat so near. */
const CLEAR = 450;
/** A rat that comes is jumped over from so far, and at the least from so near. */
const RAT_LEAP = [70, 150] as const;
/** To land on a caterpillar he takes off at such a distance. */
const STOMP = [165, 200] as const;
/** A bat nearer than this makes him duck, until it is so far past him. */
const DUCK_AT = 260;
const PAST = 90;
/** A bat at a ladder keeps him off it from so far up or down, and gets him off it from so far. */
const BAT_AT_LADDER = 420;
const BAT_NEAR = 300;
/** After so many seconds of waiting for a bat to leave a ladder he takes the risk. */
const PATIENCE = 8;
/** Where he waits for the way to the ladder to be free, from the main. */
const STAND_BACK = 110;
/** What stands within this distance of the main is where he lands when he comes from the ladder. */
const LANDING = 170;

/** What he knows when he decides. */
export interface Scene {
  state: Readonly<HouseState>;
  senses: Senses<Thing>;
  seen: Seen<Thing>[];
  /** His reaction time: how old the picture is, as far as he knows. */
  ago: number;
  /** What he would do if nothing threatened him, and in which direction that is. */
  way: Input;
  dir: -1 | 0 | 1;
  corridor: number;
}

type Rule = (scene: Scene) => Reaction | undefined;

const duck: Reaction = { what: 'duck', keys: { ...go(0), down: true } };

/** What is in his corridor, the nearest first. */
function near({ seen, corridor, state: { player } }: Scene): Seen<Thing>[] {
  const floor = corridorFloor(corridor);
  const isHere = (t: Seen<Thing>) => ('corridor' in t ? t.corridor === corridor : t.y <= floor && t.y > floor - CORRIDOR_H);
  return seen.filter(isHere).sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
}

const hasFloor = ({ state: { layout, player } }: Scene, ahead: number) => floorsAt(layout.terrain, player.x + ahead).includes(player.y);

/** Whether a spider is above a jump that goes so far. */
const isUnderSpider = (scene: Scene, spider: Seen<Vermin>, to: number, leap = LEAP) => {
  const ahead = (xNow(spider, scene.ago) - scene.state.player.x) * to;
  return ahead > -LEAP_MARGIN && ahead < leap + LEAP_MARGIN;
};

/** Whether nothing above, beside or below a jump would get him. */
function isFree(scene: Scene, to: number): boolean {
  const isClose = (t: Seen<Thing>) => Math.abs(xNow(t, scene.ago) - scene.state.player.x) < CLEAR;
  return (
    [0, 100, LEAP - 40, LEAP + 40].every((ahead) => hasFloor(scene, to * ahead)) &&
    !near(scene).some((t) => (t.kind === 'spider' ? isUnderSpider(scene, t, to) : (t.kind === 'spark' || t.kind === 'bat') && isClose(t)))
  );
}

/** Space has to be let go of before it counts again. */
const leapTo = ({ state: { player }, way }: Scene, what: string, to: number): Reaction => ({
  what,
  keys: { ...go(to, !player.jumpHeld), wire: way.wire },
});

/** Under the cable he ducks as long as a spark is about to be where he is, or gets to. */
const duckUnderSpark: Rule = (scene) => {
  const { x } = scene.state.player;
  const cable = corridorFloor(scene.corridor) - CABLE_H;
  const isUpon = (spark: Seen<Spark>) =>
    Array.from({ length: 7 }, (_, i) => i / 10).some((ahead) => {
      const there = sparkAt(spark, scene.ago + ahead);
      return Math.abs(there.y - cable) < 5 && Math.abs(there.x - (x + scene.dir * WALK_SPEED * ahead)) < 90;
    });
  return near(scene).some((t) => t.kind === 'spark' && isUpon(t) && scene.senses.minds(t)) ? duck : undefined;
};

/** From under a spider that comes down he goes the short way, and otherwise waits until it is up again. */
const avoidSpider: Rule = (scene) => {
  const { dir, senses, state: { player } } = scene;
  for (const spider of near(scene).filter((t) => t.kind === 'spider' && isOnThread(t))) {
    const distance = Math.abs(spider.x - player.x);
    const to = spider.x > player.x ? 1 : -1;
    if (distance < THREAD_HALF_W && senses.minds(spider)) return { what: 'out of its way', keys: go(dir !== 0 && distance < 20 ? dir : -to) };
    if (distance < WAIT_AT && dir === to && senses.minds(spider)) return { what: 'wait for the spider', keys: go(0) };
  }
  return undefined;
};

const duckUnderBat: Rule = (scene) => {
  const isUpon = (bat: Seen<Bat>) => {
    const distance = (scene.state.player.x - xNow(bat, scene.ago)) * bat.facing;
    return bat.mode === 'flying' && bat.crossing && distance > -PAST && distance < DUCK_AT;
  };
  return near(scene).some((t) => t.kind === 'bat' && isUpon(t) && scene.senses.minds(t)) ? duck : undefined;
};

/** On his way out to a ladder or in from one, he passes the main only when no spark is there and no bat waits outside. */
const guardMain: Rule = ({ state: { player: { x, y }, layout }, senses, seen, ago, dir, corridor }) => {
  const side = x < HATCH.x ? 0 : 1;
  const [main, ladder] = [MAINS_X[side], layout.terrain.ladders[side]!.x];
  const outward = side === 0 ? -1 : 1;
  /** Way to the main; less than nothing when he is past it. */
  const inside = (main - x) * outward;
  if (inside > 200 || (dir === 0 && Math.abs(inside) > 60) || corridor === layout.rows) return undefined;
  const isInTheWay = (t: Seen<Thing>) => {
    if (t.kind === 'spark') return isMainTaken(t, main, corridorFloor(corridor), ago) && senses.minds(t);
    if (t.kind !== 'bat' || t.mode !== 'flying' || dir !== outward || (t.crossing && t.facing === outward)) return false;
    return Math.abs(t.x - ladder) < 250 && Math.abs(t.y - y) < BAT_AT_LADDER && senses.minds(t, PATIENCE);
  };
  if (!seen.some(isInTheWay)) return undefined;
  if (inside >= -25) return { what: 'stand back', keys: go(inside < STAND_BACK ? -outward : 0) };
  return dir === outward ? { what: 'jump out', keys: null } : { what: 'wait at the main', keys: go(0) };
};

/** He jumps over a rat that comes, or goes back to where he can. From behind he just walks on, which kicks it. */
const passRat: Rule = (scene) => {
  const { dir, senses, state: { player } } = scene;
  for (const rat of near(scene)) {
    if (rat.kind !== 'rat' || rat.mode === 'kicked') continue;
    const at = xNow(rat, scene.ago);
    const distance = Math.abs(at - player.x);
    const to = at > player.x ? 1 : -1;
    if (rat.facing === to || dir === -to || distance > RAT_LEAP[1] || !senses.minds(rat)) continue;
    return isFree(scene, to) && distance >= RAT_LEAP[0] ? leapTo(scene, 'over the rat', to) : { what: 'back from the rat', keys: go(-to) };
  }
  return undefined;
};

/** He does not jump over the gap with a spider above. */
const waitAtGap: Rule = (scene) => {
  const { dir, senses, state: { player } } = scene;
  if (dir === 0 || Math.abs(player.x - HATCH.x) > 200 || [30, 60, 90].every((ahead) => hasFloor(scene, dir * ahead))) return undefined;
  const spider = near(scene).find((t) => t.kind === 'spider' && isUnderSpider(scene, t, dir, LEAP + 60));
  if (!spider || !senses.minds(spider)) return undefined;
  return { what: 'wait at the gap', keys: go(Math.abs(spider.x - player.x) < WAIT_AT ? -dir : 0) };
};

const stomp: Rule = (scene) => {
  const { dir, corridor, state: { player, corridors } } = scene;
  const isInReach = (prey: Seen<Vermin>) => {
    const ahead = (xNow(prey, scene.ago) - player.x) * dir;
    return prey.mode !== 'stunned' && ahead > STOMP[0] && ahead < STOMP[1];
  };
  // In full run, and with room for the bounce.
  if (dir * player.vx < 250 || corridors[corridor]!.live || !near(scene).some((t) => t.kind === 'caterpillar' && isInReach(t))) return undefined;
  return isFree(scene, dir) && hasFloor(scene, dir * (LEAP + 120)) ? leapTo(scene, 'stomp', dir) : undefined;
};

/** The most urgent first. */
const ON_FLOOR: Rule[] = [duckUnderSpark, avoidSpider, duckUnderBat, guardMain, passRat, waitAtGap, stomp];

export function onFloor(scene: Scene): Reaction {
  for (const rule of ON_FLOOR) {
    const reaction = rule(scene);
    if (reaction) return reaction;
  }
  return { what: 'walk', keys: null };
}

/** `level`: the corridor that he can jump into from here, if any. */
export function onLadder({ state: { player: { x, y, jumpHeld } }, senses, seen, ago, way }: Scene, level: number | null): Reaction {
  const inward = x < HATCH.x ? 1 : -1;
  const main = MAINS_X[inward > 0 ? 0 : 1];
  const isAtLanding = (t: Seen<Thing>) => {
    if (level === null) return false;
    if (t.kind === 'spark') return isMainTaken(t, main, corridorFloor(level), ago);
    if (!('corridor' in t) || t.corridor !== level || Math.abs(xNow(t, ago) - main) > LANDING) return false;
    return t.kind === 'rat' ? t.mode !== 'kicked' && t.facing === -inward : t.kind === 'spider' && isOnThread(t);
  };
  const isTaken = way.jump && seen.some((t) => isAtLanding(t) && senses.minds(t));
  const bat = seen.find((t) => t.kind === 'bat' && t.mode === 'flying' && !t.crossing && Math.abs(t.x - x) < 200 && Math.abs(t.y - y) < BAT_NEAR);
  if (bat && senses.minds(bat, PATIENCE)) {
    if (level !== null && !seen.some(isAtLanding)) return { what: 'off the ladder', keys: go(inward, !jumpHeld) };
    // To the next corridor on the side away from it, or down to the ground, where it never comes.
    return { what: 'away from the bat', keys: { ...go(0), up: bat.y >= y, down: bat.y < y } };
  }
  return isTaken ? { what: 'hold on', keys: go(0) } : { what: way.jump ? 'jump off' : 'climb', keys: null };
}
