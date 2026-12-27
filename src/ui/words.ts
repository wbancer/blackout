import type { ScreenName } from './menu';

/** What the player has used last. All words that name a key name one of it. */
export type Device = 'keyboard' | 'gamepad';

const KEYS = {
  keyboard: { move: 'arrows', jump: 'Space', wire: 'Shift', anyWire: 'Shift/X', back: 'Esc', pause: 'Esc', mute: 'M' },
  /** It has no key to mute. */
  gamepad: { move: 'stick', jump: 'A', wire: 'X', anyWire: 'X/RT', back: 'B', pause: 'Start', mute: '' },
} satisfies Record<Device, Record<string, string>>;

export type Keys = Readonly<Record<keyof (typeof KEYS)[Device], string>>;

const GAP = '    ';

const wordsWith = (keys: Keys) => ({
  keys,
  /** In the status bar. */
  house: `Move: ${keys.move}${GAP}Jump: ${keys.jump}${GAP}Down: duck\nHold ${keys.anyWire}: lay cable, + Up/Down: connect`,
  sewer: `Move: ${keys.move}${GAP}Jump: ${keys.jump}${GAP}Down: duck\nUp/Down at a ladder: climb`,
  ladder: `${keys.jump} + Left/Right: jump off the ladder`,
  socket: { down: `Hold ${keys.wire} + Down: connect lamp`, up: `Hold ${keys.wire} + Up: connect appliance` },
  /** Where the game waits. */
  goOn: `${keys.jump}: down into the sewer`,
  over: `${keys.jump}: new game${GAP}${keys.back}: title`,
  /** All of them, for How to play. */
  controls: [`Move: ${keys.move}`, `Jump: ${keys.jump}`, 'Duck: Down', `Lay cable: hold ${keys.anyWire}`, `Pause: ${keys.pause}`, ...(keys.mute ? [`Mute: ${keys.mute}`] : [])].join(GAP),
});

export type Words = ReturnType<typeof wordsWith>;

export const WORDS: Record<Device, Words> = { keyboard: wordsWith(KEYS.keyboard), gamepad: wordsWith(KEYS.gamepad) };

/** The keys that help in a menu, for the note below it. */
export function noteOf(screen: ScreenName, device: Device): string {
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
