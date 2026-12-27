import { expect, test, type Page } from '@playwright/test';
import { climbAndJumpIn, open, pass, player, progress } from './game';
import { isHeard, states, watch } from './loudspeakers';

test.use({ viewport: { width: 1280, height: 720 } });

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });
const screen = (page: Page) => page.evaluate(() => window.__game.menu.at(-1)?.screen ?? null);

test('the title, a game with sound, a pause, and what is saved', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await pass(page, 3);
  expect(await screen(page)).toBe('title');
  expect(await states(page)).toEqual([]);
  await shot(page, 'title');

  await page.keyboard.press('ArrowDown');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  await isHeard(page);

  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await pass(page, 0.2);
  expect(await progress(page)).toMatchObject({ status: 'playing', number: 1 });
  await page.keyboard.press('Escape');
  await pass(page, 0.2);
  expect(await screen(page)).toBe('pause');
  await expect.poll(() => states(page)).toEqual(['suspended', 'running']);

  for (const key of ['ArrowDown', 'Enter', 'ArrowRight']) await page.keyboard.press(key);
  await pass(page, 0.2);
  await shot(page, 'settings');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await pass(page, 0.2);
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  expect(await screen(page)).toBeNull();

  await page.reload();
  await page.waitForFunction(() => window.__game);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('blackout')!).settings.quality)).toBe('low');
  expect(errors).toEqual([]);
});

test('a house can be climbed with the keys', async ({ page }) => {
  const errors = await open(page, '/?house=2&seed=5');
  await climbAndJumpIn(page);
  await shot(page, 'house');
  expect(errors).toEqual([]);
});

test('a sewer can be walked through', async ({ page }) => {
  const errors = await open(page, '/?sewer=4&seed=5');
  const { x } = await player(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await player(page)).x).toBeGreaterThan(x + 100);
  await page.keyboard.up('ArrowRight');
  await shot(page, 'sewer');
  expect(errors).toEqual([]);
});
