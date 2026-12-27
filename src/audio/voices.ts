export const MOST_VOICES = 24;
/** The same sound is not begun again within this time. */
const APART_SECONDS = 0.04;

interface Request {
  sound: string;
  loudness: number;
  seconds: number;
}
interface Voice {
  loudness: number;
  until: number;
  stop(): void;
}

/** Sees to it that never too many sounds are heard at once. */
export function createVoices() {
  let busy: Voice[] = [];
  const begun = new Map<string, number>();
  return {
    /**
     * Asks for a voice at the time `now`, while so many others are taken by what lasts. If there is one, it returns a
     * function that has to be told how to stop the sound: the quietest makes room for a louder one.
     */
    ask({ sound, loudness, seconds }: Request, now: number, lasting: number): ((voice: { stop(): void }) => void) | null {
      if (now - (begun.get(sound) ?? -Infinity) < APART_SECONDS) return null;
      busy = busy.filter((voice) => voice.until > now);
      if (busy.length + lasting >= MOST_VOICES) {
        const quietest = busy.reduce<Voice | undefined>((a, b) => (a && a.loudness <= b.loudness ? a : b), undefined);
        if (!quietest || quietest.loudness >= loudness) return null;
        quietest.stop();
        busy = busy.filter((voice) => voice !== quietest);
      }
      begun.set(sound, now);
      return ({ stop }) => void busy.push({ loudness, until: now + seconds, stop });
    },
    stopAll() {
      for (const voice of busy) voice.stop();
      busy = [];
    },
  };
}
