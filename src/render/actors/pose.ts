import type { Side } from '../../sim/house/wiring';
import { DUCK_H, PLAYER_H, type Player } from '../../sim/player';

// How the electrician holds himself. All places are seen from the point between his feet, with him facing right.

export interface Point {
  x: number;
  y: number;
}

/** The middle of the sole. `tilt`: toes down. */
export interface Foot extends Point {
  tilt: number;
}

/** In pairs, the far limb comes first and the near one second; seen from behind, the left one and the right one. */
type Pair<T> = readonly [T, T];

export interface Pose {
  hip: Point;
  neck: Point;
  /** Its middle. */
  head: Point & { tilt: number };
  /** Where he looks: 1 ahead, -1 back over his shoulder. */
  look: number;
  feet: Pair<Foot>;
  hands: Pair<Point>;
  /** To which side the knees and elbows bend: 1 or -1. */
  knees: Pair<number>;
  elbows: Pair<number>;
  /** Where the limbs begin, seen from the hip and the neck. */
  hips: Pair<number>;
  shoulders: Pair<number>;
}

/** What he holds up: the clip that leads the cable, or the screwdriver. */
export type Tool = 'none' | 'roller' | 'driver';

export interface Figure {
  pose: Pose;
  fromBehind: boolean;
  tool: Tool;
  /** Angle of the screwdriver. */
  twist: number;
  /** Angle of the coil of cable on his back. */
  coil: number;
  eyes: 'open' | 'shut' | 'crossed';
}

/** Length of each half of a limb. */
export const LEG = 12;
export const ARM = 13;
/** How far the boot sticks out behind and in front, and how high the leg ends in it. */
export const BOOT = { heel: 6, toe: 9, ankle: 7 };
/** The top of the cap, seen from the middle of the head. */
export const HEAD_TOP = -14;
const SHOULDER_DOWN = 4;

/** Change from one pose to another. */
export const BLEND_SECONDS = 0.08;
/** So long he stands still before he finds something to do. */
export const IDLE_SECONDS = 4;

/** Where the knee or elbow is of a limb from `from` to `to`. A limb that is too short is straight, and stretched. */
export function bend(from: Point, to: Point, half: number, side: number): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const d = Math.hypot(dx, dy);
  const out = d === 0 ? 0 : (side * Math.sqrt(Math.max(0, half ** 2 - (d / 2) ** 2))) / d;
  return { x: from.x + dx / 2 + dy * out, y: from.y + dy / 2 - dx * out };
}

export const shoulderOf = ({ neck, shoulders }: Pose, limb: 0 | 1 = 1): Point => ({ x: neck.x + shoulders[limb], y: neck.y + SHOULDER_DOWN });

type Mixable = number | { readonly [key: string]: Mixable } | readonly Mixable[];

/** Between two poses, number by number. */
function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  const to = b as Record<string, Mixable>;
  const mixed = Object.entries(a as Record<string, Mixable>).map(([key, value]) => [key, mix(value, to[key]!, t)]);
  return (Array.isArray(a) ? mixed.map(([, value]) => value) : Object.fromEntries(mixed)) as T;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const share = (value: number) => value - Math.floor(value);

const foot = (x: number, y = 0, tilt = 0): Foot => ({ x, y, tilt });
const point = (x: number, y: number): Point => ({ x, y });

const STAND: Pose = {
  hip: point(0, -31),
  neck: point(1, -54),
  head: { x: 2, y: -PLAYER_H - HEAD_TOP, tilt: 0 },
  look: 1,
  feet: [foot(6), foot(-6)],
  hands: [point(9, -30), point(-4, -28)],
  knees: [1, 1],
  elbows: [-1, -1],
  hips: [2, -2],
  shoulders: [4, -2],
};

