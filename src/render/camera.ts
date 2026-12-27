import { WORLD_H, WORLD_W } from '../sim/constants';
import { approach } from '../sim/player';

/** How fast the camera closes in on its goal, per second. */
const STIFFNESS = 6;
/** Movement around the goal that the camera ignores: a bit more than a jump. */
const SLACK = 60;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Share of the way covered in so many seconds when closing in with the given stiffness. */
const progress = (stiffness: number, seconds: number) => 1 - Math.exp(-stiffness * seconds);

interface Place {
  x: number;
  y: number;
}

/** Whether something at a place, which reaches so far around it, is seen on a screen with its upper left corner at `camera`. */
export const inView = (camera: Place, { x, y }: Place, reach: number): boolean =>
  x > camera.x - reach && x < camera.x + WORLD_W + reach && y > camera.y - reach && y < camera.y + WORLD_H + reach;

/** Vertical camera. `y` is the level height shown at the top of the screen: `top` at the least. */
export function createCamera(levelHeight: number, targetY: number, top = 0) {
  const bottom = levelHeight - WORLD_H;
  const centred = (y: number) => y - WORLD_H * 0.55;
  const inLevel = (y: number) => clamp(y, Math.min(top, bottom), bottom);
  let goal = 0;
  const camera = {
    y: 0,
    snap(y: number) {
      goal = centred(y);
      camera.y = inLevel(goal);
    },
    follow(y: number, seconds: number) {
      goal = clamp(goal, centred(y) - SLACK, centred(y) + SLACK);
      camera.y += (inLevel(goal) - camera.y) * progress(STIFFNESS, seconds);
    },
  };
  camera.snap(targetY);
  return camera;
}

/** How far ahead of the player the camera looks, and how fast it turns to look the other way, per second. */
const LEAD = 300;
const LEAD_SPEED = 420;
/** How far he goes back before that counts as turning round. */
const TURN = 80;
const SIDE_STIFFNESS = 4;

/** Horizontal camera that looks ahead. `x` is the left edge of the screen; `beyond`: what it shows past the ends of the level. */
export function createSideCamera(levelWidth: number, targetX: number, beyond = 0) {
  const inLevel = (x: number) => clamp(x - WORLD_W / 2, -beyond, levelWidth + beyond - WORLD_W);
  let lead = 0;
  let dir = 1;
  /** The farthest he has got in the present direction. */
  let farthest = targetX;
  const camera = {
    x: 0,
    snap(x: number) {
      lead = 0;
      farthest = x;
      camera.x = inLevel(x);
    },
    follow(x: number, seconds: number) {
      if (dir * (farthest - x) > TURN) dir = -dir;
      if (dir * (x - farthest) > 0) {
        farthest = x;
        lead = approach(lead, dir * LEAD, LEAD_SPEED * seconds);
      }
      camera.x += (inLevel(x + lead) - camera.x) * progress(SIDE_STIFFNESS, seconds);
    },
  };
  camera.snap(targetX);
  return camera;
}
