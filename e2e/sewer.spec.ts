import { expect, test, type Page } from '@playwright/test';
import { HATCH_Y, tierFloor, WALL_W } from '../src/sim/sewer/layout';
import { beforeWall, calm, climbOut, face, open, pass, place, player, progress } from './game';

const SHOTS = 'test-results/shots';
const shoot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });

const found = (page: Page) => page.evaluate(() => window.__game.state.stage.found.filter(Boolean).length);
const houses = (page: Page) => page.evaluate(() => window.__game.state.stage.layout.houses);

test.describe('1920x1080', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('walls are found by the lamp, and only the house on the key opens', async ({ page }) => {
    test.slow();
    const errors = await open(page, '/?sewer=2&seed=5');
    await calm(page);
    expect(await progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: null });
    await pass(page, 0.5);
    await shoot(page, '50-sewer-start');

    const at = await beforeWall(page, 1, 460);
    await place(page, at.x, at.y);
    await face(page, 1);
    await pass(page, 1.5);
    await shoot(page, '51-sewer-dark');
    const before = await found(page);
    await page.keyboard.down('ArrowRight');
    await pass(page, 0.6);
    await shoot(page, '52-wall-found');
    expect(await found(page)).toBe(before + 1);
    await pass(page, 1.5);
    await page.keyboard.up('ArrowRight');
    expect((await player(page)).x).toBe(at.wall - 20);
    await shoot(page, '53-dead-end');
    await page.keyboard.down('ArrowLeft');
    await pass(page, 0.9);
    await page.keyboard.up('ArrowLeft');
    await pass(page, 0.3);
    await shoot(page, '54-wall-remembered');

    const low = await beforeWall(page, 3, 330);
    await place(page, low.x, low.y);
    await face(page, 1);
    await pass(page, 1.5);
    await shoot(page, '55-lowest-tier');

    const [, locked, goal] = await houses(page);
    await place(page, locked!.x, tierFloor(0));
    await page.keyboard.down('ArrowUp');
    await pass(page, 0.8);
    await shoot(page, '56-locked');
    await page.keyboard.up('ArrowUp');
    expect(await player(page)).toMatchObject({ mode: 'ladder', y: HATCH_Y });
    expect(await progress(page)).toMatchObject({ status: 'playing', number: null });

    await place(page, goal!.x - 260, tierFloor(0));
    await face(page, 1);
    await pass(page, 1.5);
    await shoot(page, '57-goal');
    await page.evaluate(() => window.__game.ticker.start());
    await climbOut(page);
    expect(await progress(page)).toEqual({ status: 'playing', score: 500, lives: 6, number: 4 });
    expect(errors).toEqual([]);
  });
});

test.describe('one game', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('leads through one sewer after the other, and back to the first after game over', async ({ page }) => {
    const errors = await open(page, '/?sewer=1&seed=5');
    await climbOut(page);
    expect((await progress(page)).number).toBe(2);
    await page.evaluate(() => void (window.__game.state.status = 'houseComplete'));
    await page.keyboard.press('Space');
    await expect.poll(async () => (await progress(page)).number).toBeNull();
    await calm(page);
    expect((await houses(page)).map((h) => h.number)).toEqual([2, 3, 4]);
    const [, , goal] = await houses(page);
    await place(page, goal!.x + 500, tierFloor(1));
    await pass(page, 1.5);
    await shoot(page, '59-second-sewer');

    await page.evaluate(() => Object.assign(window.__game.state, { status: 'gameOver', lockedFor: 0 }));
    await page.evaluate(() => window.__game.ticker.start());
    await page.keyboard.press('Space');
    await expect.poll(() => progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: null });
    expect((await houses(page)).map((h) => h.number)).toEqual([1, 2]);
    expect(errors).toEqual([]);
  });
});

test.describe('4K without pixel scaling', () => {
  test.use({ viewport: { width: 3840, height: 2160 } });

  test('is sharp', async ({ page }) => {
    const errors = await open(page, '/?sewer=2&seed=5');
    await calm(page);
    const at = await beforeWall(page, 1, 330 + WALL_W);
    await place(page, at.x, at.y);
    await face(page, 1);
    await pass(page, 1.5);
    await shoot(page, '58-sewer-4k');
    expect(errors).toEqual([]);
  });
});
