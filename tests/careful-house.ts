import { SIM_HZ } from '../src/sim/constants';
import { corridorAt, corridorFloor, HATCH, HOUSE_LEFT, HOUSE_RIGHT } from '../src/sim/house/layout';
import type { HouseState } from '../src/sim/house/step';
import { webHolding } from '../src/sim/house/web';
import { floorsAt } from '../src/sim/terrain';
import { noInput, type Input } from '../src/sim/types';
import { createCamera, inView } from '../src/render/camera';
import { botInput, struggling } from './bot';
import { onFloor, onLadder } from './careful-house-rules';
import { thingsIn, type Thing } from './careful-house-sight';
import { createSenses, go, RECKLESS_FOR, type CarefulPlayer, type Skill } from './careful-senses';

/** From so far beside a ladder he still gets to it when he falls. */
const LADDER_NEAR = 160;
/** Only the gap is so near to the middle of the house. */
const GAP_NEAR = 200;

/** Knows the way and the wiring from the bot, and takes care on top of it. */
export function createHousePlayer(state: Readonly<HouseState>, skill: Skill, seed: number): CarefulPlayer {
  const senses = createSenses<Thing>(skill, seed);
  const { layout } = state;
  const { terrain } = layout;
  const camera = createCamera(layout.height, state.player.y);
  /** Direction of the jump he is in, unless it is one to or from a ladder. */
  let leap = 0;
  let plan: Partial<Input> | null = null;
  /** Steps since he left the ground without wanting to. */
  let falling = 0;
  let step = 0;

  const isSeen = (thing: Thing) => thing.mode !== 'away' && thing.mode !== 'gone' && inView({ x: 0, y: camera.y }, thing, 0);
  const things = () => thingsIn(state).filter(isSeen);

  /** Falling beside the house, he steers to the ladder and grabs it. */
  function catchHold(known: Input): Input {
    const { x } = state.player;
    const ladder = terrain.ladders.find((l) => Math.abs(l.x - x) < LADDER_NEAR);
    if (!ladder || (x >= HOUSE_LEFT && x <= HOUSE_RIGHT)) return known;
    const distance = Math.abs(ladder.x - x);
    return { ...known, ...go(distance > 15 ? ladder.x - x : 0), up: distance <= 30 };
  }

  /** What he would do if nothing threatened him: his work, or go for a TV that is out. */
  function wayOn(known: Input, corridor: number | null): Input {
    const { x, y, mode } = state.player;
    const tv = senses.seen().find((t) => t.kind === 'tv' && t.mode !== 'room' && t.corridor === corridor && t.x > HOUSE_LEFT);
    if (!tv || mode !== 'ground' || Math.abs(tv.x - x) < 10) return known;
    const dir = tv.x > x ? 1 : -1;
    return { ...known, ...go(dir, !floorsAt(terrain, x + dir * 24).includes(y)) };
  }

  function decide(way: Input, here: number | null): Partial<Input> | null {
    if (state.protectedFor > RECKLESS_FOR) return senses.act({ what: 'walk', keys: null });
    const dir = Math.sign(Number(way.right) - Number(way.left)) as -1 | 0 | 1;
    const scene = { state, senses, seen: senses.seen(), ago: skill.reaction, way, dir, corridor: here ?? 0 };
    if (state.player.mode === 'ground') return senses.act(onFloor(scene));
    return senses.act(onLadder(scene, here !== null && corridorFloor(here) - state.player.y <= 20 ? here : null));
  }

  function inTheAir(known: Input, here: number | null): Input {
    if (leap !== 0) return { ...known, ...go(leap, true), wire: known.wire };
    if (falling > 0 || here === null) return ++falling > skill.reaction * SIM_HZ ? catchHold(known) : known;
    return senses.isLate ? { ...known, jump: false } : known;
  }

  function input(): Input {
    const { player } = state;
    const { x, mode } = player;
    step++;
    if (mode === 'dead') {
      senses.forget();
      [leap, plan, falling] = [0, null, 0];
      camera.snap(player.y);
      return { ...noInput };
    }
    camera.follow(player.y, 1 / SIM_HZ);
    const known = struggling(state, botInput(state), step);
    const thinks = senses.look(things);
    const here = corridorAt(layout, player.y);
    if (mode === 'air') return inTheAir(known, here);
    leap = 0;
    // By the time the bat lets go of him he knows what comes.
    falling = mode === 'carried' ? SIM_HZ : 0;
    if (mode === 'carried') return { ...noInput };

    const way = wayOn(known, here);
    // Before a jump he looks once more.
    if (thinks || way.jump) plan = decide(way, here);
    const isAtGap = mode === 'ground' && way.jump && !plan && Math.abs(x - HATCH.x) < GAP_NEAR;
    // An edge is no danger, but one can miss it.
    if (isAtGap && senses.slips()) return { ...way, jump: false };
    const pulling = webHolding(state) && { left: known.left, right: known.right };
    const keys = { ...way, ...plan, ...pulling };
    // Over the gap and over an enemy he does not change his mind. On his way to a ladder he steers.
    if (mode === 'ground' && keys.jump && (plan || isAtGap)) leap = keys.right ? 1 : -1;
    return keys;
  }

  return {
    things,
    input,
    get doing() {
      return senses.doing;
    },
    get errs() {
      return senses.errs;
    },
  };
}
