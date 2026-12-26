import { expect, test } from '@playwright/test';
import { corridorFloor } from '../src/sim/house/layout';
import { calm, climbAndJumpIn, climbOut, corridors, open, place, player, progress, wire } from './game';

const SHOTS = 'test-results/shots';
const often = { intervals: [15] };

test.describe('1920x1080', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('real keys lay cable, connect sockets, finish the house and go through the sewer to the next', async ({ page }) => {
    const errors = await open(page);
    await calm(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/1-start.png` });
    const { keyboard } = page;

    // Up the ladder, across to the next corridor, and along it with Wire held.
    await climbAndJumpIn(page);
    await keyboard.down('Shift');
    await keyboard.down('ArrowUp');
    // Up stays held, so the sockets in the ceiling connect in passing.
    await expect.poll(async () => (await corridors(page))[2]!.sockets.find((s) => s.side === 'up')?.connected, often).toBe(true);
    await keyboard.up('ArrowUp');
    await expect.poll(async () => (await player(page)).x, often).toBeGreaterThan(930);
    await keyboard.up('ArrowRight');
    await expect.poll(async () => (await player(page)).vx).toBe(0);
    await page.screenshot({ path: `${SHOTS}/2-partly-wired.png` });
    const { laid } = (await corridors(page))[2]!;
    expect(laid.slice(2, 26)).not.toContain(false);
    expect(laid.slice(40)).not.toContain(true);

    await keyboard.up('Shift');
    await place(page, 1385, corridorFloor(2));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/3-socket-in-reach.png` });

    // Connect the lamp with Down: no ducking.
    await place(page, 965, corridorFloor(2));
    await keyboard.down('Shift');
    await keyboard.down('ArrowDown');
    await expect.poll(async () => (await corridors(page))[2]!.sockets.find((s) => s.side === 'down')?.connected).toBe(true);
    expect((await player(page)).ducking).toBe(false);
    await keyboard.up('ArrowDown');
    await keyboard.up('Shift');

    await wire(page, [0, 1]);
    await place(page, 1000, corridorFloor(1));
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${SHOTS}/4-half-live.png` });

    await wire(page, [0, 1, 2, 3]);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/5-flash.png` });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/6-all-live-top.png` });
    await place(page, 900, corridorFloor(3));
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${SHOTS}/7-all-live-hatch.png` });

    await keyboard.down('ArrowRight');
    await expect.poll(async () => (await player(page)).x, often).toBeGreaterThan(925);
    await keyboard.up('ArrowRight');
    await keyboard.press('ArrowDown');
    await expect.poll(async () => (await progress(page)).status).toBe('houseComplete');
    const { score } = await progress(page);
    expect(score).toBeGreaterThan(1000);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/8-complete.png` });

    await keyboard.press('Space');
    await expect.poll(() => progress(page)).toEqual({ status: 'playing', score, lives: 6, number: null });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/8a-sewer.png` });
    await climbOut(page);
    expect(await progress(page)).toEqual({ status: 'playing', score: score + 500, lives: 6, number: 2 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/8b-next-house.png` });
    expect((await corridors(page)).some((c) => c.live || c.laid.includes(true))).toBe(false);
    expect(errors).toEqual([]);
  });
});

test.describe('4K without pixel scaling', () => {
  test.use({ viewport: { width: 3840, height: 2160 } });

  test('draws at full resolution', async ({ page }) => {
    const errors = await open(page);
    await calm(page);
    await wire(page, [1, 2]);
    await place(page, 700, corridorFloor(0));
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${SHOTS}/9-4k.png` });
    expect(errors).toEqual([]);
  });
});
