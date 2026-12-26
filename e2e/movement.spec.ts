import { expect, test } from '@playwright/test';
import { STOREY } from '../src/sim/constants';
import { climbAndJumpIn, open, player } from './game';

test.use({ viewport: { width: 1920, height: 1080 } });

test('climbs the ladder and jumps across into the corridor', async ({ page }) => {
  const errors = await open(page);
  const ground = (await player(page)).y;

  await climbAndJumpIn(page, () => page.screenshot({ path: 'test-results/movement-ladder.png' }));
  await expect.poll(async () => (await player(page)).x, { intervals: [20] }).toBeGreaterThan(560);
  await page.screenshot({ path: 'test-results/movement-walk.png' });
  await page.keyboard.up('ArrowRight');

  await expect.poll(async () => (await player(page)).vx).toBe(0);
  expect(await player(page)).toMatchObject({ mode: 'ground', y: ground - STOREY, facing: 1 });
  await page.screenshot({ path: 'test-results/movement-corridor.png' });
  expect(errors).toEqual([]);
});
