import { expect, type Page } from '@playwright/test';
import { STOREY } from '../src/sim/constants';
import type { HouseState } from '../src/sim/house/step';

declare global {
  interface Window {
    /** Exposed by the game in dev mode. */
    __game: { state: HouseState };
  }
}

export const player = (page: Page) => page.evaluate(() => window.__game.state.player);
export const corridors = (page: Page) => page.evaluate(() => window.__game.state.corridors);

/** Puts the player at x on the floor at y. */
export const place = (page: Page, x: number, y: number) =>
  page.evaluate((to) => Object.assign(window.__game.state.player, to, { fallFrom: to.y, vx: 0, vy: 0 }), { x, y });

/** Completes the wiring of the given corridors. */
export const wire = (page: Page, which: number[]) =>
  page.evaluate((list) => {
    const { state } = window.__game;
    state.corridors = state.corridors.map((c, i) =>
      list.includes(i)
        ? { laid: c.laid.map(() => true), sockets: c.sockets.map((s) => ({ ...s, connected: true })), live: true }
        : c,
    );
  }, which);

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
export async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect.poll(async () => (await player(page)).mode).toBe('ground');
  return errors;
}
