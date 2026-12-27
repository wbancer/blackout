import { Container, Graphics } from 'pixi.js';
import { WORLD_H, WORLD_W } from '../sim/constants';
import type { GameState } from '../sim/game';
import { approach } from '../sim/player';
import type { Words } from '../ui/words';
import { createBlackout } from './blackout';
import { ARRIVAL_SECONDS, overlayText } from './overlay-text';
import { AMBER, CREAM, createText, LIVE_GREEN, verticalFade } from './paint';

const NIGHT = 0x04060f;
/** How dark the veil is that lies over the picture. */
const VEIL = { houseComplete: 0.72, playing: 0, gameOver: 0, won: 0 } as const;
/** In so many seconds a veil comes or goes. */
const FADE_SECONDS = 0.35;
/** Where the words stand: over the roofs in the ending, below the sign of the city, and out of his way while the game goes on. */
const MIDDLE = { houseComplete: WORLD_H / 2, playing: 300, gameOver: 640, won: 200 } as const;
const BAND_H = 210;
/** Words that do not stop him are smaller. */
const PASSING_SCALE = 0.78;

/** The words over the picture, on a calm dark veil. */
export function createOverlay() {
  const view = new Container();
  const veil = new Graphics().rect(0, 0, WORLD_W, WORLD_H).fill(NIGHT);
  veil.alpha = 0;
  const words = new Container();
  words.x = WORLD_W / 2;
  // Darker right behind the words, without any edge.
  const band = new Graphics().rect(-WORLD_W / 2, -BAND_H, WORLD_W, BAND_H).fill(verticalFade(NIGHT, 0, NIGHT, 0.7)).rect(-WORLD_W / 2, 0, WORLD_W, BAND_H).fill(verticalFade(NIGHT, 0.7, NIGHT, 0));
  words.addChild(band);
  const line = (y: number, fontSize: number, fill: number) => {
    const text = createText({ fontSize, fill, fontWeight: 'bold', stroke: { color: NIGHT, width: 8, join: 'round' } });
    text.anchor.set(0.5);
    text.y = y;
    words.addChild(text);
    return text;
  };
  const title = line(-62, 76, CREAM);
  const score = line(20, 44, LIVE_GREEN);
  const prompt = line(92, 36, AMBER);
  view.addChild(veil, words);

  let city: ReturnType<typeof createBlackout> | null = null;
  let place: unknown;
  let status: GameState['status'] | undefined;
  /** Since he has come to the present place, or since the status has changed. */
  let seconds = 0;

  function showCity() {
    if (status !== 'gameOver') {
      city?.view.destroy({ children: true });
      city = null;
      return;
    }
    if (!city) view.addChildAt((city = createBlackout()).view, 0);
    city.view.alpha = Math.min(1, seconds / FADE_SECONDS);
    city.update(seconds);
  }

  return {
    view,
    isOpaque: () => city !== null && city.view.alpha === 1,
    update(state: GameState, passed: number, keys: Words, isBest: boolean) {
      seconds += passed;
      if (state.stage !== place || state.status !== status) seconds = 0;
      [place, status] = [state.stage, state.status];
      showCity();
      veil.alpha = approach(veil.alpha, VEIL[status], passed / FADE_SECONDS);
      // Drawn even where nothing is seen of it, it would cost as much as when it is black.
      veil.visible = veil.alpha > 0;
      const text = overlayText(state, seconds, keys, isBest);
      words.visible = text !== null;
      if (!text) return;
      words.y = MIDDLE[status];
      const isPassing = status === 'playing';
      band.visible = status !== 'won';
      band.scale.y = isPassing ? 0.5 : 1;
      // It must not hide what he may have to fear while the game goes on.
      band.alpha = isPassing ? 0.5 : 1;
      band.y = isPassing ? title.y : 0;
      title.scale.set(isPassing ? PASSING_SCALE : 1);
      title.text = text.title;
      score.text = text.score;
      prompt.text = text.prompt;
      words.alpha = isPassing && state.stage.player.mode !== 'dead' ? Math.min(1, 3 * (1 - seconds / ARRIVAL_SECONDS)) : 1;
    },
  };
}
