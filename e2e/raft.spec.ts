import { expect, test, type Page } from '@playwright/test';
import { tierFloor } from '../src/sim/sewer/layout';
import { DECK_Y, RAFT_SPEED, type Raft } from '../src/sim/sewer/raft';
import { calm, face, open, pass, place, player, progress } from './game';

const shoot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });

const crossing = (page: Page) => page.evaluate(() => window.__game.state.stage.layout.crossing!);
const raft = (page: Page) => page.evaluate(() => window.__game.state.stage.raft!);
const setRaft = (page: Page, changes: Partial<Raft>) => page.evaluate((c) => void Object.assign(window.__game.state.stage.raft!, c), changes);

/** Stands at the top of the left ladder, with the camera at rest. */
async function arrive(page: Page) {
  const errors = await open(page, '/?sewer=2&seed=5');
  await calm(page);
  const [left, right] = await crossing(page);
  await place(page, left, tierFloor(3));
  await pass(page, 1.5);
  return { errors, left, right };
}

test.use({ viewport: { width: 1920, height: 1080 } });

test('the raft takes him from one ladder to the other', async ({ page }) => {
  test.slow();
  const { errors, left, right } = await arrive(page);
  const { keyboard } = page;
  await setRaft(page, { x: right - 120, facing: 1, timer: 0 });
  await pass(page, 0.1);
  await shoot(page, '80-above-the-water');

  await keyboard.down('ArrowDown');
  await pass(page, 1);
  await keyboard.up('ArrowDown');
  expect(await player(page)).toMatchObject({ mode: 'ladder', x: left, y: DECK_Y });
  await shoot(page, '81-no-raft');

  // It waits on the other side, and comes.
  await setRaft(page, { x: left + 260, facing: -1, timer: 0 });
  await pass(page, 0.1);
  await shoot(page, '82-raft-comes');
  await pass(page, 2.4);
  expect((await raft(page)).x).toBe(left);
  expect(await player(page)).toMatchObject({ mode: 'ladder' });
  await shoot(page, '83-raft-below');
  await keyboard.down('ArrowDown');
  await pass(page, 0.1);
  await keyboard.up('ArrowDown');
  expect(await player(page)).toMatchObject({ mode: 'ground', y: DECK_Y });
  await pass(page, 1.5);
  await shoot(page, '84-aboard');
  await pass(page, 2.7);
  await shoot(page, '85-riding');
  await pass(page, 4 - ((await raft(page)).x - left - 2.7 * RAFT_SPEED) / RAFT_SPEED);
  await shoot(page, '86-far-ladder');
  await keyboard.down('ArrowUp');
  await pass(page, 0.25);
  await shoot(page, '87-grabbed');
  await pass(page, 0.8);
  await keyboard.up('ArrowUp');
  expect(await player(page)).toMatchObject({ mode: 'ground', x: right, y: tierFloor(3) });
  await pass(page, 0.5);
  await shoot(page, '88-across');
  expect(await progress(page)).toMatchObject({ lives: 6 });
  expect(errors).toEqual([]);
});

test('he jumps off the raft, and drowns if he misses', async ({ page }) => {
  test.slow();
  const { errors, left, right } = await arrive(page);
  const { keyboard } = page;
  const aboard = async (x: number) => {
    await setRaft(page, { x, facing: 1, timer: 0 });
    await place(page, x, DECK_Y);
    await pass(page, 0.5);
  };

  await aboard(right - 310);
  for (const key of ['ArrowRight', 'ArrowUp', 'Space']) await keyboard.down(key);
  await pass(page, 0.3);
  await shoot(page, '90-jump-to-ladder');
  await pass(page, 0.5);
  for (const key of ['ArrowRight', 'ArrowUp', 'Space']) await keyboard.up(key);
  expect(await player(page)).toMatchObject({ mode: 'ladder', x: right });

  await place(page, left, tierFloor(3));
  await pass(page, 0.5);
  await aboard(left + 250);
  await face(page, 1);
  await keyboard.down('ArrowRight');
  await keyboard.down('Space');
  await pass(page, 0.35);
  await shoot(page, '91-jump-off');
  while ((await player(page)).mode !== 'dead') await pass(page, 1 / 30);
  await keyboard.up('ArrowRight');
  await keyboard.up('Space');
  await pass(page, 0.1);
  await shoot(page, '92-splash');
  await pass(page, 0.2);
  await shoot(page, '93-going-under');
  await pass(page, 0.4);
  await shoot(page, '94-cap-floats');
  expect(await progress(page)).toMatchObject({ lives: 5 });
  await pass(page, 0.6);
  expect(await player(page)).toMatchObject({ mode: 'ground', x: left, y: tierFloor(3) });
  await shoot(page, '95-back');
  expect(errors).toEqual([]);
});
