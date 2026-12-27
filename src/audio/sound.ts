import { MOST_VOLUME, type Settings } from '../save';
import type { GameEvent, GameState } from '../sim/game';
import type { Cue } from './cue';
import { createEar } from './ear';
import { lastingOf, type Levels } from './lasting';
import type { MenuSound } from './menu-sound';
import { tuneOf, TUNES, type TuneName } from './tunes';

/** The loudspeakers. The game and the menus have one of their own each, so that the game can stand still under a menu. */
export interface Output {
  play(cue: Cue): void;
  tick(sound: MenuSound): void;
  /** Stops whatever `play` has begun. */
  hush(): void;
  /** Everything that lasts, once per frame. */
  hold(levels: Levels): void;
  /** The music that is wanted, once per frame, and where in it we are if it has yet to begin. */
  turn(tune: TuneName | null, seconds: number): void;
  /** Whether a few notes are to be heard with the menu, once per frame. */
  sample(isWanted: boolean): void;
  volumes(volumes: Volumes): void;
  /** Which of them are to be heard at all. The others stop where they are. */
  run(which: { game: boolean; menu: boolean }): void;
}

export interface Volumes {
  sound: number;
  music: number;
}

/** So long does one listen to a new volume of the music. */
const SAMPLE_SECONDS = 2.5;

/** Equal steps are to sound alike. */
const gainOf = (value: number) => (value / MOST_VOLUME) ** 1.5;

export const volumesOf = ({ sound, music, muted }: Settings): Volumes => (muted ? { sound: 0, music: 0 } : { sound: gainOf(sound), music: gainOf(music) });

/** All that is heard. `open`: the way to the loudspeakers, which the browser only allows after a key or a click; null if there is none. */
export function createSound(open: () => Output | null, settings: Settings) {
  const ear = createEar();
  let output: Output | null = null;
  let isTried = false;
  let { music } = settings;
  let volumes = volumesOf(settings);
  let isPaused = false;
  let isHidden = false;
  let game: GameState | null = null;
  let tune: TuneName | null = null;
  /** Since this music was first wanted. */
  let since = 0;
  /** How long a sample of the music is still to be heard. */
  let sampleFor = 0;

  const run = () => output?.run({ game: !isPaused && !isHidden, menu: !isHidden });

  return {
    /** To be called at each key or click. */
    unlock() {
      if (!isTried) {
        isTried = true;
        try {
          output = open();
        } catch (error) {
          console.warn('No sound', error);
        }
        output?.volumes(volumes);
      }
      run();
    },
    use(next: Settings) {
      // The music of the game itself stands still in a pause.
      if (isPaused && next.music !== music) sampleFor = SAMPLE_SECONDS;
      music = next.music;
      volumes = volumesOf(next);
      output?.volumes(volumes);
    },
    /** To be called after each step of the game. Nothing is kept until there is an output. */
    hear(state: GameState, events: readonly GameEvent[]) {
      for (const cue of ear.hear(state, events)) output?.play(cue);
    },
    tick: (sound: MenuSound) => output?.tick(sound),
    /** In a hidden tab no frame is drawn, so it has to be told at once. */
    hide(isNowHidden: boolean) {
      isHidden = isNowHidden;
      run();
    },
    /** Once per frame. `state`: null while the title is shown. */
    update(state: GameState | null, isNowPaused: boolean, seconds: number) {
      isPaused = isNowPaused;
      run();
      sampleFor = isPaused ? Math.max(0, sampleFor - seconds) : 0;
      output?.sample(sampleFor > 0);
      if (isPaused) return;
      if (state !== game) output?.hush();
      game = state;
      const wanted = tuneOf(state);
      since = wanted === tune ? since + seconds : 0;
      tune = wanted;
      output?.hold(lastingOf(state));
      // Only what belongs to a picture has to be where that is.
      output?.turn(tune, tune && TUNES[tune].isEndless ? 0 : since);
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
