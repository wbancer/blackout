import { noInput, type Input } from '../sim/types';

const ACTIONS = Object.keys(noInput) as (keyof Input)[];

const eachAction = (isHeld: (action: keyof Input) => boolean): Input =>
  Object.fromEntries(ACTIONS.map((action) => [action, isHeld(action)])) as unknown as Input;

/** Holds what at least one of them holds. */
export const joinInputs = (...inputs: Input[]): Input => eachAction((action) => inputs.some((input) => input[action]));

/** Passes on what `read` gives. Once closed, it holds back whatever is held at that moment until it has been let go of. */
export function createGate(read: () => Input) {
  let blocked: Input = noInput;
  return {
    close() {
      blocked = read();
    },
    /** To be told when something is let go of: it may be held again before the next `read`. */
    letGo(action: keyof Input) {
      blocked = { ...blocked, [action]: false };
    },
    read(): Input {
      const held = read();
      blocked = eachAction((action) => blocked[action] && held[action]);
      return eachAction((action) => held[action] && !blocked[action]);
    },
  };
}
