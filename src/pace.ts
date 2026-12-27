/** Seconds that the figures tell of. */
const LAST_SECONDS = 3;

/** How fast the game runs, from the length of each frame and the time the script took for it. */
export function createPace() {
  let frames: { seconds: number; script: number }[] = [];
  const sum = (of: 'seconds' | 'script') => frames.reduce((total, frame) => total + frame[of], 0);
  return {
    add(seconds: number, script: number) {
      frames.push({ seconds, script });
      while (sum('seconds') - frames[0]!.seconds >= LAST_SECONDS) frames.shift();
    },
    /** Of the last seconds. Times are in milliseconds. */
    figures() {
      const count = frames.length;
      if (count === 0) return { fps: 0, slowest: 0, script: 0 };
      return { fps: count / sum('seconds'), slowest: 1000 * Math.max(...frames.map((frame) => frame.seconds)), script: (1000 * sum('script')) / count };
    },
  };
}

/** A game that runs slower than this for so long is slow. */
const SLOW_FPS = 45;
const SLOW_SECONDS = 5;
/** At first a scene is still being drawn for the first time. */
const FIRST_SECONDS = 5;
/** A frame that takes longer is none: the tab was hidden, or the computer asleep. */
const LONGEST_FRAME = 1;

/** Tells, called once per frame, whether the game is slow. `scene`: what is played, or null for a pause; a new one is given time to begin. */
export function createSlowWatch() {
  let last: object | null = null;
  let age = 0;
  let slowFor = 0;
  /** The frames are counted second by second. */
  let second = { frames: 0, seconds: 0 };
  return (scene: object | null, seconds: number): boolean => {
    if (!scene || scene !== last || seconds > LONGEST_FRAME) {
      [last, age, slowFor, second] = [scene, 0, 0, { frames: 0, seconds: 0 }];
      return false;
    }
    age += seconds;
    if (age < FIRST_SECONDS) return false;
    second = { frames: second.frames + 1, seconds: second.seconds + seconds };
    if (second.seconds < 1) return false;
    slowFor = second.frames / second.seconds < SLOW_FPS ? slowFor + second.seconds : 0;
    second = { frames: 0, seconds: 0 };
    return slowFor >= SLOW_SECONDS;
  };
}
