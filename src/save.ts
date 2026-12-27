import { HOUSES } from './data/houses';
import { addScore, type Score } from './high-scores';
import type { Quality } from './render/light-map';

export interface Settings {
  quality: Quality;
  shake: boolean;
  /** Volumes, 0 to 10. */
  sound: number;
  music: number;
  muted: boolean;
}

export const MOST_VOLUME = 10;

export interface Save {
  settings: Settings;
  /** Number of the farthest house that was ever entered. */
  reached: number;
  /** The best first. */
  scores: readonly Score[];
  /** The hint about slow graphics was shown, and is not to come again. */
  wasHinted?: true;
}

const KEY = 'blackout';
const VERSION = 1;

export const FIRST_SAVE: Readonly<Save> = { settings: { quality: 'high', shake: true, sound: 7, music: 6, muted: false }, reached: HOUSES[0]!.number, scores: [] };

const isVolume = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MOST_VOLUME;
const isHouse = (value: unknown): value is number => HOUSES.some(({ number }) => number === value);
/** Any value as an object whose entries may be missing. */
const fields = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? { ...value } : {});

function isScore(value: unknown): value is Score {
  const { score, reached, from, date } = fields(value);
  return Number.isSafeInteger(score) && (reached === 'all' || isHouse(reached)) && (from === null || isHouse(from)) && typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date);
}

function readSettings(value: unknown): Settings {
  const first = FIRST_SAVE.settings;
  const { quality, shake, sound, music, muted } = fields(value);
  return {
    quality: quality === 'high' || quality === 'low' ? quality : first.quality,
    shake: typeof shake === 'boolean' ? shake : first.shake,
    sound: isVolume(sound) ? sound : first.sound,
    music: isVolume(music) ? music : first.music,
    muted: typeof muted === 'boolean' ? muted : first.muted,
  };
}

/** Reads what is saved. Whatever is missing or damaged is as at first. `storage` may throw, as a browser that forbids it does. */
export function readSave(storage: () => Storage): Save {
  let saved: Record<string, unknown>;
  try {
    saved = fields(JSON.parse(storage().getItem(KEY) ?? 'null'));
  } catch {
    return FIRST_SAVE;
  }
  if (saved.version !== VERSION) return FIRST_SAVE;
  const scores: unknown[] = Array.isArray(saved.scores) ? saved.scores : [];
  return {
    settings: readSettings(saved.settings),
    reached: isHouse(saved.reached) ? saved.reached : FIRST_SAVE.reached,
    scores: scores.filter(isScore).reduce(addScore, [] as Score[]),
    ...(saved.wasHinted === true && { wasHinted: true }),
  };
}

/** What is saved, to be read at any time. Changes are written at once, or only remembered if that is not allowed. */
export function openSave(storage: () => Storage) {
  let data = readSave(storage);
  return {
    get data(): Readonly<Save> {
      return data;
    },
    change(parts: Partial<Save>) {
      data = { ...data, ...parts };
      try {
        storage().setItem(KEY, JSON.stringify({ version: VERSION, ...data }));
      } catch (error) {
        console.warn('Nothing can be saved', error);
      }
    },
  };
}

export type SaveFile = ReturnType<typeof openSave>;
