import { UPDATE_PRIORITY, type Application, type WebGLRenderer } from 'pixi.js';
import { createPace } from '../pace';
import type { Quality } from './light-map';

const EVERY_SECONDS = 0.5;
const STYLE = 'position: fixed; left: 0; bottom: 0; padding: 3px 8px; background: #000c; color: #fff; font: 14px monospace; pointer-events: none';

/** Firefox gives it at once, the others only behind an extension. */
function graphicsCard(gl: WebGL2RenderingContext): string {
  const name: string = gl.getParameter(gl.RENDERER);
  const extension = name.includes('WebKit') && gl.getExtension('WEBGL_debug_renderer_info');
  return extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : name;
}

/** A small line at the lower left that says how fast the game runs, and on what: to be read out, or to send a picture of. */
export function showPace({ ticker, canvas, renderer }: Application, quality: () => Quality): void {
  const line = document.createElement('div');
  line.id = 'pace';
  line.style.cssText = STYLE;
  document.body.append(line);
  const card = graphicsCard((renderer as WebGLRenderer).gl as WebGL2RenderingContext);
  const pace = createPace();
  let [begun, wait] = [0, 0];
  // Around everything else that is done for a frame.
  ticker.add(() => void (begun = performance.now()), undefined, UPDATE_PRIORITY.INTERACTION);
  ticker.add(
    ({ elapsedMS }) => {
      pace.add(elapsedMS / 1000, (performance.now() - begun) / 1000);
      wait -= elapsedMS / 1000;
      if (wait > 0) return;
      wait = EVERY_SECONDS;
      const { fps, slowest, script } = pace.figures();
      line.textContent = [
        `${fps.toFixed(0)} fps`,
        `slowest frame ${slowest.toFixed(0)} ms`,
        `script ${script.toFixed(1)} ms`,
        `${canvas.width}x${canvas.height}`,
        `Graphics: ${quality() === 'high' ? 'High' : 'Low'}`,
        card,
      ].join(' | ');
    },
    undefined,
    UPDATE_PRIORITY.UTILITY,
  );
}
