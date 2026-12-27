import { SIM_HZ } from '../src/sim/constants';
import { PLAYER_HALF_W } from '../src/sim/player';
import type { Bulb } from '../src/sim/sewer/bulb';
import { CREATURE_HALF_W, CREATURE_SPEED, type Creature } from '../src/sim/sewer/creature';
import { CROC_SPEED, JAWS_W, type Crocodile } from '../src/sim/sewer/crocodile';
import { SEWER_H, TIER_H, TIERS, tierFloor } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';
import { noInput, type Input } from '../src/sim/types';
import { createCamera, createSideCamera, inView } from '../src/render/camera';
import { createSenses, go, RECKLESS_FOR, type CarefulPlayer, type Seen, type Skill } from './careful-senses';
import { createSearch } from './careful-way';
import { sewerBotInput } from './sewer-bot';

/** Height of the status bar, which hides nothing here. */
const BAR_H = 96;

type Thing = ({ kind: 'croc' } & Crocodile) | ({ kind: 'creature' } & Creature) | ({ kind: 'bulb' } & Bulb);

/** He takes off when the jaws are so near. */
const TAKE_OFF = 105;
/** Room that a jump needs. */
const LEAP = 240;
/** One that comes and is so near has to be reckoned with. */
const COMING = 330;
/** So far he stays behind the jaws of one that walks ahead of him: far enough for it to turn. */
const FOLLOW = 285;
/** A creature nearer than this makes him duck. */
const DUCK_AT = 260;
/** He gets up again only when it is so far past him. */
const PAST = PLAYER_HALF_W + CREATURE_HALF_W + 70;
/** So near may jaws be to a ladder when he comes to their floor. */
const CLEAR_OF_LADDER = 130;
const BITE_H = 36;
/** He goes for a bulb no farther away than this. */
const BULB_REACH = 700;

