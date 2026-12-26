import { HOUSES, startIndexFrom } from './data/houses';
import { attachKeyboard } from './input/keyboard';
import { createLoop } from './loop';
import { createApp } from './render/app';
import { createHud } from './render/hud';
import { createScene } from './render/scene';
import { createGame, stepGame } from './sim/game';

const { app, world } = await createApp();
const readInput = attachKeyboard(window);

window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyF' || event.repeat) return;
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch((error: unknown) => console.warn('Fullscreen unavailable', error));
});

const state = createGame(HOUSES, Date.now(), startIndexFrom(location.search));
// Lets the browser tests read and set the state, and stop the time.
if (import.meta.env.DEV) Object.assign(window, { __game: { state, ticker: app.ticker } });

let scene = createScene(state.house);
const hud = createHud();
world.addChild(scene.view, hud.view);

const advance = createLoop(() => {
  scene.remember(state.house);
  for (const event of stepGame(state, readInput())) {
    if (event.type === 'houseStarted') {
      scene.destroy();
      scene = createScene(state.house);
      world.addChildAt(scene.view, world.getChildIndex(hud.view));
    } else scene.react(event, state.house);
  }
});

app.ticker.add((ticker) => {
  const seconds = ticker.elapsedMS / 1000;
  // First, because it may replace the scene.
  const alpha = advance(seconds);
  scene.update(state.house, alpha, seconds);
  hud.update(state, seconds);
});
