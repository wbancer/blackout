import { expect, it } from 'vitest';
import { onHotkey } from '../src/input/hotkey';

const press = (target: EventTarget, code: string, more = {}) => target.dispatchEvent(Object.assign(new Event('keydown'), { code }, more));

it('a hotkey acts once each time it is pressed, and leaves shortcuts to the browser', () => {
  const target = new EventTarget();
  let count = 0;
  onHotkey(target, 'KeyM', () => count++);
  press(target, 'KeyM');
  press(target, 'KeyM', { repeat: true });
  press(target, 'KeyF');
  press(target, 'KeyM', { ctrlKey: true });
  press(target, 'KeyM', { metaKey: true });
  expect(count).toBe(1);
});
