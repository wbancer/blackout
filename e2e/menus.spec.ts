import { expect, test, type Page } from '@playwright/test';
import { corridorFloor } from '../src/sim/house/layout';
import type { ScreenName } from '../src/ui/menu';
import { boxOf } from '../src/ui/menu-layout';
import { calm, corridors, open, pass, place, player, progress, wire } from './game';

test.use({ viewport: { width: 1920, height: 1080 } });

const FRAME = 1 / 30;

/** The screen that is open, if any, and the chosen entry. */
const menu = (page: Page) =>
  page.evaluate(() => {
    const top = window.__game.menu.at(-1);
    return top ? `${top.screen} ${top.chosen}` : null;
  });
const state = (page: Page) => page.evaluate(() => JSON.stringify(window.__game.state));
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('blackout') ?? 'null'));

async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
  await pass(page, FRAME);
}

const placeOf = (screen: ScreenName, index: number) => {
  const { x, y, h } = boxOf(screen, index);
  return [x + 60, y + h / 2] as const;
};
async function click(page: Page, screen: ScreenName, index: number) {
  await page.mouse.click(...placeOf(screen, index));
  await pass(page, FRAME);
}

/** The left part of the house, where no menu covers it. */
const picture = (page: Page) => page.screenshot({ clip: { x: 0, y: 100, width: 640, height: 980 } });

test('the title starts a game, and a pause keeps everything as it is', async ({ page }) => {
  const errors = await open(page, '/');
  await pass(page, 1);
  expect(await menu(page)).toBe('title 0');
  expect(await page.evaluate(() => window.__game.state)).toBeNull();
  // Only one house has been reached, so that there is no other to start from.
  await press(page, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'KeyW', 'KeyS', 'ArrowUp');
  expect(await menu(page)).toBe('title 0');

  await page.keyboard.down('Space');
  await pass(page, 0.4);
  expect(await menu(page)).toBeNull();
  expect(await progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: 1 });
  // The Space that starts the game is no jump, the next one is.
  expect((await player(page)).mode).toBe('ground');
  await page.keyboard.up('Space');
  await pass(page, FRAME);
  await page.keyboard.down('Space');
  await pass(page, 2 * FRAME);
  expect((await player(page)).mode).toBe('air');
  await page.keyboard.up('Space');

  await calm(page);
  await place(page, 600, corridorFloor(1));
  await page.keyboard.down('ArrowRight');
  await pass(page, 1);
  await page.keyboard.up('ArrowRight');
  await press(page, 'Escape');
  expect(await menu(page)).toBe('pause 0');
  const [stateThen, pictureThen] = [await state(page), await picture(page)];
  await pass(page, 1);
  expect(await state(page)).toBe(stateThen);
  expect((await picture(page)).equals(pictureThen)).toBe(true);

  await page.keyboard.press('KeyP');
  expect(await menu(page)).toBeNull();
  const { x } = await player(page);
  await page.keyboard.down('ArrowRight');
  await pass(page, FRAME);
  expect(await state(page)).not.toBe(stateThen);
  expect((await player(page)).x - x).toBeLessThan(20);
  await page.keyboard.up('ArrowRight');

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await pass(page, FRAME);
  expect(await menu(page)).toBe('pause 0');
  expect((await picture(page)).equals(pictureThen)).toBe(false);
  expect(errors).toEqual([]);
});

