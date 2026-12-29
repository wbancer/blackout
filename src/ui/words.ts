import type { ScreenName } from './menu';

/** What the player has used last. All words that name a key name one of it. */
export type Device = 'keyboard' | 'gamepad' | 'touch';

const KEYS = {
  keyboard: { move: 'arrows', jump: 'Space', wire: 'Shift', toLay: 'Hold Shift', anyWire: 'Shift/X', back: 'Esc', pause: 'Esc', mute: 'M' },
  /** It has no key to mute. */
  gamepad: { move: 'stick', jump: 'A', wire: 'X', toLay: 'Hold X', anyWire: 'X/RT', back: 'B', pause: 'Start', mute: '' },
  /** Named as the controls on the screen are. */
  touch: { move: 'stick', jump: 'Jump', wire: 'Cable', toLay: 'Turn on Cable', anyWire: 'Cable', back: 'Back', pause: 'Pause', mute: '' },
} satisfies Record<Device, Record<string, string>>;

export type Keys = Readonly<Record<keyof (typeof KEYS)[Device], string>>;

const GAP = '    ';

const wordsWith = (keys: Keys) => ({
  keys,
  /** In the status bar. */
  house: `Move: ${keys.move}${GAP}Jump: ${keys.jump}${GAP}Down: duck\nHold ${keys.anyWire}: lay cable, + Up/Down: connect`,
  sewer: `Move: ${keys.move}${GAP}Jump: ${keys.jump}${GAP}Down: duck\nUp/Down at a ladder: climb`,
  ladder: `${keys.jump} + Left/Right: jump off the ladder`,
  socket: { down: `${keys.toLay} + Down: connect lamp`, up: `${keys.toLay} + Up: connect appliance` },
  /** At a socket while no cable is being laid, if that comes first. */
  socketFirst: '',
  batWhileWiring: 'Bat! Let go of Wire and duck',
  /** Where the game waits. */
  goOn: `${keys.jump}: down into the sewer`,
  over: `${keys.jump}: new game${GAP}${keys.back}: title`,
  /** All of them, for How to play. */
  controls: [`Move: ${keys.move}`, `Jump: ${keys.jump}`, 'Duck: Down', `Lay cable: hold ${keys.anyWire}`, `Pause: ${keys.pause}`, ...(keys.mute ? [`Mute: ${keys.mute}`] : [])].join(GAP),
});

export type Words = ReturnType<typeof wordsWith>;

/** There the cable has a switch instead of a key to hold, and a tap goes on. */
const TOUCH: Words = {
  ...wordsWith(KEYS.touch),
  house: `Stick: move, duck${GAP}Jump: jump\nCable on: lay cable, + Up/Down: connect`,
  sewer: `Stick: move, duck, climb${GAP}Jump: jump`,
  socket: { down: 'Down: connect lamp', up: 'Up: connect appliance' },
  socketFirst: 'Turn on Cable to connect',
  batWhileWiring: 'Bat! Duck',
  goOn: 'Tap: down into the sewer',
  over: `Tap: new game${GAP}Pause: title`,
  controls: ['Left thumb: stick to move, climb and duck', 'Jump: longer is higher', 'Cable: on or off'].join(GAP),
};

export const WORDS: Record<Device, Words> = { keyboard: wordsWith(KEYS.keyboard), gamepad: wordsWith(KEYS.gamepad), touch: TOUCH };

/** The keys that help in a menu, for the note below it. */
export function noteOf(screen: ScreenName, device: Device): string {
  if (device === 'touch') return 'Tap to choose';
  const { jump, back, mute } = KEYS[device];
  const [choose, confirm, goBack] = ['Up/Down: choose', `${jump}: confirm`, `${back}: back`];
  const notes: Record<ScreenName, string[]> = {
    title: [choose, confirm],
    houses: [choose, confirm, goBack],
    help: ['Left/Right: turn the page', goBack],
    scores: [confirm, goBack],
    settings: [choose, 'Left/Right: change', goBack],
    pause: [choose, confirm, `${back}: continue`],
  };
  return notes[screen].join(GAP) + (screen === 'title' && device === 'keyboard' ? `\nF: full screen${GAP}${mute}: mute` : '');
}
