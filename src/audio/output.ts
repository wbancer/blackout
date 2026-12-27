import type { Library } from './library';
import { createMixer } from './mixer';
import { SAMPLE_RATE } from './render';
import type { Output } from './sound';

/** The sound fades before it stops, and comes back as softly. */
const FADE_SECONDS = 0.03;

/** A context with a mixer of its own, which can stand still and go on where it was. */
function createDeck(library: Library) {
  const ctx = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
  const mixer = createMixer(ctx, library);
  let isRunning = true;
  let stopping: number | undefined;
  return {
    mixer,
    run(isWanted: boolean) {
      // The browser may have stopped it by itself, or not let it begin yet.
      if (isWanted && ctx.state !== 'running') void ctx.resume();
      if (isWanted === isRunning) return;
      isRunning = isWanted;
      clearTimeout(stopping);
      mixer.fade(isRunning ? 1 : 0, FADE_SECONDS);
      if (!isRunning) stopping = window.setTimeout(() => void ctx.suspend(), 8 * 1000 * FADE_SECONDS);
    },
  };
}

/** The loudspeakers of this computer; null if the browser knows no WebAudio, or does not allow it yet. */
export function openOutput(library: Library | null): Output | null {
  if (!library) return null;
  const [game, menu] = [createDeck(library), createDeck(library)];
  return {
    play: game.mixer.play,
    tick: (sound) => menu.mixer.play({ sound, volume: 1, pan: 0, pitch: 1 }),
    hush: game.mixer.hush,
    hold: game.mixer.hold,
    turn: game.mixer.turn,
    sample: (isWanted) => menu.mixer.turn(isWanted ? 'title' : null, 0),
    volumes(volumes) {
      game.mixer.volumes(volumes);
      menu.mixer.volumes(volumes);
    },
    run(which) {
      game.run(which.game);
      menu.run(which.menu);
    },
  };
}