test('the title says that the game is open source, with a link to GitHub', async ({ page, context }) => {
  // No test depends on the network.
  await context.route('https://github.com/**', (route) => route.fulfill({ body: 'GitHub' }));
  const errors = await open(page, '/');
  await pass(page, 1);
  const link = page.getByRole('link', { name: /open source.*GitHub/i });
  await expect(link).toBeVisible();
  await page.screenshot({ path: 'test-results/shots/114-source-link.png' });

  const follow = async (act: () => Promise<void>) => {
    const [opened] = await Promise.all([context.waitForEvent('page'), act()]);
    await expect(opened).toHaveURL('https://github.com/wbancer/blackout');
    await opened.close();
    await pass(page, FRAME);
    expect(await menu(page)).toBe('title 0');
  };
  await follow(() => link.click());
  // Enter follows the link while it has the focus, and does not start the game.
  await link.focus();
  await follow(() => page.keyboard.press('Enter'));

  await press(page, 'ArrowDown', 'Space');
  expect(await menu(page)).toBe('help 0');
  await expect(link).toBeHidden();
  await press(page, 'Escape', 'ArrowUp', 'Enter');
  expect(await menu(page)).toBeNull();
  await expect(link).toBeHidden();
  expect(errors).toEqual([]);
});

/** In how many ways the left ladder is seen while a corridor goes live. */
async function looksWhileGoingLive(page: Page, corridor: number) {
  await wire(page, [corridor]);
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await pass(page, FRAME);
    seen.add((await page.screenshot({ clip: { x: 216, y: 500, width: 48, height: 300 } })).toString('base64'));
  }
  return seen.size;
}

test('settings take effect in a paused game and are there again after a reload', async ({ page }) => {
  const errors = await open(page, '/?house=2&seed=5');
  await calm(page);
  await place(page, 700, corridorFloor(1));
  await pass(page, 0.5);
  await press(page, 'Escape', 'ArrowDown', 'Enter');
  expect(await menu(page)).toBe('settings 0');
  const high = await picture(page);
  await press(page, 'ArrowRight');
  expect((await picture(page)).equals(high)).toBe(false);
  // With low quality, nothing but the shaking moves the ladder. Now and then a window behind it is lit.
  await press(page, 'Escape', 'Escape');
  expect(await looksWhileGoingLive(page, 2)).toBeGreaterThan(4);

  await press(page, 'Escape', 'ArrowDown', 'Enter');
  await click(page, 'settings', 1);
  const settings = { quality: 'low', shake: false, sound: 7, music: 6, muted: false };
  // A game from the address saves its settings, but not how far it came.
  expect(await saved(page)).toEqual({ version: 1, settings, reached: 1, scores: [] });
  await press(page, 'Escape', 'Escape');
  expect(await menu(page)).toBeNull();
  expect(await looksWhileGoingLive(page, 1)).toBeLessThan(3);

  await page.reload();
  await page.waitForFunction(() => window.__game);
  await pass(page, 0.5);
  await press(page, 'Escape', 'ArrowDown', 'Enter', 'ArrowDown', 'Space');
  expect((await saved(page)).settings).toEqual({ ...settings, shake: true });
  expect(errors).toEqual([]);
});

test('a click on the arrows beside a volume turns it down and up', async ({ page }) => {
  const errors = await open(page, '/');
  await press(page, 'ArrowUp', 'Enter');
  expect(await menu(page)).toBe('settings 0');
  const { x, y, w, h } = boxOf('settings', 2);
  const clickAt = async (fromRight: number, times = 1) => {
    for (let i = 0; i < times; i++) await page.mouse.click(x + w - fromRight, y + h / 2);
    await pass(page, FRAME);
    return (await saved(page)).settings.sound;
  };
  // Where the arrows are seen beside one digit. Beside "10" the left one stands farther left.
  const [LEFT, RIGHT, LEFT_OF_10] = [135, 14, 168];
  await page.mouse.move(x + w - LEFT, y + h / 2);
  await pass(page, FRAME);
  await page.screenshot({ path: 'test-results/shots/112-arrows.png' });
  expect(await clickAt(LEFT)).toBe(6);
  expect(await clickAt(RIGHT)).toBe(7);
  // Not past the ends.
  expect(await clickAt(RIGHT, 5)).toBe(10);
  await page.screenshot({ path: 'test-results/shots/113-arrows-10.png' });
  expect(await clickAt(LEFT_OF_10)).toBe(9);
  expect(await clickAt(LEFT, 11)).toBe(0);
  expect(errors).toEqual([]);
});

