interface Pose {
  x: number;
  y: number;
  phase: number;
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
      const lerp = (key: keyof Pose) => from[key] + (thing[key] - from[key]) * alpha;
      return { ...thing, x: lerp('x'), y: lerp('y'), phase: lerp('phase') };
    },
  };
}

export type Motion = ReturnType<typeof createMotion>;
