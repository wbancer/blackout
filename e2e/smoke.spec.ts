import { expect, test } from '@playwright/test';
import { open, player } from './game';

for (const { name, deviceScaleFactor } of [
  { name: '1920x1080', deviceScaleFactor: 1 },
  { name: '3840x2160', deviceScaleFactor: 2 },
]) {
  test.describe(name, () => {
    test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor });

    test('renders at native resolution and reacts to keys without errors', async ({ page }) => {
      const errors = await open(page);
      const canvas = page.locator('canvas');
      await expect(canvas).toHaveCount(1);
      const size = await canvas.evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`);
      expect(size).toBe(name);

      const first = await page.screenshot({ path: `test-results/smoke-${name}.png` });
      await page.keyboard.down('ArrowRight');
      const { x } = await player(page);
      await expect.poll(async () => (await player(page)).x).toBeGreaterThan(x + 20);
      expect((await page.screenshot()).equals(first)).toBe(false);
      expect(errors).toEqual([]);
    });
  });
}
