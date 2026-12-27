/** A key that does something at any time, whatever else is going on. */
export function onHotkey(target: EventTarget, code: string, act: () => void): void {
  target.addEventListener('keydown', (event) => {
    const { code: pressed, repeat, ctrlKey, metaKey } = event as KeyboardEvent;
    if (pressed === code && !repeat && !ctrlKey && !metaKey) act();
  });
}
