import { isWebGLSupported } from 'pixi.js';
import { readAddress, startAt } from './address';
import { createLibrary } from './audio/library';
import { openOutput } from './audio/output';
import { createSound } from './audio/sound';
import { attachFullscreen } from './fullscreen';
import { attachDevices } from './input/devices';
import { onHotkey } from './input/hotkey';
import { attachPointer } from './input/pointer';
import { createTouch } from './input/touch';
import { createTouchWire } from './input/touch-wire';
import { createMenus } from './menus';
import { createSlowWatch } from './pace';
import { createPlay } from './play';
import { createApp } from './render/app';
import { createMutedSign } from './render/muted-sign';
import { showPace } from './render/pace-line';
import { createSlowHint } from './render/slow-hint';
import { createTitleScene } from './render/title-scene';
import { createTouchControls } from './render/touch-controls';
import { openSave } from './save';
import { attachSourceLink } from './source-link';
import { MENUS, type Action } from './ui/menu';
import { WORDS } from './ui/words';

if (!isWebGLSupported()) {
  const reason = document.createElement('p');
  reason.textContent = 'Blackout needs WebGL, which this browser does not offer. Turn on hardware acceleration in its settings, or try another browser.';
  document.body.append(reason);
  throw new Error('No WebGL');
}

const address = readAddress(location.search);
const save = openSave(() => localStorage);
let settings = { ...save.data.settings, ...(address.quality && { quality: address.quality }) };
const { app, world, use } = await createApp(settings.quality);
const newSeed = () => address.seed ?? Date.now();

const library = createLibrary();
const sound = createSound(() => openOutput(library), settings);
/** Not every key counts for the browser: Esc does not. */
const unlock = () => (navigator.userActivation?.hasBeenActive ?? true) && sound.unlock();
// Before anything else reacts to them. A gamepad gives commands only.
for (const type of ['keydown', 'pointerdown', 'pointerup', 'click'] as const) window.addEventListener(type, unlock, true);
const [touch, touchWire] = [createTouch(), createTouchWire()];
const stage = () => play.state?.stage;
const devices = attachDevices(
  window,
  {
    command(command) {
      unlock();
      menus.command(command);
    },
    unplugged: () => menus.interrupt(),
  },
  { read: () => touchWire.apply(touch.read(), stage()) },
);
const touchControls = createTouchControls(touch, {
  cable: () => touchWire.toggle(stage()),
  pause: () => menus.command('escape'),
});
document.body.append(touchControls.view);
const fullscreen = attachFullscreen(() => menus.interrupt());
const play = createPlay(app.renderer, save, devices.read, sound.hear);
play.use(settings);
let title: ReturnType<typeof createTitleScene> | null = null;

function act(action: Action) {
  switch (action.type) {
    case 'play':
      title?.destroy();
      title = null;
      return play.begin(startAt(action.index), newSeed());
    case 'again':
      return play.again(newSeed());
    case 'quit':
      play.leave();
      return showTitle();
    case 'fullscreen':
      return fullscreen.toggle();
    case 'set':
      // What the address asks for is not saved.
      settings = { ...settings, ...action.change };
      save.change({ settings: { ...save.data.settings, ...action.change } });
      sound.use(settings);
      mutedSign.visible = settings.muted;
      if (settings.quality === 'low') slowHint.hide();
      use(settings.quality);
      return play.use(settings);
  }
}

const menus = createMenus(address.start ? MENUS.none : MENUS.title, {
  save,
  facts: () => ({ settings, isFullscreen: fullscreen.isOn(), reached: save.data.reached }),
  status: () => play.state?.status,
  act,
  tick: sound.tick,
  turned(isOpen) {
    devices.letGo();
    pointer.show(false);
    play.pause(isOpen);
  },
});
const pointer = attachPointer(app.canvas, {
  move(x, y) {
    if (menus.menu.length === 0) return;
    pointer.show(true);
    menus.pointAt(x, y);
  },
  click: menus.click,
});
pointer.show(false);
const sourceLink = attachSourceLink(document.querySelector<HTMLElement>('#source')!);
window.addEventListener('blur', menus.interrupt);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) menus.interrupt();
  sound.hide(document.hidden);
});
onHotkey(window, 'KeyM', () => act({ type: 'set', change: { muted: !settings.muted } }));

function showTitle() {
  title = createTitleScene();
  world.addChildAt(title.view, 0);
}
const mutedSign = createMutedSign();
mutedSign.visible = settings.muted;
const slowHint = createSlowHint();
const isSlow = createSlowWatch();
world.addChild(play.view, menus.view, mutedSign, slowHint.view);
if (address.showsPace) showPace(app, () => settings.quality);
if (address.start) play.begin(address.start, newSeed());
else showTitle();

// Lets the browser tests read and set the state, and stop the time.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __game: {
      get state() {
        return play.state;
      },
      get menu() {
        return menus.menu;
      },
      ticker: app.ticker,
    },
  });
}

app.ticker.add((ticker) => {
  const seconds = ticker.elapsedMS / 1000;
  devices.update(seconds);
  const device = devices.device();
  if (title) {
    // Hardly anything is seen of it behind How to play, which has enough to draw by itself.
    title.view.visible = menus.menu.at(-1)?.screen !== 'help';
    title.update(seconds);
  }
  const isPaused = menus.menu.length > 0;
  if (!isPaused) play.update(seconds, WORDS[device]);
  // Under the menus of the title there is no game that could stand still.
  sound.update(play.state, isPaused && play.state !== null, seconds);
  menus.update(device, seconds);
  touchControls.update(device === 'touch' && menus.menu.length === 0 ? play.state : null, touchWire.isOn(stage()));
  sourceLink.show(menus.menu.at(-1)?.screen === 'title');
  if (settings.quality === 'high' && !save.data.wasHinted && isSlow(isPaused ? null : play.scene, seconds)) {
    save.change({ wasHinted: true });
    slowHint.show();
  }
  // In a pause it stays, for that is where the settings are.
  if (!isPaused) slowHint.update(seconds);
});