/** Moves the upper part of the body. */
const lower = (pose: Pose, hip: number, chest: number): Pose => ({
  ...pose,
  hip: point(pose.hip.x, pose.hip.y + hip),
  neck: point(pose.neck.x, pose.neck.y + chest),
  head: { ...pose.head, y: pose.head.y + chest },
  hands: [point(pose.hands[0].x, pose.hands[0].y + chest), point(pose.hands[1].x, pose.hands[1].y + chest)],
});

const stand = (time: number): Pose => lower(STAND, 0, 0.7 + 0.7 * Math.sin(time * 2.2));

/** What he does while nobody needs him, over and over. */
const IDLE_EVERY = 7;

function idle(time: number, seconds: number): Pose {
  const pose = stand(time);
  const t = seconds % IDLE_EVERY;
  if (t < 2.2) {
    const back = smooth(t / 0.2) - smooth((t - 1) / 0.2);
    const up = smooth((t - 1.3) / 0.2) - smooth((t - 2) / 0.2);
    return { ...pose, look: 1 - 2 * back, head: { ...pose.head, tilt: -0.22 * up } };
  }
  const there = smooth((t - 3.6) / 0.25) - smooth((t - 5) / 0.25);
  if (there <= 0) return pose;
  const scratch = 2.5 * Math.sin(t * 22);
  return {
    ...pose,
    head: { ...pose.head, tilt: 0.14 * there },
    hands: [pose.hands[0], mix(pose.hands[1], point(-7 + scratch, -PLAYER_H + 3), there)],
  };
}

/** Units walked in a full cycle of both legs, and how far a foot goes back while it is on the floor. */
export const CYCLE = 96;
const STANCE = 26;
const STANCE_FROM = 12;

/** A foot that has been put down so many cycles ago. On the floor it goes back as fast as he goes on. */
function stepping(cycles: number, lift: number): Foot {
  const way = share(cycles) * CYCLE;
  if (way < STANCE) return foot(STANCE_FROM - way);
  const u = (way - STANCE) / (CYCLE - STANCE);
  const up = Math.sin(Math.PI * u);
  return foot(STANCE_FROM - STANCE * (1 - smooth(u)), -lift * up * (1 - 0.4 * u), 1.4 * up * (1 - u) - 0.25 * u * up);
}

function walk(phase: number): Pose {
  const cycles = phase / CYCLE;
  const swing = Math.cos(2 * Math.PI * cycles);
  const hand = (s: number) => point(3 + 12 * s, -33 - 7 * Math.max(0, s));
  const pose: Pose = {
    ...STAND,
    neck: point(3, -54),
    head: { x: 5, y: STAND.head.y, tilt: 0.04 },
    feet: [stepping(cycles + 0.5, 15), stepping(cycles, 15)],
    hands: [hand(swing), hand(-swing)],
  };
  // Lowest when a foot takes his weight.
  return lower(pose, 1, 1 + 1.2 * Math.cos(4 * Math.PI * (cycles - STANCE / CYCLE / 2)));
}

const DUCKED: Pose = {
  ...STAND,
  hip: point(-6, -14),
  neck: point(2, -26),
  head: { x: 7, y: -DUCK_H - HEAD_TOP, tilt: 0 },
  feet: [foot(9), foot(-3)],
  hands: [point(16, -13), point(9, -11)],
};

const RISING: Pose = {
  ...STAND,
  hip: point(0, -34),
  neck: point(2, -57),
  head: { x: 3, y: -67, tilt: -0.12 },
  feet: [foot(9, -14, 0.25), foot(-9, -1, 0.75)],
  hands: [point(14, -64), point(-9, -39)],
};
const FALLING: Pose = {
  ...STAND,
  hip: point(0, -32),
  neck: point(1, -55),
  head: { x: 3, y: -65, tilt: 0.1 },
  feet: [foot(10, -3, -0.15), foot(-8, -8, 0.45)],
  hands: [point(16, -80), point(-13, -80)],
};

/** From the stretch of the jump into the fall. */
const fly = (vy: number): Pose => mix(RISING, FALLING, smooth((vy + 200) / 400));

