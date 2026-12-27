interface Pose {
  x: number;
  y: number;
  /** Drives the limbs, if it has any. */
  phase?: number;
}

/** Interpolates whatever moves between the last two steps. Things are told apart by identity. */
export function createMotion() {
  let previous = new Map<object, Pose>();
  return {
    /** To be called before each step of the simulation. */
    remember(things: readonly Pose[]) {
      previous = new Map(things.map((thing) => [thing, { x: thing.x, y: thing.y, phase: thing.phase }]));
    },
    /** A copy of `thing` as it is to be shown. One that is new, like a respawned player, is shown where it is. */
    at<T extends Pose>(thing: T, alpha: number): T {
      const from = previous.get(thing) ?? thing;
      const between = (a: number, b: number) => a + (b - a) * alpha;
      const shown = { ...thing, x: between(from.x, thing.x), y: between(from.y, thing.y) };
      if (from.phase !== undefined && thing.phase !== undefined) shown.phase = between(from.phase, thing.phase);
      return shown;
    },
  };
}

export type Motion = ReturnType<typeof createMotion>;

/** Goes from 0 to 1 in so many seconds and begins again. */
export const loop = (time: number, seconds: number) => (time / seconds) % 1;
