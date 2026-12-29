import { expect, test, type Page } from '@playwright/test';
import { open, pass } from './game';

const size = (page: Page) => page.locator('canvas').evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height} on ${Math.round(c.getBoundingClientRect().width)}`);
const wasHinted = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('blackout') ?? '{}').wasHinted ?? false);

test.describe('on a 4K screen', () => {
  test.use({ viewport: { width: 3840, height: 2160 } });

  test('Graphics: Low draws no more pixels than FullHD has, and High all of them again', async ({ page }) => {
    const errors = await open(page, '/?house=1&fps');
    const line = page.locator('#pace');
    await expect(line).toContainText('3840x2160 | Graphics: High');
    expect(await size(page)).toBe('3840x2160 on 3840');
    await pass(page, 0.1);
    for (const key of ['Escape', 'ArrowDown', 'Enter', 'ArrowRight']) await page.keyboard.press(key);
    await pass(page, 0.1);
    expect(await page.evaluate(() => window.__game.menu.map((m) => m.screen))).toEqual(['pause', 'settings']);
    expect(await size(page)).toBe('1920x1080 on 3840');
    await pass(page, 0.7);
    await expect(line).toContainText('1920x1080 | Graphics: Low');
    await page.setViewportSize({ width: 2560, height: 1440 });
    await expect.poll(() => size(page)).toBe('1920x1080 on 2560');
    await page.setViewportSize({ width: 3840, height: 2160 });
    await expect.poll(() => size(page)).toBe('1920x1080 on 3840');
    await page.keyboard.press('ArrowRight');
    expect(await size(page)).toBe('3840x2160 on 3840');
    expect(errors).toEqual([]);
  });
});

test.describe('on a small screen', () => {
  test.use({ viewport: { width: 320, height: 180 } });

  test('a slow game gives a hint once', async ({ page }) => {
    const errors = await open(page);
    expect(await page.locator('#pace').count()).toBe(0);
    await pass(page, 4);
    await page.keyboard.press('Escape');
    await pass(page, 12);
    expect(await wasHinted(page)).toBe(false);
    await page.keyboard.press('Escape');
    await pass(page, 9);
    expect(await wasHinted(page)).toBe(false);
    await pass(page, 3);
    expect(await wasHinted(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('without WebGL, a sentence says so', async ({ page }) => {
    await page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null));
    await page.goto('/');
    await expect(page.locator('body')).toContainText('Blackout needs WebGL');
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});