/** Units climbed in a full cycle, and the part of it in which a hand or a foot holds on. */
export const RUNGS = 48;
const HAND_HOLDS = 0.6;
export const FOOT_HOLDS = 0.42;

/** Height of something that holds on to the ladder and goes down past him, and then up again to the next rung. */
function holding(cycles: number, top: number, holds: number): number {
  const u = share(cycles);
  const down = RUNGS * holds;
  return u < holds ? top + RUNGS * u : top + down * (1 - smooth((u - holds) / (1 - holds)));
}

/** Seen from behind. It follows from where he is, so that it runs backwards on his way down. */
function climb(y: number): Pose {
  const cycles = -y / RUNGS;
  const hand = (side: number, at: number) => point(side * 15, holding(at, -79, HAND_HOLDS));
  const step = (side: number, at: number) => foot(side * 8, holding(at, -RUNGS * FOOT_HOLDS, FOOT_HOLDS));
  const sway = Math.sin(2 * Math.PI * cycles);
  return {
    ...STAND,
    hip: point(-1.5 * sway, -31),
    neck: point(1.2 * sway, -53),
    head: { x: 1.2 * sway, y: STAND.head.y, tilt: 0.05 * sway },
    feet: [step(-1, cycles + 0.5), step(1, cycles)],
    hands: [hand(-1, cycles), hand(1, cycles + 0.5)],
    knees: [-1, 1],
    elbows: [1, -1],
    hips: [-5, 5],
    shoulders: [-8, 8],
  };
}

/** Where he holds on to the claws of the bat, just over his cap. */
export const HANDS = -PLAYER_H - 8;

/** Hanging from both hands, and kicking. */
function dangle(phase: number): Pose {
  const kick = Math.sin(phase / 13);
  const leg = (s: number) => foot(3 + 11 * s, -3 - 9 * Math.max(0, s), 0.5 - 0.4 * s);
  return {
    ...STAND,
    neck: point(0, -56),
    head: { x: 2, y: -66, tilt: -0.15 },
    feet: [leg(kick), leg(-kick)],
    hands: [point(9, HANDS), point(-9, HANDS)],
    elbows: [-1, 1],
    shoulders: [7, -7],
  };
}

/** Limp. The picture is turned, so that he lies on his back. */
const LYING: Pose = {
  ...STAND,
  neck: point(0, -54),
  head: { x: 6, y: -66, tilt: -0.1 },
  feet: [foot(5, -7, -0.2), foot(-5, 0, 0.3)],
  hands: [point(-6, -86), point(8, -36)],
  elbows: [1, -1],
};

/** The hand that leads the cable, just below it, and the other one that feeds it. */
const lay = (pose: Pose): Pose => ({
  ...pose,
  neck: point(pose.neck.x + 1, -55),
  head: { ...pose.head, tilt: -0.16 },
  hands: [point(12, -47), point(11, -85)],
});

const CONNECT_SECONDS = 0.36;
const TURNS = 2;

const CONNECT: Record<Side, Pose> = {
  up: {
    ...STAND,
    hip: point(0, -32),
    neck: point(2, -56),
    head: { x: 2, y: -66, tilt: -0.25 },
    hands: [point(12, -46), point(9, -86)],
  },
  down: {
    ...STAND,
    hip: point(-5, -25),
    neck: point(5, -44),
    head: { x: 10, y: -54, tilt: 0.25 },
    feet: [foot(8), foot(-7)],
    hands: [point(11, -26), point(16, -20)],
  },
};

const LAND_SECONDS = 0.16;
/** Fall speed that bends his knees as far as they go when he lands. */
const HARD_LANDING = 650;

/** A blink every so often. */
const isBlinking = (time: number) => time % 3.4 < 0.12 || (time + 0.9) % 7.9 < 0.1;

type Kind = 'stand' | 'idle' | 'walk' | 'lay' | 'duck' | 'air' | 'climb' | 'carried' | 'dead' | 'connect';

