import { expect, type Page } from '@playwright/test';
import { STOREY } from '../src/sim/constants';
import type { Ticker } from 'pixi.js';
import type { GameState, Stage } from '../src/sim/game';
import type { HouseState } from '../src/sim/house/step';
import { COLUMN_W, tierFloor } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';
import type { Menu } from '../src/ui/menu';

declare global {
  interface Window {
    /**
     * Exposed by the game in dev mode. Each test knows for itself whether it is in a house or in a sewer, and that there
     * is no state while the title is shown.
     */
    __game: { state: Omit<GameState, 'stage'> & { stage: Omit<HouseState, 'kind'> & Omit<SewerState, 'kind'> & Pick<Stage, 'kind'> }; menu: Menu; ticker: Ticker };
  }
}

export const player = (page: Page) => page.evaluate(() => window.__game.state.stage.player);
export const corridors = (page: Page) => page.evaluate(() => window.__game.state.stage.corridors);
/** Everything about the game except the stage itself: of that only the number of the house, if it is one. */
export const progress = (page: Page) =>
  page.evaluate(() => {
    const { status, score, lives, stage } = window.__game.state;
    return { status, score, lives, number: stage.kind === 'house' ? stage.def.number : null };
  });

/** Puts the player at x on the floor at y, wherever he was. */
export const place = (page: Page, x: number, y: number) =>
  page.evaluate((to) => Object.assign(window.__game.state.stage.player, to, { mode: 'air', fallFrom: to.y, vx: 0, vy: 0 }), { x, y });

/** Removes the enemies or crocodiles, which would otherwise interfere with score and lives. */
export const calm = (page: Page) =>
  page.evaluate(() => {
    const { stage } = window.__game.state;
    stage[stage.kind === 'house' ? 'enemies' : 'crocodiles'] = [];
  });

export const face = (page: Page, facing: 1 | -1) => page.evaluate((f) => void (window.__game.state.stage.player.facing = f), facing);

/** In a sewer: a place on the given tier that is so far left of a wall, in a run of at least 3 columns. */
export async function beforeWall(page: Page, tier: number, distance: number) {
  const walls = await page.evaluate(() => window.__game.state.stage.layout.walls);
  const xs = walls.filter((w) => w.y + w.h === tierFloor(tier)).map((w) => w.x).sort((a, b) => a - b);
  const x = xs.find((at, i) => at > 5 * COLUMN_W && at - xs[i - 1]! >= 3 * COLUMN_W)!;
  return { x: x - distance, y: tierFloor(tier), wall: x };
}

/** Stops the time and lets exactly so much of it pass, however slow the machine is. */
export const pass = (page: Page, seconds: number) =>
  page.evaluate((s) => {
    const { ticker } = window.__game;
    ticker.stop();
    for (let i = 0; i < Math.round(s * 30); i++) ticker.update(ticker.lastTime + 1000 / 30);
  }, seconds);

/** Completes the wiring of the given corridors. */
export const wire = (page: Page, which: number[]) =>
  page.evaluate((list) => {
    const { stage } = window.__game.state;
    stage.corridors = stage.corridors.map((c, i) =>
      list.includes(i)
        ? { laid: c.laid.map(() => true), sockets: c.sockets.map((s) => ({ ...s, connected: true, everConnected: true })), live: true }
        : c,
    );
  }, which);

/** In a sewer: goes up the ladder to the house that the key fits. */
export async function climbOut(page: Page) {
  const { x } = await page.evaluate(() => window.__game.state.stage.layout.goal);
  // Put down in the jaws of one, he would be back at the start.
  await calm(page);
  await place(page, x, tierFloor(0));
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await progress(page)).number, { intervals: [15] }).not.toBeNull();
  await page.keyboard.up('ArrowUp');
}

/** With real keys: from the start up the left ladder, and by a jump into the corridor above the basement. */
export async function climbAndJumpIn(page: Page, onLadder?: () => Promise<unknown>) {
  const { keyboard } = page;
  const often = { intervals: [15] };
  const floor = (await player(page)).y - STOREY;
  await keyboard.down('ArrowRight');
  await keyboard.down('ArrowUp');
  await expect.poll(async () => (await player(page)).mode, often).toBe('ladder');
  await expect.poll(async () => (await player(page)).y, often).toBeLessThan(floor + 40);
  await keyboard.up('ArrowUp');
  await onLadder?.();
  await keyboard.down('Space');
  await expect.poll(async () => (await player(page)).mode, often).toBe('ground');
  await keyboard.up('Space');
  expect((await player(page)).y).toBe(floor);
}

/** Opens the game and returns the list that collects its errors. */
export async function open(page: Page, path = '/?house=1'): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(path);
  // The page has loaded before the renderer is ready.
  await page.waitForFunction(() => window.__game);
  // On the title and in the ending there is no player to wait for.
  if (await page.evaluate(() => window.__game.state?.status === 'playing')) await expect.poll(async () => (await player(page)).mode).toBe('ground');
  return errors;
}
