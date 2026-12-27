// What of the title has light so many seconds after it has come.

const FIRST = 0.5;
const PER_LETTER = 0.2;
/** Brightness of a letter at certain times after its start: a tube takes some attempts. */
const START = [[0, 0.7], [0.07, 0], [0.13, 0.9], [0.18, 0.15], [0.3, 1], [0.36, 0.4], [0.42, 1]] as const;
/** From then on all is lit. */
export const LIT_SECONDS = 2.5;
/** One letter still drops out for a moment every so often. */
const UNSTEADY = { letter: 5, every: 6.5, at: 4.9, drops: [[0, 0.35], [0.06, 1], [0.12, 0.2], [0.2, 1]] } as const;
/** Part of the windows of the city that have light from the beginning. */
const AWAKE = 0.2;

/** The last value whose time has come. */
const lastOf = (steps: readonly (readonly [at: number, level: number])[], seconds: number, before: number): number =>
  steps.reduce((level, [at, next]) => (seconds >= at ? next : level), before);

/** Brightness of a letter of the sign, 0 to 1. */
export function neonLevel(letter: number, seconds: number): number {
  const { every, at, drops } = UNSTEADY;
  if (letter === UNSTEADY.letter && seconds >= LIT_SECONDS) return lastOf(drops, (seconds % every) - at, 1);
  return lastOf(START, seconds - FIRST - letter * PER_LETTER, 0);
}

/** Part of all windows that have light. */
export const cityLight = (seconds: number): number => AWAKE + (1 - AWAKE) * Math.min(1, seconds / LIT_SECONDS);
