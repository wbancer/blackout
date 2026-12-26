import { DT } from './sim/constants';

/** Longest frame that is simulated in full; time beyond it is dropped, so a stall cannot snowball. */
export const MAX_FRAME_SECONDS = 0.1;

/**
 * Returns `advance(elapsedSeconds)`: runs `step` once per whole DT elapsed and returns
 * alpha in [0, 1), how far the display is between the last step and the next one.
 */
export function createLoop(step: () => void): (elapsedSeconds: number) => number {
  let pending = 0;
  return (elapsedSeconds) => {
    pending += Math.min(elapsedSeconds, MAX_FRAME_SECONDS);
    while (pending >= DT) {
      pending -= DT;
      step();
    }
    return pending / DT;
  };
}
