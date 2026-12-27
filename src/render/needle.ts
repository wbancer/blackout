import { DT } from '../sim/constants';

/** Angle between two digits of a dial. */
const DIGIT = Math.PI / 5;
/** Swings of the needle in radians per second, and how much of them is lost: a little overshoot is left. */
const SPEED = 15;
const DAMPING = 0.55;

/** Angle of a needle that is pulled to its digit by a spring, always the short way round. */
export function createNeedle() {
  let angle = 0;
  let speed = 0;
  return {
    /** Returns the new angle; 0 is at the top, clockwise. */
    update(digit: number, seconds: number): number {
      // In small steps, or the spring would throw it farther and farther.
      for (let left = Math.min(seconds, 0.5); left > 0; left -= DT) {
        const dt = Math.min(left, DT);
        const missing = Math.atan2(Math.sin(digit * DIGIT - angle), Math.cos(digit * DIGIT - angle));
        speed += (SPEED ** 2 * missing - 2 * DAMPING * SPEED * speed) * dt;
        angle += speed * dt;
      }
      return angle;
    },
  };
}