test('the mouse starts from a house that was reached, and scores are kept', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.blackout) localStorage.blackout = JSON.stringify({ version: 1, reached: 4 });
  });
  const errors = await open(page, '/');
  const cursor = () => page.evaluate(() => document.body.style.cursor);
  expect(await cursor()).toBe('none');
  await page.mouse.move(...placeOf('title', 2));
  expect(await menu(page)).toBe('title 2');
  expect(await cursor()).toBe('default');
  await click(page, 'title', 1);
  expect(await menu(page)).toBe('houses 2');
  // House 5 is locked.
  await click(page, 'houses', 3);
  expect(await menu(page)).toBe('houses 2');
  await click(page, 'houses', 1);
  expect(await cursor()).toBe('none');
  expect(await progress(page)).toEqual({ status: 'playing', score: 0, lives: 6, number: 2 });

  await calm(page);
  await page.evaluate(() => {
    const { state } = window.__game;
    Object.assign(state, { score: 1230, lives: 0 });
    Object.assign(state.stage.player, { mode: 'dead', deathCause: 'fall' });
    state.stage.respawnIn = 0.1;
  });
  await pass(page, 2);
  expect((await progress(page)).status).toBe('gameOver');
  const first = { score: 1230, reached: 2, from: 2, date: expect.any(String) };
  expect((await saved(page)).scores).toEqual([first]);
  await press(page, 'Escape');
  expect(await menu(page)).toBe('title 0');

  // Given up, a game counts as well.
  await press(page, 'Enter');
  await page.evaluate(() => void (window.__game.state.score = 500));
  await press(page, 'Escape', 'ArrowUp', 'Enter');
  expect(await menu(page)).toBe('title 0');
  expect(await saved(page)).toMatchObject({ reached: 4, scores: [first, { score: 500, reached: 1, from: null }] });
  expect(errors).toEqual([]);
});

test('a gamepad starts, moves, jumps, wires and pauses', async ({ page }) => {
  await page.addInitScript(() => {
    const pads: (object | null)[] = [null];
    navigator.getGamepads = () => pads as (Gamepad | null)[];
    Object.assign(window, { pads });
  });
  /** Holds the given buttons and the stick for so long. */
  const hold = async (buttons: number[], x: number, seconds: number) => {
    await page.evaluate(
      ([buttons, x]) => {
        const { pads } = window as unknown as { pads: unknown[] };
        const list = Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 }));
        pads[0] = { index: 0, axes: [x, 0, 0, 0], buttons: list };
      },
      [buttons, x] as const,
    );
    await pass(page, seconds);
  };
  const [A, B, X, START] = [0, 1, 2, 9];
  const errors = await open(page, '/');
  await hold([], 0, FRAME);
  await hold([A], 0, 0.4);
  expect(await menu(page)).toBeNull();
  expect((await player(page)).mode).toBe('ground');
  await hold([], 0, FRAME);
  await hold([A], 0, 2 * FRAME);
  expect((await player(page)).mode).toBe('air');

  await calm(page);
  await place(page, 600, corridorFloor(1));
  await hold([], 0, 0.3);
  // Half the way is not enough.
  await hold([], 0.4, 0.3);
  expect((await player(page)).x).toBe(600);
  await hold([], 1, 0.5);
  const { x } = await player(page);
  expect(x).toBeGreaterThan(650);
  expect((await corridors(page))[1]!.laid).not.toContain(true);
  await hold([X], 1, 1);
  expect((await player(page)).x).toBeGreaterThan(x + 50);
  expect((await corridors(page))[1]!.laid).toContain(true);

  await hold([START], 0, FRAME);
  expect(await menu(page)).toBe('pause 0');
  await hold([], 0, FRAME);
  await hold([B], 0, FRAME);
  expect(await menu(page)).toBeNull();
  await page.evaluate(() => void ((window as unknown as { pads: unknown[] }).pads[0] = null));
  await pass(page, FRAME);
  expect(await menu(page)).toBe('pause 0');
  expect(errors).toEqual([]);
});
