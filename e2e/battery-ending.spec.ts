import { expect, test, type Page } from '@playwright/test';
import { FULL_CHARGE } from '../src/sim/battery';
import { corridorFloor } from '../src/sim/house/layout';
import { beforeWall, calm, face, open, pass, place, player, progress } from './game';

const shoot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });
const setCharge = (page: Page, charge: number) => page.evaluate((c) => void (window.__game.state.stage.charge = c), charge);
const charge = (page: Page) => page.evaluate(() => window.__game.state.stage.charge);

test.use({ viewport: { width: 1920, height: 1080 } });

for (const { name, deviceScaleFactor } of [
  { name: 'fullhd', deviceScaleFactor: 1 },
  { name: '4k', deviceScaleFactor: 2 },
]) {
  test.describe(name, () => {
    test.use({ deviceScaleFactor });

    test('the ending lights up all houses, and Space then begins a new game', async ({ page }) => {
      test.slow();
      const errors = await open(page, '/?ending');
      const start = await page.evaluate(() => window.__game.state.lockedFor);
      expect(start).toBeGreaterThan(0);
      if (deviceScaleFactor === 1) {
        await pass(page, 0.1);
        await shoot(page, '97-ending-dark');
        await pass(page, 2.6);
        await shoot(page, '98-ending-half');
        // Too early.
        await page.keyboard.down('Space');
        await pass(page, 0.1);
        await page.keyboard.up('Space');
        expect(await progress(page)).toMatchObject({ status: 'won' });
        await pass(page, 2.6);
        await shoot(page, '98b-ending-jump');
      }
      await page.evaluate(() => void (window.__game.state.score = 98_760));
      await pass(page, 6.5);
      await shoot(page, `99-ending-${name}`);
      await page.keyboard.down('Space');
      await pass(page, 0.1);
      await page.keyboard.up('Space');
      expect(await progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: 1 });
      await pass(page, 0.3);
      await shoot(page, `99b-new-game-${name}`);
      expect(errors).toEqual([]);
    });
  });
}

test('the battery goes down in the bar, warns, and costs a life when it is empty', async ({ page }) => {
  test.slow();
  const errors = await open(page, '/?house=4');
  await calm(page);
  expect(await charge(page)).toBeLessThan(FULL_CHARGE);
  await place(page, 700, corridorFloor(3));
  await pass(page, 1.5);
  await shoot(page, '90-battery-full');

  await setCharge(page, 2010);
  await pass(page, 0.8);
  await shoot(page, '91-battery-low');
  await setCharge(page, 1200);
  const dials = { x: 770, y: 0, width: 270, height: 90 };
  const looks = new Set<string>();
  for (let i = 0; i < 6; i++) {
    await pass(page, 0.1);
    looks.add((await page.screenshot({ clip: dials })).toString('base64'));
  }
  // At least with and without the alarm.
  expect(looks.size).toBeGreaterThan(1);

  await setCharge(page, 10);
  await pass(page, 0.9);
  expect(await player(page)).toMatchObject({ mode: 'dead', deathCause: 'battery' });
  expect(await progress(page)).toMatchObject({ lives: 5 });
  await shoot(page, '92-battery-empty');
  await pass(page, 1);
  expect(await charge(page)).toBeGreaterThan(FULL_CHARGE - 100);

  // On a ladder he holds on to it.
  await place(page, 240, corridorFloor(3) + 60);
  await page.evaluate(() => void (window.__game.state.stage.player.mode = 'ladder'));
  await setCharge(page, 1);
  await pass(page, 0.6);
  await shoot(page, '93-battery-empty-ladder');
  expect(errors).toEqual([]);
});

test('a low battery makes the light in the sewer shorter', async ({ page }) => {
  test.slow();
  const errors = await open(page, '/?sewer=2&seed=5');
  await calm(page);
  const at = await beforeWall(page, 1, 350);
  await place(page, at.x - 200, at.y);
  await face(page, 1);
  await pass(page, 1.5);
  await shoot(page, '94-lamp-full');
  const found = () => page.evaluate(() => window.__game.state.stage.found.filter(Boolean).length);
  const before = await found();
  await setCharge(page, 500);
  await place(page, at.x, at.y);
  await pass(page, 1);
  expect(await found()).toBe(before);
  await shoot(page, '95-lamp-low');
  await setCharge(page, 1);
  await pass(page, 0.6);
  expect(await player(page)).toMatchObject({ mode: 'dead', deathCause: 'battery' });
  await shoot(page, '96-lamp-out');
  // With a new charge he sees the wall.
  await pass(page, 1);
  expect(await found()).toBe(before + 1);
  expect(errors).toEqual([]);
});
