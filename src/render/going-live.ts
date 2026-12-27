import { CABLE_H, MAINS_X } from '../sim/house/layout';
import type { Corridor } from '../sim/house/wiring';

// What is to be seen so many seconds after a corridor has gone live. For the simulation it is live at once.

/** The pulse has got from the mains to the middle, and up and down all branches. */
export const PULSE_SECONDS = 0.25;
/** All is as it stays from then on, but for the lamps, which still sway. */
export const GOING_LIVE_SECONDS = 1;

const HALF = (MAINS_X[1] - MAINS_X[0]) / 2;
const PULSE_SPEED = (HALF + CABLE_H) / PULSE_SECONDS;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

const fromMain = (x: number) => Math.min(x - MAINS_X[0], MAINS_X[1] - x);

/** How far from each main the pulse has got along the cable; once it is through, farther than the cable is long. */
export const pulseReach = (seconds: number): number => seconds * PULSE_SPEED;

/** Part of a branch at x that the pulse has filled. */
export const branchFill = (seconds: number, x: number, length: number): number =>
  clamp((pulseReach(seconds) - fromMain(x)) / length);

/** Brightness of the lamps at certain times after the pulse: on, off, on, off, and slowly on for good. */
export const FLICKER = [[0, 0], [0.02, 0.8], [0.06, 0.7], [0.09, 0.1], [0.14, 0.1], [0.16, 0.9], [0.21, 0.8], [0.24, 0.2], [0.29, 0.2], [0.5, 1]] as const;

export function lampLevel(seconds: number): number {
  const t = seconds - PULSE_SECONDS;
  if (t <= 0) return 0;
  const next = FLICKER.findIndex(([at]) => at > t);
  if (next < 0) return 1;
  const [[t0, a], [t1, b]] = [FLICKER[next - 1]!, FLICKER[next]!];
  return a + ((b - a) * (t - t0)) / (t1 - t0);
}

/** How far the colour of a room has come back. */
export const floodLevel = (seconds: number): number => smooth((seconds - PULSE_SECONDS) / 0.5);

/** Angle of a lamp that hangs from the ceiling. */
export const swayAt = (seconds: number): number =>
  seconds === Infinity ? 0 : 0.13 * Math.sin(seconds * 5) * Math.exp(-0.7 * seconds);

const FIRST_START = PULSE_SECONDS + 0.05;
const START_EVERY = 0.13;
const START_SECONDS = 0.2;

/** Place of each appliance in the order in which they start: as the pulse gets to them. */
export function startOrder(xs: readonly number[]): number[] {
  const sorted = xs.map((_, i) => i).sort((a, b) => fromMain(xs[a]!) - fromMain(xs[b]!));
  return xs.map((_, i) => sorted.indexOf(i));
}

/** How far an appliance has started up. */
export const applianceLevel = (seconds: number, order: number): number =>
  smooth((seconds - FIRST_START - order * START_EVERY) / START_SECONDS);

const SHAKE = 5;
const SHAKE_SECONDS = 0.2;
export const STILL = { x: 0, y: 0 };

/** Offset of the whole picture, from the moment in which the pulse is through. */
export function shakeAt(seconds: number): { x: number; y: number } {
  const t = (seconds - PULSE_SECONDS) / SHAKE_SECONDS;
  if (t <= 0 || t >= 1) return STILL;
  const size = SHAKE * (1 - t) ** 2;
  return { x: size * 0.6 * Math.sin(t * 19), y: size * 0.8 * Math.cos(t * 23) };
}

/** Seconds since each corridor has gone live; null while it is dead, Infinity if it was live from the beginning. */
export function createLiveClock() {
  let ages: (number | null)[] | undefined;
  return {
    get ages(): readonly (number | null)[] {
      return ages ?? [];
    },
    /** Returns the corridors that have just gone live. */
    update(corridors: readonly Corridor[], seconds: number): number[] {
      const before = ages;
      ages = corridors.map(({ live }, c) => {
        if (!live) return null;
        if (!before) return Infinity;
        const age = before[c]!;
        return age === null ? 0 : age + seconds;
      });
      return before ? ages.flatMap((age, c) => (age !== null && before[c] === null ? [c] : [])) : [];
    },
  };
}
