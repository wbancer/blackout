import { expect, test } from '@playwright/test';
import { open, pass, wire } from './game';

test('never writes shapes into storage that the graphics card may still be reading', async ({ page }) => {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const { bufferSubData } = gl;
    const shapes: number[] = [gl.ARRAY_BUFFER, gl.ELEMENT_ARRAY_BUFFER, gl.COPY_WRITE_BUFFER];
    Object.assign(window, { rewrites: 0 });
    gl.bufferSubData = function (this: WebGL2RenderingContext, ...args: unknown[]) {
      if (shapes.includes(args[0] as number)) (window as unknown as { rewrites: number }).rewrites++;
      Reflect.apply(bufferSubData, this, args);
    } as typeof bufferSubData;
  });
  for (const path of ['/?house=1&seed=5', '/?sewer=1&seed=5']) {
    const errors = await open(page, path);
    if (path.includes('house')) await wire(page, [1]);
    await pass(page, 1);
    expect(await page.evaluate(() => (window as unknown as { rewrites: number }).rewrites)).toBe(0);
    expect(errors).toEqual([]);
  }
});
