import { Container, Graphics } from 'pixi.js';
import { HOUSES } from './data/houses';
import { attachKeyboard } from './input/keyboard';
import { createLoop } from './loop';
import { drawPlayer } from './render/actors/player';
import { createApp } from './render/app';
import { createBackdrop } from './render/backdrop';
import { createCamera } from './render/camera';
import { createHouseView } from './render/house';
import { createHud } from './render/hud';
import { createHouse, stepHouse } from './sim/house/step';

const { app, world } = await createApp();
const readInput = attachKeyboard(window);

window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyF' || event.repeat) return;
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch((error: unknown) => console.warn('Fullscreen unavailable', error));
});

const startHouse = () => createHouse(HOUSES[0]!);
const game = { state: startHouse() };
// Lets the browser tests read and set the state.
if (import.meta.env.DEV) Object.assign(window, { __game: game });

const { layout } = game.state;
const backdrop = createBackdrop(layout.height);
const house = createHouseView(game.state);
const playerView = new Graphics();
const level = new Container();
level.addChild(house.view, playerView);
const hud = createHud();
world.addChild(backdrop.view, level, hud.view);
const camera = createCamera(layout.height, game.state.player.y);

let previous = { ...game.state.player };
let jumpHeld = false;

/** After a teleport there is nothing to interpolate from. */
function cut() {
  previous = { ...game.state.player };
  camera.snap(previous.y);
}

const advance = createLoop(() => {
  const input = readInput();
  if (game.state.status === 'complete' && input.jump && !jumpHeld) {
    game.state = startHouse();
    // This press restarts the house, so it is not a jump as well.
    game.state.player.jumpHeld = true;
    cut();
  }
  jumpHeld = input.jump;
  previous = { ...game.state.player };
  const events = stepHouse(game.state, input);
  if (events.some((e) => e.type === 'respawned')) cut();
});

app.ticker.add((ticker) => {
  const seconds = ticker.elapsedMS / 1000;
  const alpha = advance(seconds);
  const { state } = game;
  const lerp = (key: 'x' | 'y' | 'phase') => previous[key] + (state.player[key] - previous[key]) * alpha;
  const shown = { ...state.player, x: lerp('x'), y: lerp('y'), phase: lerp('phase') };
  camera.follow(shown.y, seconds);
  level.y = -camera.y;
  backdrop.scroll(camera.y);
  house.update(state, seconds);
  drawPlayer(playerView, shown, state.wiring);
  hud.update(state);
});
