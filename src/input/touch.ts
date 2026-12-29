import { noInput, type Input } from '../sim/types';

// Lengths are in pixels of the page: thumbs do not shrink with the picture.

/** How far the knob goes from the middle of the stick. */
export const STICK_R = 56;
/** So far it does nothing yet. */
const DEAD_R = 14;
/** Degrees from the horizontal up to which it is only sideways, and from which on it is only up or down. */
const [SIDEWAYS, UPRIGHT] = [35, 60];

type Directions = Pick<Input, 'left' | 'right' | 'up' | 'down'>;

/** What the stick holds with the knob so far from its middle. */
export function directionsAt(dx: number, dy: number): Directions {
  const isOut = Math.hypot(dx, dy) >= DEAD_R;
  const steepness = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  const [isSideways, isUpright] = [isOut && steepness < UPRIGHT, isOut && steepness > SIDEWAYS];
  return { left: isSideways && dx < 0, right: isSideways && dx > 0, up: isUpright && dy < 0, down: isUpright && dy > 0 };
}

/** The middle of the stick on the page, and how far the knob is from it. */
export interface Stick {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** The thumbs on the stick and on Jump, each known by the number of its touch. */
export function createTouch() {
  let stick: (Stick & { id: number }) | null = null;
  let jumping: number | null = null;
  /** Since the last read, so that a tap shorter than a step still counts for one read. */
  let isTapped = false;
  return {
    get stick(): Stick | null {
      if (!stick) return null;
      const { id: _, ...seen } = stick;
      return seen;
    },
    get isJumping() {
      return jumping !== null;
    },
    /** The stick appears where the thumb lands. */
    press(control: 'stick' | 'jump', id: number, x: number, y: number) {
      if (control === 'stick') stick ??= { id, x, y, dx: 0, dy: 0 };
      else {
        jumping ??= id;
        isTapped = true;
      }
    },
    /** Beyond its edge, the thumb takes the stick along. */
    move(id: number, x: number, y: number) {
      if (stick?.id !== id) return;
      const [dx, dy] = [x - stick.x, y - stick.y];
      const share = Math.min(1, STICK_R / (Math.hypot(dx, dy) || 1));
      stick = { id, x: x - dx * share, y: y - dy * share, dx: dx * share, dy: dy * share };
    },
    lift(id: number) {
      if (stick?.id === id) stick = null;
      if (jumping === id) jumping = null;
    },
    letGo() {
      stick = null;
      jumping = null;
      isTapped = false;
    },
    read(): Input {
      const input = { ...noInput, ...(stick && directionsAt(stick.dx, stick.dy)), jump: jumping !== null || isTapped };
      isTapped = false;
      return input;
    },
  };
}
