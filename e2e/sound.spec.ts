import { expect, test, type Page } from '@playwright/test';
import { open, pass } from './game';

test.use({ viewport: { width: 1280, height: 720 } });

/** Keeps every context of the page, in the order in which they begin: first that of the game, then that of the menus. Each gets a meter at its end. */
function watch() {
  const contexts: { state: () => string; level: () => number }[] = [];
  Object.assign(window, { contexts });
  const { connect } = AudioNode.prototype as { connect(this: AudioNode, to: unknown, ...more: number[]): AudioNode };
  AudioNode.prototype.connect = function (this: AudioNode, to: unknown, ...more: number[]) {
    if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      const { context } = this;
      const meter = new AnalyserNode(context, { fftSize: 16384 });
      connect.call(this, meter);
      const samples = new Float32Array(meter.fftSize);
      contexts.push({
        state: () => context.state,
        level() {
          meter.getFloatTimeDomainData(samples);
          return Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
        },
      });
    }
    return connect.call(this, to, ...more);
  } as AudioNode['connect'];
}

type Watched = Window & { contexts: { state(): string; level(): number }[] };
const states = (page: Page) => page.evaluate(() => (window as unknown as Watched).contexts.map((c) => c.state()));
const level = (page: Page, which: 0 | 1 = 0) => page.evaluate((i) => (window as unknown as Watched).contexts[i]!.level(), which);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('blackout')!).settings);
const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key);
  await pass(page, 0.1);
};

const SILENT = 0.0001;
/** The level after some more frames, as music begins with a frame. */
const next = async (page: Page, which: 0 | 1) => (await pass(page, 0.1), level(page, which));
const isHeard = (page: Page, which: 0 | 1 = 0) => expect.poll(() => next(page, which)).toBeGreaterThan(20 * SILENT);
const isSilent = (page: Page, which: 0 | 1 = 0) => expect.poll(() => next(page, which)).toBeLessThan(SILENT);

test('it is silent before the first key, in a pause, and when muted', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await pass(page, 1);
  expect(await states(page)).toEqual([]);
  await press(page, 'ArrowDown');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  // The tune of the title.
  await isHeard(page);

  // In the game there is wind outside the house.
  await press(page, 'ArrowUp', 'Space');
  expect(await page.evaluate(() => window.__game.menu.length)).toBe(0);
  await pass(page, 1);
  await isHeard(page);
  await press(page, 'Escape');
  await expect.poll(() => states(page)).toEqual(['suspended', 'running']);
  await isSilent(page, 1);
  await press(page, 'ArrowDown');
  await isHeard(page, 1);
  await press(page, 'Escape');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  await isHeard(page);

  await press(page, 'KeyM');
  await isSilent(page);
  expect((await saved(page)).muted).toBe(true);
  await page.screenshot({ path: 'test-results/shots/110-muted.png' });
  await page.reload();
  await page.waitForFunction(() => window.__game);
  await press(page, 'ArrowDown');
  await expect.poll(() => states(page)).toEqual(['running', 'running']);
  await page.waitForTimeout(1500);
  expect(await level(page)).toBeLessThan(SILENT);
  await press(page, 'KeyM');
  await isHeard(page);
  expect((await saved(page)).muted).toBe(false);
  expect(errors).toEqual([]);
});

test('the volumes change in the settings', async ({ page }) => {
  await page.addInitScript(watch);
  const errors = await open(page, '/');
  await press(page, 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  await isHeard(page);
  await page.screenshot({ path: 'test-results/shots/111-volumes.png' });
  await press(page, ...Array<string>(8).fill('ArrowLeft'));
  expect(await saved(page)).toMatchObject({ sound: 7, music: 0 });
  await isSilent(page);
  await press(page, 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowRight');
  expect(await saved(page)).toMatchObject({ sound: 8, music: 2 });
  await isHeard(page);
  expect(errors).toEqual([]);
});
