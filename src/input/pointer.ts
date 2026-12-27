import { WORLD_W } from '../sim/constants';

/** Tells where on `canvas` the mouse is moved and clicked, in world units. It is hidden until it moves where that is allowed. */
export function attachPointer(canvas: HTMLCanvasElement, on: { move(x: number, y: number): void; click(x: number, y: number): void }) {
  const listen = (type: 'pointermove' | 'click', tell: (x: number, y: number) => void) =>
    canvas.addEventListener(type, ({ clientX, clientY }) => {
      const { left, top, width } = canvas.getBoundingClientRect();
      const scale = WORLD_W / width;
      tell((clientX - left) * scale, (clientY - top) * scale);
    });
  listen('pointermove', on.move);
  listen('click', on.click);
  return { show: (isShown: boolean) => void (document.body.style.cursor = isShown ? 'default' : 'none') };
}
