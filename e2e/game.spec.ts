import { expect, test, type Page } from '@playwright/test';
import { corridorFloor, HATCH } from '../src/sim/house/layout';
import { calm, open, place, player, progress, wire } from './game';

const SHOTS = 'test-results/shots';

test.use({ viewport: { width: 1920, height: 1080 } });

/** Drops the player into the gap of house 2 from the attic: three storeys, deadly. */
const fallToDeath = (page: Page) => place(page, 960, corridorFloor(0));

test('starts at the house in the address, lights it up, and wins with the last one', async ({ page }) => {
  const errors = await open(page, '/?house=2');
  await calm(page);
  expect(await progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: 2 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/10-house2-start.png` });

  await wire(page, [1, 2]);
  await place(page, 700, corridorFloor(1));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/11-house2-partly-lit.png` });
  await wire(page, [0, 1, 2, 3]);
  await place(page, 700, corridorFloor(0));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/12-house2-top.png` });
  await place(page, 700, corridorFloor(3));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/13-house2-bottom.png` });

  await open(page, '/?house=12');
  await calm(page);
  await wire(page, [0, 1, 2, 3, 4, 5]);
  await page.evaluate(() => Object.assign(window.__game.state, { score: 137_920 }));
  await place(page, HATCH.x, corridorFloor(5));
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => progress(page)).toMatchObject({ status: 'won', lives: 6, number: 12 });
  // With a tenth of what is left in the battery on top.
  const { score } = await progress(page);
  expect(score).toBeGreaterThan(138_920 + 700);
  expect(score).toBeLessThan(138_920 + 1000);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/15-won.png` });
  expect(errors).toEqual([]);
});

test('a fall costs a life, the last one ends the game, and Space starts a new one', async ({ page }) => {
  const errors = await open(page, '/?house=2');
  await calm(page);
  await fallToDeath(page);
  await expect.poll(async () => (await progress(page)).lives).toBe(5);
  await expect.poll(() => page.evaluate(() => window.__game.state.stage.protectedFor)).toBeGreaterThan(0);
  await expect.poll(async () => (await player(page)).mode).toBe('ground');

  await page.evaluate(() => Object.assign(window.__game.state, { lives: 1, score: 28_460 }));
  await fallToDeath(page);
  await expect.poll(async () => (await progress(page)).status).toBe('gameOver');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/14-game-over.png` });

  await expect.poll(() => page.evaluate(() => window.__game.state.lockedFor)).toBe(0);
  await page.keyboard.down('Space');
  await expect.poll(() => progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: 2 });
  await page.waitForTimeout(500);
  expect((await player(page)).y).toBe(corridorFloor(3));
  await page.keyboard.up('Space');
  expect(errors).toEqual([]);
});
