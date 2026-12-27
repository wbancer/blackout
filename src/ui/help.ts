import type { Keys } from './words';

/** What is to be seen on a card. */
export type HelpPicture =
  | 'cable' | 'socket' | 'live' | 'tv' | 'exit'
  | 'caterpillar' | 'rat' | 'bat' | 'spider' | 'spark'
  | 'lamp' | 'number' | 'raft'
  | 'crocodile' | 'egg' | 'battery';

export interface HelpCard {
  picture: HelpPicture;
  text(keys: Keys): string;
}

/** How to play, page by page: a picture and one short line each. */
export const HELP: readonly { title: string; cards: readonly HelpCard[] }[] = [
  {
    title: 'the houses',
    cards: [
      { picture: 'cable', text: ({ wire }) => `Hold ${wire} and walk to lay cable` },
      { picture: 'socket', text: ({ wire }) => `${wire} + Up or Down: connect each socket` },
      { picture: 'live', text: () => 'All connected: it is live and zaps vermin' },
      { picture: 'tv', text: () => 'A TV walks off: catch it for an extra life' },
      { picture: 'exit', text: () => 'All live: press Down at the hatch' },
      { picture: 'caterpillar', text: () => 'Caterpillar: chews. Jump on it' },
      { picture: 'rat', text: () => 'Rat: chews. Kick it from behind' },
      { picture: 'bat', text: () => 'Bat: carries you off. Duck' },
      { picture: 'spider', text: () => 'Spider: kills. Beware of its thread' },
      { picture: 'spark', text: () => 'Spark: kills. Duck while it passes' },
    ],
  },
  {
    title: 'the sewer',
    cards: [
      { picture: 'lamp', text: () => 'Your lamp finds the unseen walls' },
      { picture: 'number', text: () => 'Climb up where the number fits your key' },
      { picture: 'raft', text: () => 'Water kills: ride across on the raft' },
      { picture: 'crocodile', text: () => 'Only the jaws bite: run and jump over' },
      { picture: 'egg', text: () => 'Light an egg: extra life, or a flying beast' },
      { picture: 'battery', text: () => 'Empty costs a life. Each house refills it' },
    ],
  },
];
