import { HOUSES, startFrom } from './data/houses';
import { attachKeyboard } from './input/keyboard';
import { createLoop } from './loop';
import { createApp } from './render/app';
import { createHud } from './render/hud';
import { createScene } from './render/scene';
import { createGame, stepGame, win } from './sim/game';

const { app, world } = await createApp();
const readInput = attachKeyboard(window);

window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyF' || event.repeat) return;
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch((error: unknown) => console.warn('Fullscreen unavailable', error));
});

// `?seed=5` fixes all chance, `?ending` shows the ending at once, and `?quality=low` spares the graphics card.
const address = new URLSearchParams(location.search);
const seed = address.get('seed');
const quality = address.get('quality') === 'low' ? 'low' : 'high';
const state = createGame(HOUSES, seed === null ? Date.now() : Number(seed), ...startFrom(location.search));
if (address.has('ending')) win(state);
// Lets the browser tests read and set the state, and stop the time.
if (import.meta.env.DEV) Object.assign(window, { __game: { state, ticker: app.ticker } });

let scene = createScene(state, app.renderer, quality);
const hud = createHud();
world.addChild(scene.view, hud.view);

const advance = createLoop(() => {
  scene.remember();
  for (const event of stepGame(state, readInput())) {
    if (event.type === 'houseStarted' || event.type === 'sewerStarted' || event.type === 'won') {
      scene.destroy();
      scene = createScene(state, app.renderer, quality);
      world.addChildAt(scene.view, world.getChildIndex(hud.view));
    } else scene.react(event);
  }
});

app.ticker.add((ticker) => {
  const seconds = ticker.elapsedMS / 1000;
  // First, because it may replace the scene.
  const alpha = advance(seconds);
  hud.update(state, seconds);
  scene.view.visible = !hud.hidesLevel();
  if (scene.view.visible) scene.update(alpha, seconds);
});
