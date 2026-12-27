import { onHotkey } from './input/hotkey';

/** Full screen, switched by F or from the settings. `onLeft`: the player has left it with a key of the browser. */
export function attachFullscreen(onLeft: () => void) {
  const isOn = () => document.fullscreenElement !== null;
  let isAsked = false;
  function toggle() {
    isAsked = isOn();
    const change = isOn() ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((error: unknown) => console.warn('Fullscreen unavailable', error));
  }
  onHotkey(window, 'KeyF', toggle);
  document.addEventListener('fullscreenchange', () => {
    if (!isOn() && !isAsked) onLeft();
    isAsked = false;
  });
  return { isOn, toggle };
}
