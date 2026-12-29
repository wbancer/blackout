import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { corridorFloor } from '../src/sim/house/layout';
import { boxOf } from '../src/ui/menu-layout';
import { fitWorld } from '../src/render/fit';
import { calm, corridors, open, pass, place, player, progress } from './game';

const [W, H] = [844, 390];
test.use({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

const FRAME = 1 / 30;
const menu = (page: Page) => page.evaluate(() => window.__game.menu.at(-1)?.screen ?? null);
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });

/** Real fingers, several at once. */
function fingers(cdp: CDPSession) {
  const down = new Map<number, { x: number; y: number }>();
  // Each event names only the finger that it is about, also the one that is lifted.
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', id: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id, ...down.get(id)! }] });
  return {
    async put(id: number, x: number, y: number) {
      const type = down.has(id) ? 'touchMove' : 'touchStart';
      down.set(id, { x, y });
      await send(type, id);
    },
    async lift(id: number) {
      await send('touchEnd', id);
      down.delete(id);
    },
  };
}

test('a game with two thumbs: from the title through a pause to the sewer', async ({ page, context }) => {
  const errors = await open(page, '/');
  await pass(page, 1);
  const hand = fingers(await context.newCDPSession(page));
  const button = (name: string) => page.getByRole('button', { name });
  const middle = async (name: string) => {
    const { x, y, width, height } = (await button(name).boundingBox())!;
    return [x + width / 2, y + height / 2] as const;
  };
  const tap = async (x: number, y: number) => {
    await hand.put(9, x, y);
    await hand.lift(9);
    await pass(page, FRAME);
  };
  /** An entry of a menu. */
  const choose = async (screen: 'title' | 'pause', index: number) => {
    const { scale, offsetX, offsetY } = fitWorld(W, H);
    const { x, y, h } = boxOf(screen, index);
    await tap(offsetX + (x + 60) * scale, offsetY + (y + h / 2) * scale);
  };

  await expect(button('Jump')).toBeHidden();
  await shot(page, '120-touch-title');
  await choose('title', 0);
  expect(await menu(page)).toBeNull();
  await expect(button('Jump')).toBeVisible();
  await pass(page, 0.5);
  expect((await player(page)).mode).toBe('ground');

  await calm(page);
  await place(page, 800, corridorFloor(1));
  await pass(page, 0.4);
  // Runs and jumps at the same time.
  await hand.put(1, 100, 300);
  await hand.put(1, 150, 300);
  await pass(page, 0.3);
  const { x } = await player(page);
  expect(x).toBeGreaterThan(850);
  await hand.put(2, ...(await middle('Jump')));
  await pass(page, 2 * FRAME);
  expect(await player(page)).toMatchObject({ mode: 'air', facing: 1 });
  await hand.lift(2);
  await pass(page, 0.6);
  expect((await player(page)).x).toBeGreaterThan(x + 50);
  expect((await corridors(page))[1]!.laid).not.toContain(true);

  // The switch, by a second finger while the first one goes on.
  await place(page, 800, corridorFloor(1));
  await expect(button('Cable')).toHaveAttribute('aria-pressed', 'false');
  await hand.put(2, ...(await middle('Cable')));
  await hand.lift(2);
  await pass(page, 0.4);
  await expect(button('Cable')).toHaveAttribute('aria-pressed', 'true');
  expect((await corridors(page))[1]!.laid).toContain(true);
  await shot(page, '121-touch-cable');

  // House 1 has a lamp at 740 below this corridor. Elsewhere he ducks.
  await place(page, 740, corridorFloor(1));
  await hand.put(1, 100, 300);
  await pass(page, 0.4);
  await place(page, 740, corridorFloor(1));
  await pass(page, 0.2);
  await hand.put(1, 100, 350);
  await pass(page, 2 * FRAME);
  expect((await corridors(page))[1]!.sockets.find((s) => s.x === 740)!.connected).toBe(true);
  await pass(page, 0.4);
  expect((await player(page)).ducking).toBe(true);
  await shot(page, '122-touch-duck');

  // Pause with the thumb still on the stick. Nothing is held afterwards, but Cable is still on.
  await hand.put(2, ...(await middle('Pause')));
  await hand.lift(2);
  await pass(page, FRAME);
  expect(await menu(page)).toBe('pause');
  await expect(button('Jump')).toBeHidden();
  await hand.lift(1);
  await shot(page, '123-touch-pause');
  await choose('pause', 0);
  expect(await menu(page)).toBeNull();
  await pass(page, 0.3);
  expect((await player(page)).ducking).toBe(false);
  await expect(button('Cable')).toHaveAttribute('aria-pressed', 'true');

  // A key hides them, a touch brings them back.
  await page.keyboard.press('KeyX');
  await pass(page, FRAME);
  await expect(button('Jump')).toBeHidden();
  await tap(400, 200);
  await expect(button('Jump')).toBeVisible();

  // Where the game waits, a tap anywhere goes on.
  await page.evaluate(() => {
    const { state } = window.__game;
    Object.assign(state, { status: 'houseComplete', lockedFor: 0 });
  });
  await pass(page, 0.5);
  await expect(button('Jump')).toBeHidden();
  await expect(button('Pause')).toBeVisible();
  await shot(page, '124-touch-go-on');
  await tap(400, 200);
  await pass(page, 0.3);
  expect(await progress(page)).toMatchObject({ status: 'playing', number: null });
  expect((await player(page)).mode).toBe('ground');
  await expect(button('Jump')).toBeVisible();
  await expect(button('Cable')).toBeHidden();
  await shot(page, '125-touch-sewer');

  // After the last life, the pause button leads to the title.
  await page.evaluate(() => {
    const { state } = window.__game;
    Object.assign(state, { lives: 0 });
    Object.assign(state.stage.player, { mode: 'dead', deathCause: 'croc' });
    state.stage.respawnIn = 0.1;
  });
  await pass(page, 2);
  expect((await progress(page)).status).toBe('gameOver');
  await tap(...(await middle('Pause')));
  expect(await menu(page)).toBe('title');
  await pass(page, 0.3);
  expect(await menu(page)).toBe('title');
  expect(errors).toEqual([]);
});

test('without a touch there are no controls', async ({ page, browser }) => {
  await page.close();
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false });
  await open(desktop);
  await pass(desktop, 0.2);
  await expect(desktop.getByRole('button', { name: 'Jump' })).toBeHidden();
  await desktop.close();
});
