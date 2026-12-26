import { expect, type Page } from '@playwright/test';
import { STOREY } from '../src/sim/constants';
import type { Ticker } from 'pixi.js';
import type { GameState, Stage } from '../src/sim/game';
import type { HouseState } from '../src/sim/house/step';
import { tierFloor } from '../src/sim/sewer/layout';
import type { SewerState } from '../src/sim/sewer/step';

declare global {
  interface Window {
    /** Exposed by the game in dev mode. Each test knows for itself whether it is in a house or in a sewer. */
    __game: { state: Omit<GameState, 'stage'> & { stage: Omit<HouseState, 'kind'> & Omit<SewerState, 'kind'> & Pick<Stage, 'kind'> }; ticker: Ticker };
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

/** Removes the enemies, which would otherwise interfere with score and lives. */
export const calm = (page: Page) => page.evaluate(() => void (window.__game.state.stage.enemies = []));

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
export async function open(page: Page, path = '/'): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(path);
  // The page has loaded before the renderer is ready.
  await page.waitForFunction(() => window.__game);
  await expect.poll(async () => (await player(page)).mode).toBe('ground');
  return errors;
}