export function createSewerPlayer(state: Readonly<SewerState>, skill: Skill, seed: number): CarefulPlayer {
  const senses = createSenses<Thing>(skill, seed);
  const search = createSearch(state);
  const side = createSideCamera(state.layout.width, state.player.x);
  const camera = createCamera(SEWER_H, state.player.y, -BAR_H);
  /** Direction of the jump he is in. */
  let leap: 1 | -1 | null = null;
  let plan: Partial<Input> | null = null;

  /** All that moves on the screen. */
  function things(): Seen<Thing>[] {
    const isSeen = (thing: { x: number; y: number }) => inView({ x: side.x, y: camera.y }, thing, 0);
    return [
      ...state.crocodiles.filter(isSeen).map((c) => ({ kind: 'croc' as const, ...c, self: c })),
      ...state.creatures.filter(isSeen).map((c) => ({ kind: 'creature' as const, ...c, self: c })),
      ...state.bulbs.filter(isSeen).map((b) => ({ kind: 'bulb' as const, ...b, self: b })),
    ];
  }

  /** Where it will have got to by now: he is used to his own delay. */
  function foreseen(thing: Seen<Thing>): Seen<Thing> {
    const speed = thing.kind === 'croc' && thing.mode === 'walking' ? CROC_SPEED : thing.kind === 'creature' && thing.mode === 'flying' ? CREATURE_SPEED : 0;
    return speed === 0 || thing.kind === 'bulb' ? thing : { ...thing, x: thing.x + thing.facing * speed * skill.reaction };
  }

  const wallBetween = (y: number, from: number, to: number) =>
    state.layout.walls.some((w, i) => state.found[i] && w.y + w.h === y && w.x + w.w / 2 > Math.min(from, to) && w.x + w.w / 2 < Math.max(from, to));

  const act = (what: string, keys: Partial<Input> | null) => senses.act({ what, keys });

  /** Whether a creature is about to be where he is. */
  function isComing(creature: Seen<Creature>): boolean {
    const { x, y } = state.player;
    const ahead = (creature.x - x) * creature.facing;
    // Also when he is in the air himself.
    const isHere = Math.abs(creature.y - y) < TIER_H / 2 && Math.abs(ahead) < DUCK_AT;
    return isHere && (creature.mode === 'hatching' || ahead < PAST) && senses.minds(creature);
  }

  /** On a ladder he does not come to a floor on which jaws are about to pass. */
  function onLadder(crocs: Seen<Crocodile>[], creatures: Seen<Creature>[], way: Input) {
    const { x, y } = state.player;
    const isNear = (croc: Seen<Crocodile>) => {
      const ahead = (x - croc.x) * croc.facing;
      return ahead > -JAWS_W && ahead < CLEAR_OF_LADDER + JAWS_W / 2 && croc.mode !== 'turning';
    };
    for (const croc of crocs) {
      const above = croc.y - y;
      if (!isNear(croc) || !senses.minds(croc)) continue;
      if (above >= 0 && above < BITE_H + 10) {
        const isTop = state.layout.terrain.ladders.some((l) => l.x === x && l.top === croc.y);
        return act('leave the floor', { ...go(0), up: !isTop, down: isTop });
      }
      if ((way.up && above < 0 && above > -40) || (way.down && above > 0 && above < BITE_H + 60)) return act('hold on', go(0));
    }
    // Nothing that flies gets him here.
    return creatures.some(isComing) ? act('hold on', go(0)) : act('climb', null);
  }

  function onFloor(crocs: Seen<Crocodile>[], creatures: Seen<Creature>[], way: Input): Partial<Input> | null {
    const { x, y } = state.player;
    if (creatures.some(isComing)) return act('duck', { ...go(0), down: true });
    const dir = Number(way.right) - Number(way.left);
    // The nearest first.
    for (const croc of [...crocs].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))) {
      const to = croc.x > x ? 1 : -1;
      const gap = Math.abs(croc.x - x) - JAWS_W / 2 - PLAYER_HALF_W;
      if (croc.y !== y || dir === -to || way.up || way.down) continue;
      const comes = croc.facing === -to;
      if (croc.mode === 'turning' && gap < 250) {
        if (senses.minds(croc)) return act('wait for it to turn', go(0));
        continue;
      }
      if (!comes) {
        if (dir === to && gap < FOLLOW && !wallBetween(y, x, croc.x) && senses.minds(croc)) return act('follow', go(0));
        continue;
      }
      const isTight = wallBetween(y, x, x + to * LEAP) && !wallBetween(y, x, x - to * LEAP);
      if (isTight && gap < COMING && senses.minds(croc)) return act('give way', go(-to));
      // One of these and a creature behind it: he runs from both, so that he is done with ducking when the jaws arrive.
      const isFollowed = creatures.some((c) => Math.abs(c.y - y) < TIER_H / 2 && (c.x - x) * to > 0);
      if (isFollowed && gap > TAKE_OFF / 2 && gap < COMING && senses.minds(croc)) return act('run', go(-to));
      if (gap < TAKE_OFF && senses.minds(croc)) {
        leap = to;
        // Space has to be let go of before it counts again.
        return act('jump', go(to, !state.player.jumpHeld));
      }
      // With a wall behind it he lets it come, so as to keep the room for his jump.
      if (gap < COMING && wallBetween(y, x, x + to * 2 * LEAP) && senses.minds(croc)) return act('let it come', go(0));
    }
    return act('walk', null);
  }

  /** Where he would go if nothing threatened him: on, or to a bulb. */
  function wayOn(seen: Seen<Thing>[], known: Input): Input {
    const { x, y, mode } = state.player;
    const isInReach = (b: Seen<Thing>) => b.kind === 'bulb' && Math.abs(b.y - y) < 60 && Math.abs(b.x - x) < BULB_REACH && !wallBetween(y, x, b.x);
    const bulb = mode === 'ground' && y <= tierFloor(TIERS - 1) ? seen.find(isInReach) : undefined;
    return bulb && Math.abs(bulb.x - x) > 10 ? { ...noInput, ...go(bulb.x - x) } : known;
  }

  return {
    things,
    get doing() {
      return senses.doing;
    },
    get errs() {
      return senses.errs;
    },
    input(): Input {
      const { player } = state;
      const { mode } = player;
      if (mode === 'dead') {
        senses.forget();
        leap = plan = null;
        side.snap(player.x);
        camera.snap(player.y);
        return { ...noInput };
      }
      side.follow(player.x, 1 / SIM_HZ);
      camera.follow(player.y, 1 / SIM_HZ);
      const known = sewerBotInput({ ...state, layout: search(side.x) });
      const thinks = senses.look(things);
      if (mode === 'air') {
        // With a creature about he comes down ducking.
        const down = senses.seen().some((t) => t.kind === 'creature' && isComing(t));
        return leap ? { ...known, ...go(leap, true), down } : known;
      }
      const hasLanded = leap !== null;
      leap = null;
      const way = wayOn(senses.seen(), known);
      if (thinks || hasLanded) {
        const seen = senses.seen().map(foreseen);
        const crocs = seen.filter((t) => t.kind === 'croc');
        const creatures = seen.filter((t) => t.kind === 'creature');
        // Nothing gets him on the raft, nor for a while after his return.
        const isSafe = (mode !== 'ladder' && player.y > tierFloor(TIERS - 1)) || state.protectedFor > RECKLESS_FOR;
        if (isSafe) plan = act('walk', null);
        else if (mode === 'ladder') plan = onLadder(crocs, creatures, way);
        else plan = onFloor(crocs, creatures, way);
      }
      const keys = { ...way, ...plan };
      // A key held since he left a ladder has to be pressed anew.
      return mode === 'ground' && player.ladderLock ? { ...keys, up: false, down: false } : keys;
    },
  };
}