/** Turns the state of the player into what is to be seen, with smooth changes in between. */
export function createPoser() {
  let time = 0;
  let kind: Kind | undefined;
  let shown: Pose | undefined;
  let from: Pose | undefined;
  let sinceChange = 0;
  let stoodFor = 0;
  let fallSpeed = 0;
  let landing = { size: 0, seconds: LAND_SECONDS };
  let connecting: { side: Side; seconds: number } | null = null;
  /** Of the coil, which turns while cable is laid. */
  let coil = 0;
  let lastPhase: number | undefined;

  function kindOf({ mode, ducking, vx }: Player, wiring: boolean): Kind {
    switch (mode) {
      case 'dead':
      case 'carried':
      case 'air':
        return mode;
      case 'ladder':
        return 'climb';
    }
    if (ducking) return 'duck';
    if (connecting && vx === 0) return 'connect';
    if (wiring) return 'lay';
    if (vx !== 0) return 'walk';
    return stoodFor >= IDLE_SECONDS ? 'idle' : 'stand';
  }

  function goal(player: Readonly<Player>, wiring: boolean): Pose {
    const { vx, vy, phase } = player;
    switch (kind!) {
      case 'stand':
        return stand(time);
      case 'idle':
        return idle(time, stoodFor - IDLE_SECONDS);
      case 'walk':
        return walk(phase);
      case 'lay':
        return lay(vx === 0 ? stand(time) : walk(phase));
      case 'duck':
        return vx === 0 ? DUCKED : { ...DUCKED, feet: [stepping(phase / CYCLE + 0.5, 6), stepping(phase / CYCLE, 6)] };
      case 'air':
        return wiring ? lay(fly(vy)) : fly(vy);
      case 'climb':
        return climb(player.y);
      case 'carried':
        return dangle(phase);
      case 'dead':
        return LYING;
      case 'connect':
        return CONNECT[connecting!.side];
    }
  }

  return {
    /** Lets him turn a screw at a socket. */
    connect(side: Side) {
      connecting = { side, seconds: 0 };
    },
    update(player: Readonly<Player>, seconds: number, wiring: boolean): Figure {
      time += seconds;
      sinceChange += seconds;
      landing.seconds += seconds;
      if (connecting && (connecting.seconds += seconds) >= CONNECT_SECONDS) connecting = null;
      const isStill = player.mode === 'ground' && player.vx === 0 && !player.ducking && !wiring;
      stoodFor = isStill ? stoodFor + seconds : 0;

      const next = kindOf(player, wiring);
      if (next !== kind) {
        if (kind === 'air' && player.mode === 'ground') landing = { size: Math.min(1, fallSpeed / HARD_LANDING), seconds: 0 };
        from = shown;
        sinceChange = seconds;
        kind = next;
      }
      fallSpeed = player.mode === 'air' ? player.vy : 0;

      let pose = goal(player, wiring);
      if (from && sinceChange < BLEND_SECONDS) pose = mix(from, pose, sinceChange / BLEND_SECONDS);
      shown = pose;
      if (landing.seconds < LAND_SECONDS && player.mode === 'ground') {
        const squash = landing.size * Math.sin((Math.PI * landing.seconds) / LAND_SECONDS);
        pose = lower(pose, 8 * squash, 9 * squash);
      }

      if (wiring && lastPhase !== undefined) coil += (player.phase - lastPhase) / 14;
      lastPhase = player.phase;
      const isDead = player.deathCause !== null;
      return {
        pose,
        fromBehind: kind === 'climb',
        tool: kind === 'connect' ? 'driver' : wiring ? 'roller' : 'none',
        twist: connecting ? (2 * Math.PI * TURNS * connecting.seconds) / CONNECT_SECONDS : 0,
        coil,
        eyes: isDead ? (player.deathCause === 'battery' ? 'shut' : 'crossed') : isBlinking(time) ? 'shut' : 'open',
      };
    },
  };
}
