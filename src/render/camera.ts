import { WORLD_H } from '../sim/constants';

/** How fast the camera closes in on its goal, per second. */
const STIFFNESS = 6;
/** Movement around the goal that the camera ignores: a bit more than a jump. */
const SLACK = 60;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Vertical camera. `y` is the level height shown at the top of the screen. */
export function createCamera(levelHeight: number, targetY: number) {
  const bottom = levelHeight - WORLD_H;
  const centred = (y: number) => y - WORLD_H * 0.55;
  const inLevel = (y: number) => clamp(y, Math.min(0, bottom), bottom);
  let goal = 0;
  const camera = {
    y: 0,
    snap(y: number) {
      goal = centred(y);
      camera.y = inLevel(goal);
    },
    follow(y: number, seconds: number) {
      goal = clamp(goal, centred(y) - SLACK, centred(y) + SLACK);
      camera.y += (inLevel(goal) - camera.y) * (1 - Math.exp(-STIFFNESS * seconds));
    },
  };
  camera.snap(targetY);
  return camera;
}
