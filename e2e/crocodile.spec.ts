import { expect, test, type Page } from '@playwright/test';
import { createBulb } from '../src/sim/sewer/bulb';
import { createCreature } from '../src/sim/sewer/creature';
import { createCrocodile, JAWS_W, TURN_SECONDS, type Crocodile } from '../src/sim/sewer/crocodile';
import { createEgg } from '../src/sim/sewer/egg';
import type { SewerState } from '../src/sim/sewer/step';
import { beforeWall, calm, face, open, pass, place, player, progress } from './game';

const shoot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });

/** Replaces some of what is in the sewer. */
const put = (page: Page, things: Partial<Pick<SewerState, 'crocodiles' | 'eggs' | 'bulbs' | 'creatures' | 'protectedFor'>>) =>
  page.evaluate((t) => void Object.assign(window.__game.state.stage, t), things);

const FOREVER = 1e6;
/** One with the tip of its jaws at `nose`, which does not turn by itself. */
const croc = (nose: number, tier: number, facing: 1 | -1, changes: Partial<Crocodile> = {}): Crocodile => ({
  ...createCrocodile(nose - (facing * JAWS_W) / 2, tier, facing, [0, FOREVER], FOREVER),
  ...changes,
});

/** The player on a tier, so far before a wall, looking to the right, with the camera at rest. */
async function standBeforeWall(page: Page, tier: number, distance: number) {
  const at = await beforeWall(page, tier, distance);
  await put(page, { crocodiles: [], eggs: [], bulbs: [], creatures: [], protectedFor: 0 });
  await place(page, at.x, at.y);
  await face(page, 1);
  await pass(page, 1.5);
  return at;
}

test.use({ viewport: { width: 1920, height: 1080 } });

test('crocodiles are seen in the light and in the dark, and can be jumped over', async ({ page }) => {
  test.slow();
  const errors = await open(page, '/?sewer=2&seed=5');
  await calm(page);
  const at = await standBeforeWall(page, 1, 640);

  await put(page, { crocodiles: [croc(at.x + 330, 1, -1)] });
  await pass(page, 0.7);
  await shoot(page, '60-croc-lit');

  await put(page, { crocodiles: [croc(at.x - 220, 1, -1), croc(at.x + 40, 0, 1), croc(at.x + 420, 2, -1), croc(at.x - 260, 3, 1)] });
  await pass(page, 0.5);
  await shoot(page, '61-croc-dark');

  await put(page, { crocodiles: [croc(at.x + 330, 1, -1)] });
  await page.keyboard.down('ArrowRight');
  await pass(page, 0.5);
  await page.keyboard.down('Space');
  await pass(page, 0.3);
  await shoot(page, '62-croc-jumped');
  await pass(page, 0.5);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  await pass(page, 1);
  expect(await player(page)).toMatchObject({ mode: 'ground' });
  expect(await progress(page)).toMatchObject({ lives: 6 });
  await shoot(page, '63-croc-behind');

  for (const [name, timer] of [['a', 0.65], ['b', 0.5], ['c', 0.3]] as const) {
    const { x } = await player(page);
    await put(page, { crocodiles: [croc(x - 200, 1, 1, { mode: 'turning', timer: timer * TURN_SECONDS + 1 / 30 }), croc(x - 400, 2, -1, { mode: 'turning', timer: timer * TURN_SECONDS + 1 / 30 })] });
    await pass(page, 1 / 30);
    await shoot(page, `64${name}-croc-turning`);
  }
  expect(errors).toEqual([]);
});

test('crocodiles go through walls, bounce him, and bite', async ({ page }) => {
  test.slow();
  const errors = await open(page, '/?sewer=2&seed=5');
  await calm(page);

  // Not a sign of a wall that has not been found.
  const at = await standBeforeWall(page, 1, 640);
  await put(page, { crocodiles: [croc(at.x + 420, 1, 1), croc(at.wall + 70, 1, 1)] });
  await pass(page, 0.1);
  await shoot(page, '65-croc-in-unfound-wall');
  await calm(page);
  await place(page, at.wall - 220, at.y);
  await pass(page, 1);
  await put(page, { crocodiles: [croc(at.wall - 60, 1, -1)] });
  await pass(page, 0.1);
  await shoot(page, '66-croc-in-wall-gap');
  await put(page, { crocodiles: [croc(at.wall + 60, 1, 1)] });
  await face(page, -1);
  await pass(page, 0.6);
  await shoot(page, '66b-croc-in-dark-gap');

  await put(page, { crocodiles: [croc(at.wall - 100, 1, 1)] });
  await page.evaluate((x) => void Object.assign(window.__game.state.stage.player, { x, y: window.__game.state.stage.player.y - 80, mode: 'air', vy: 0 }), at.wall - 200);
  await pass(page, 0.3);
  await shoot(page, '67-croc-bounce');

  await standBeforeWall(page, 1, 640);
  await put(page, { crocodiles: [croc(at.x + 60, 1, -1)] });
  await pass(page, 0.55);
  await shoot(page, '68-bite');
  await pass(page, 0.5);
  await shoot(page, '68b-bitten');
  expect(await progress(page)).toMatchObject({ lives: 5 });
  await pass(page, 0.6);
  expect(await player(page)).toMatchObject({ mode: 'ground' });
  expect(errors).toEqual([]);
});

test('eggs hatch in the light, into a creature or a bulb', async ({ page }) => {
  test.slow();
  const errors = await open(page, '/?sewer=2&seed=5');
  await calm(page);
  const at = await standBeforeWall(page, 1, 640);
  const floor = at.y;

  await put(page, { eggs: [createEgg(at.x + 550, floor), createEgg(at.x - 160, floor)] });
  await pass(page, 0.3);
  await shoot(page, '70-egg-dark');
  await put(page, { eggs: [createEgg(at.x + 260, floor)] });
  await pass(page, 0.25);
  await shoot(page, '71-egg-lit');
  await pass(page, 0.2);
  await shoot(page, '71b-egg-cracking');

  await put(page, { eggs: [], creatures: [createCreature(at.x + 300, floor)] });
  await page.keyboard.down('ArrowDown');
  await pass(page, 0.35);
  await shoot(page, '72-creature-hatching');
  await pass(page, 0.6);
  await shoot(page, '73-creature-flying');
  await pass(page, 0.35);
  await shoot(page, '74-creature-over-him');
  await pass(page, 2);
  await page.keyboard.up('ArrowDown');
  expect(await progress(page)).toMatchObject({ lives: 6, score: 0 });

  await put(page, { creatures: [], bulbs: [createBulb(at.x + 170, floor)] });
  await pass(page, 0.4);
  await shoot(page, '75-bulb');
  await page.keyboard.down('ArrowRight');
  await pass(page, 0.6);
  await page.keyboard.up('ArrowRight');
  await shoot(page, '76-bulb-caught');
  expect(await progress(page)).toMatchObject({ lives: 7, score: 500 });

  await put(page, { creatures: [createCreature((await player(page)).x + 120, floor)] });
  await pass(page, 0.8);
  await shoot(page, '77-creature-kills');
  expect(await progress(page)).toMatchObject({ lives: 6 });
  expect(errors).toEqual([]);
});
