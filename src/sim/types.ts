/** What the player is holding right now. The sim itself detects presses and releases. */
export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  wire: boolean;
}

export const noInput: Readonly<Input> = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  wire: false,
};
