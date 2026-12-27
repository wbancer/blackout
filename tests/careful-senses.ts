import { SIM_HZ } from '../src/sim/constants';
import type { Input } from '../src/sim/types';
import { chance, createRng, next, range } from '../src/sim/rng';

/** How good a player is. */
export interface Skill {
  /** Seconds from seeing something to acting on it, as a rule. It is never less than 0.8 times, and at most 1.6 times as long. */
  reaction: number;
  /** Share of the dangers which he takes no notice of, or notices too late: half of them each. */
  mistakes: number;
  /** Share of the jumps over an edge that he begins too late. Nothing threatens him there, so he hardly ever does. */
  slips: number;
}

export const AVERAGE: Skill = { reaction: 0.25, mistakes: 0.08, slips: 0.01 };
export const WEAKER: Skill = { reaction: 0.35, mistakes: 0.16, slips: 0.02 };
export const STRONGER: Skill = { reaction: 0.2, mistakes: 0.04, slips: 0.005 };

/** He looks so often, in steps of the game: 30 times a second. */
const LOOK_STEPS = 4;
/** Seconds that a danger noticed late goes unnoticed, on top of the reaction. */
const LATE_SECONDS = [0.3, 0.6] as const;
/** A danger that was none for so long is a new one. */
const NEW_AFTER = 3;
/** Seconds by which a slip comes too late. */
const SLIP_SECONDS = 0.25;
/** A death within so many seconds of a mistake is put down to it. */
const ERROR_SECONDS = 1.5;

/** After his return he runs on as if nothing could happen to him, until so much of the protection is left. */
export const RECKLESS_FOR = 0.7;

/** Something as it was when he saw it, and which one it was. */
export type Seen<T> = T & { self: object };

/** What he does about something, in words, and the keys for it: those that differ from what he would press anyway. */
export interface Reaction {
  what: string;
  keys: Partial<Input> | null;
}

export interface CarefulPlayer {
  /** What he presses now. To be called once per step of the game. */
  input(): Input;
  /** What is on his screen. */
  things(): { self: object }[];
  /** What he is about, in words. */
  readonly doing: string;
  /** Whether he has overlooked something in the last moments, or slipped. */
  readonly errs: boolean;
}

/** The keys for walking or jumping in a direction, or for standing still. */
export const go = (dir: number, jump = false): Partial<Input> => ({ left: dir < 0, right: dir > 0, up: false, down: false, jump, wire: false });

/** What stands between the game and a careful player: he sees all things late, and overlooks a danger now and then. */
export interface Senses<T extends object> {
  /** To be called at every step, with a copy of all that is on the screen. Tells whether it is time to think. */
  look(things: () => Seen<T>[]): boolean;
  /** What he is aware of: the picture of some moments ago. */
  seen(): Seen<T>[];
  /** Whether he minds a danger that he ought to do something about now, and for how many seconds at the most. One roll of the dice per danger. */
  minds(danger: { self: object }, patience?: number): boolean;
  /** Whether he misses the edge from which he is about to jump: to be asked there, and `isLate` on the way down. */
  slips(): boolean;
  readonly isLate: boolean;
  /** Turns to something, which begins with a reaction time of its own if it is new. Returns the keys. */
  act(reaction: Reaction): Partial<Input> | null;
  /** After a death everything is new. */
  forget(): void;
  readonly doing: string;
  readonly errs: boolean;
}

/** `seed` is for a generator of his own: his chance is not that of the game. */
export function createSenses<T extends object>({ reaction, mistakes, slips }: Skill, seed: number): Senses<T> {
  const rng = createRng(seed);
  /** Mostly close to the least; now and then he takes his time. */
  const newDelay = () => reaction * (0.8 + 0.8 * next(rng) ** 2);
  let [step, delay, doing] = [0, newDelay(), ''];
  let pictures: Seen<T>[][] = [];
  let dangers = new Map<object, { since: number; mindedFrom: number; last: number }>();
  let edge = { last: -Infinity, until: -Infinity };
  let erredAt = -Infinity;
  const now = () => step / SIM_HZ;

  const isLate = () => {
    if (now() < edge.until) erredAt = now();
    return now() < edge.until;
  };
  const mindedFrom = () => {
    if (!chance(rng, mistakes)) return 0;
    return chance(rng, 0.5) ? Infinity : now() + range(rng, ...LATE_SECONDS);
  };
  return {
    look(things) {
      if (step++ % LOOK_STEPS !== 0) return false;
      // The newest first, and no more than the slowest reaction needs.
      pictures = [things(), ...pictures].slice(0, Math.ceil((1.6 * reaction * SIM_HZ) / LOOK_STEPS) + 1);
      return true;
    },
    seen: () => pictures[Math.round((delay * SIM_HZ) / LOOK_STEPS)] ?? [],
    minds({ self }, patience = Infinity) {
      const known = dangers.get(self);
      const danger = known && now() - known.last < NEW_AFTER ? known : { since: now(), mindedFrom: mindedFrom(), last: 0 };
      danger.last = now();
      dangers.set(self, danger);
      const isMinded = now() >= danger.mindedFrom;
      if (!isMinded) erredAt = now();
      return isMinded && now() - danger.since < patience;
    },
    slips() {
      if (now() - edge.last > 0.5) edge.until = chance(rng, slips) ? now() + SLIP_SECONDS : -Infinity;
      edge.last = now();
      return isLate();
    },
    get isLate() {
      return isLate();
    },
    act({ what, keys }) {
      if (what !== doing) delay = newDelay();
      doing = what;
      return keys;
    },
    forget() {
      pictures = [];
      dangers = new Map();
    },
    get doing() {
      return doing;
    },
    get errs() {
      return now() - erredAt < ERROR_SECONDS;
    },
  };
}
