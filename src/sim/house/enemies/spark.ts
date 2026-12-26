import { DT } from '../../constants';
import { PLAYER_HALF_W, playerBody, type Player } from '../../player';
import { pick, type Rng } from '../../rng';
import { killPlayer } from '../death';
import type { SparkDef } from '../def';
import { CABLE_H, corridorFloor, MAINS_X } from '../layout';
import type { HouseEvent, HouseState } from '../step';

export const SPARK_SPEED = 260;
/** From its centre to the player's box. */
export const KILL_REACH = 22;
/** How far its crackle runs ahead: 1 s. */
export const LEAD = SPARK_SPEED;

interface Point {
  x: number;
  y: number;
}
interface Heading {
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
}

/** Runs along the mains, between the top and the bottom cable, and along live cables. */
export interface Spark {
  kind: 'spark';
  /** Its centre. */
  x: number;
  y: number;
  mode: 'running';
  /** Its crackle, which chooses the way: the spark follows, and so always comes where the crackle has been. */
  lead: Point & Heading;
  /** Junctions passed by the crackle that the spark has yet to reach. */
  corners: Point[];
  /** Distance covered so far, in units. */
  phase: number;
}

const cableY = (corridor: number) => corridorFloor(corridor) - CABLE_H;

/** Far from where the player comes in: at the top, and the first one on the right. */
export function createSpark({ from }: SparkDef): Spark {
  const [x, y] = [MAINS_X[from === 'left' ? 0 : 1], cableY(0)];
  return { kind: 'spark', x, y, mode: 'running', lead: { x, y: y + LEAD, dx: 0, dy: 1 }, corners: [], phase: 0 };
}

export function stepSpark(state: HouseState, spark: Spark, rng: Rng): HouseEvent[] {
  scout(state, spark, rng);
  follow(spark);
  spark.phase += SPARK_SPEED * DT;
  return isInReach(spark, state.player) ? killPlayer(state, 'spark') : [];
}

/** Heights at which one can turn: the live cables, and both ends of the mains. */
const junctionYs = ({ corridors, layout: { rows } }: HouseState) =>
  corridors.flatMap((c, i) => (c.live || i === 0 || i === rows ? [cableY(i)] : []));

/** Moves the crackle by one step, which is far less than from one junction to the next. */
function scout(state: HouseState, { lead, corners }: Spark, rng: Rng) {
  const step = SPARK_SPEED * DT;
  const ahead = lead.dx !== 0 ? MAINS_X.map((x) => (x - lead.x) * lead.dx) : junctionYs(state).map((y) => (y - lead.y) * lead.dy);
  const distance = Math.min(...ahead.filter((d) => d > 0));
  if (distance > step) {
    move(lead, step);
    return;
  }
  move(lead, distance);
  // Without the rounding error of many small steps.
  lead.x = lead.x < (MAINS_X[0] + MAINS_X[1]) / 2 ? MAINS_X[0] : MAINS_X[1];
  lead.y = nearest(junctionYs(state), lead.y);
  corners.push({ x: lead.x, y: lead.y });
  Object.assign(lead, pick(rng, exits(state, lead)));
  move(lead, step - distance);
}

function move(point: Point & Heading, distance: number) {
  point.x += point.dx * distance;
  point.y += point.dy * distance;
}

const nearest = (values: number[], to: number) => values.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a));

/** All ways on from a junction. Back is only one of them if there is no other. */
function exits({ corridors, layout: { rows } }: HouseState, { x, y, dx, dy }: Point & Heading): Heading[] {
  const all: Heading[] = [];
  if (y > cableY(0)) all.push({ dx: 0, dy: -1 });
  if (y < cableY(rows)) all.push({ dx: 0, dy: 1 });
  if (corridors.some((c, i) => c.live && cableY(i) === y)) all.push({ dx: x === MAINS_X[0] ? 1 : -1, dy: 0 });
  const onward = all.filter((h) => h.dx * dx + h.dy * dy !== -1);
  return onward.length > 0 ? onward : all;
}

/** Moves the spark itself by one step, round the corners that the crackle has turned. */
function follow(spark: Spark) {
  let left = SPARK_SPEED * DT;
  while (left > 0) {
    const to = spark.corners[0] ?? spark.lead;
    const distance = Math.abs(to.x - spark.x) + Math.abs(to.y - spark.y);
    if (distance > left) {
      spark.x += Math.sign(to.x - spark.x) * left;
      spark.y += Math.sign(to.y - spark.y) * left;
      return;
    }
    Object.assign(spark, { x: to.x, y: to.y });
    left -= distance;
    if (!spark.corners.shift()) return;
  }
}

function isInReach({ x, y }: Point, player: Player): boolean {
  const dx = Math.max(Math.abs(x - player.x) - PLAYER_HALF_W, 0);
  const dy = Math.max(player.y - playerBody(player).h - y, y - player.y, 0);
  return Math.hypot(dx, dy) <= KILL_REACH;
}
