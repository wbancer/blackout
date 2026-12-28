import { expect, test, type Page } from '@playwright/test';
import { open, pass } from './game';
import { isHeard, isSilent, level, SILENT, states, watch } from './loudspeakers';

test.use({ viewport: { width: 1280, height: 720 } });

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('blackout')!).settings);
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
  await pass(page, 0.1);
};

test('it is silent before the first key, in a pause, and when muted', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await pass(page, 1);
  expect(await states(page)).toEqual([]);
  await press(page, 'ArrowDown');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  // The tune of the title.
  await isHeard(page);

  // In the game there is wind outside the house.
  await press(page, 'ArrowUp', 'Space');
  expect(await page.evaluate(() => window.__game.menu.length)).toBe(0);
  await pass(page, 1);
  await isHeard(page);
  await press(page, 'Escape');
  await expect.poll(() => states(page)).toEqual(['suspended', 'running']);
  await isSilent(page, 1);
  // Over so soon that drawing first may take longer than it lasts.
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => level(page, 1)).toBeGreaterThan(20 * SILENT);
  await press(page, 'Escape');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  await isHeard(page);

  await press(page, 'KeyM');
  await isSilent(page);
  expect((await saved(page)).muted).toBe(true);
  await page.screenshot({ path: 'test-results/shots/110-muted.png' });
  await page.reload();
  await page.waitForFunction(() => window.__game);
  await press(page, 'ArrowDown');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  await page.waitForTimeout(1500);
  expect(await level(page)).toBeLessThan(SILENT);
  await press(page, 'KeyM');
  await isHeard(page);
  expect((await saved(page)).muted).toBe(false);
  expect(errors).toEqual([]);
});

test('the volumes change in the settings', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await press(page, 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  await isHeard(page);
  await page.screenshot({ path: 'test-results/shots/111-volumes.png' });
  await press(page, ...Array<string>(8).fill('ArrowLeft'));
  expect(await saved(page)).toMatchObject({ sound: 7, music: 0 });
  await isSilent(page);
  await press(page, 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowRight');
  expect(await saved(page)).toMatchObject({ sound: 8, music: 2 });
  await isHeard(page);
  expect(errors).toEqual([]);
});

test('a new volume of the music is heard in a paused game, too, for a moment', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await press(page, 'ArrowDown');
  // It is the last piece to be ready.
  await isHeard(page);
  await press(page, 'ArrowUp', 'Space', 'Escape', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  await isSilent(page, 1);
  await press(page, 'ArrowRight');
  // The tick of the menu is over long before.
  await page.waitForTimeout(900);
  expect(await level(page, 1)).toBeGreaterThan(20 * SILENT);
  expect((await states(page))[0]).toBe('suspended');
  await pass(page, 3);
  await isSilent(page, 1);
  expect(errors).toEqual([]);
});
