import { expect, test, type Page } from '@playwright/test';
import type { Bat } from '../src/sim/house/enemies/bat';
import type { Spark } from '../src/sim/house/enemies/spark';
import type { Vermin } from '../src/sim/house/enemies/vermin';
import { CABLE_H, corridorFloor } from '../src/sim/house/layout';
import { calm, open, pass, place, progress, wire } from './game';

const SHOTS = 'test-results/shots';

test.use({ viewport: { width: 1920, height: 1080 } });

/** Changes the enemies in the order of the house data. */
const setEnemies = (page: Page, changes: Partial<Vermin | Bat | Spark>[]) =>
  page.evaluate((list) => {
    list.forEach((change, i) => Object.assign(window.__game.state.stage.enemies[i]!, change));
  }, changes);

const connectAt = (page: Page, corridor: number, x: number) =>
  page.evaluate(
    ([c, at]) => {
      const { corridors } = window.__game.state.stage;
      const old = corridors[c!]!;
      corridors[c!] = { ...old, sockets: old.sockets.map((s) => (s.x === at ? { ...s, connected: true, everConnected: true } : s)) };
    },
    [corridor, x],
  );

const shoot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });

test('vermin and the TV look right', async ({ page }) => {
  const errors = await open(page);
  // House 1, corridor 1: lamps at 740 and 1180; its TV stands at 600.
  await place(page, 1000, corridorFloor(1));
  await setEnemies(page, [{}, { x: 1120, facing: -1 }]);
  await pass(page, 0.5);
  await shoot(page, '20-caterpillar');
  await pass(page, 0.3);
  await shoot(page, '20b-caterpillar-arched');
  await place(page, 1080, corridorFloor(1) - 80);
  await setEnemies(page, [{}, { x: 1080 }]);
  await pass(page, 0.4);
  expect(await page.evaluate(() => window.__game.state.stage.enemies[1]!.mode)).toBe('stunned');
  await place(page, 1000, corridorFloor(1));
  await pass(page, 0.5);
  await shoot(page, '21-caterpillar-stunned');

  await connectAt(page, 1, 740);
  await place(page, 1100, corridorFloor(1));
  await setEnemies(page, [{}, { mode: 'walking', x: 780, facing: -1 }]);
  await pass(page, 1);
  await shoot(page, '22-chewing');
  await pass(page, 1);
  await shoot(page, '23-socket-lost');

  await setEnemies(page, [{}, { x: 810, facing: -1, mode: 'walking', ignoreFor: 9 }]);
  await wire(page, [1]);
  await pass(page, 0.9);
  await shoot(page, '24-electrocuted');
  await pass(page, 0.3);
  await shoot(page, '25-tv-walking');
  await place(page, 400, corridorFloor(1));
  await pass(page, 1.2);
  await shoot(page, '26-tv-caught');
  expect(await progress(page)).toMatchObject({ lives: 7, score: 600 });

  await open(page, '/?house=2');
  // House 2, corridor 2: two rats on the right.
  await place(page, 1200, corridorFloor(2));
  await setEnemies(page, [{}, {}, {}, { x: 1130, facing: 1 }, { x: 1440, facing: 1 }]);
  await pass(page, 0.6);
  await shoot(page, '27-rat-pushing');
  await place(page, 1180, corridorFloor(2));
  await setEnemies(page, [{}, {}, {}, { x: 1090, facing: 1 }, { x: 1280, facing: 1 }]);
  await page.keyboard.down('ArrowRight');
  await pass(page, 0.4);
  await page.keyboard.up('ArrowRight');
  await shoot(page, '28-rat-kicked');
  await pass(page, 0.24);
  await shoot(page, '29-rat-electrocuted');
  expect(await progress(page)).toMatchObject({ lives: 6, score: 150 });
  expect(errors).toEqual([]);
});

/** The enemies of one kind, placed as told; all others leave. */
const only = (page: Page, kind: string, changes: Partial<Vermin | Bat | Spark>) =>
  page.evaluate(
    ([k, change]) => {
      const { stage } = window.__game.state;
      stage.enemies = stage.enemies.filter((e) => e.kind === k).slice(0, 1);
      Object.assign(stage.enemies[0]!, change);
    },
    [kind, changes] as const,
  );

/** All live: once from the top, once from the bottom. */
async function showLit(page: Page, number: number) {
  await calm(page);
  await wire(page, [0, 1, 2, 3, 4]);
  for (const [name, corridor] of [['top', 0], ['bottom', number === 5 ? 3 : 4]] as const) {
    await place(page, 700, corridorFloor(corridor));
    await pass(page, 2);
    await shoot(page, `48-house${number}-lit-${name}`);
  }
}

test('bat, spider, web and spark look right', async ({ page }) => {
  // Many pictures, each of which takes seconds.
  test.slow();
  const errors = await open(page, '/?house=4');
  await pass(page, 0.5);
  await shoot(page, '30-house4-start');
  const bat = (x: number, goal: number): Partial<Bat> => ({
    mode: 'flying', goal, crossing: true, facing: 1, course: { x, y: corridorFloor(goal) - 62 },
  });
  await place(page, 960, corridorFloor(2));
  await only(page, 'bat', bat(560, 2));
  await page.keyboard.down('Shift');
  await pass(page, 0.5);
  await shoot(page, '31-bat-approaching');
  await page.keyboard.up('Shift');
  await pass(page, 1.9);
  await shoot(page, '32-carried');
  await place(page, 240, corridorFloor(2));
  await only(page, 'bat', { ...bat(240, 1), mode: 'flying', crossing: false, course: { x: 240, y: corridorFloor(3) - 300 }, ignoreFor: 9 });
  await pass(page, 0.4);
  await shoot(page, '33-bat-outside');
  await only(page, 'bat', bat(700, 3));
  await pass(page, 0.1);
  await wire(page, [3]);
  await pass(page, 0.2);
  await shoot(page, '33b-bat-electrocuted');
  await showLit(page, 4);

  await open(page, '/?house=5');
  await pass(page, 0.5);
  await shoot(page, '34-house5-start');
  await place(page, 700, corridorFloor(0));
  const above = { corridor: 0, x: 700, facing: 1 } as const;
  await only(page, 'spider', { ...above, dropIn: 9 });
  await pass(page, 0.6);
  await shoot(page, '35-spider-ceiling');
  await place(page, 560, corridorFloor(0));
  await only(page, 'spider', { ...above, dropIn: 0 });
  await pass(page, 0.4);
  await shoot(page, '36-spider-trembling');
  await pass(page, 0.6);
  await shoot(page, '37-spider-thread');
  await pass(page, 0.5);
  await shoot(page, '38-spider-floor');
  await pass(page, 3);
  await shoot(page, '39-web');
  const web = await page.evaluate(() => window.__game.state.stage.webs[0]!);
  await place(page, web.x - 10, corridorFloor(0));
  await pass(page, 0.2);
  await page.keyboard.down('ArrowLeft');
  await pass(page, 0.1);
  await page.keyboard.up('ArrowLeft');
  await shoot(page, '40-web-held');
  expect(await page.evaluate(() => window.__game.state.stage.webs[0]!.pulls)).toBe(1);
  await connectAt(page, 1, 520);
  await place(page, 800, corridorFloor(1));
  await only(page, 'spider', { corridor: 1, x: 590, y: corridorFloor(1) - 140, facing: -1 });
  await pass(page, 1.3);
  await shoot(page, '41-spider-chewing');
  await wire(page, [1]);
  await pass(page, 0.2);
  await shoot(page, '42-spider-electrocuted');
  await showLit(page, 5);

  await open(page, '/?house=7');
  await pass(page, 0.5);
  await shoot(page, '43-house7-start');
  await wire(page, [1]);
  await place(page, 1200, corridorFloor(1));
  const cable = corridorFloor(1) - CABLE_H;
  const [x, y] = [1100, cable];
  await page.keyboard.down('ArrowDown');
  await only(page, 'spark', { x, y, corners: [{ x: 1520, y }], lead: { x: 1520, y: y - 60, dx: 0, dy: -1 } });
  await pass(page, 0.4);
  await shoot(page, '44-spark-cable');
  await page.keyboard.up('ArrowDown');
  await place(page, 800, corridorFloor(1));
  await only(page, 'spark', { x: 700, y, corners: [], lead: { x: 960, y, dx: 1, dy: 0 } });
  await pass(page, 0.4);
  await shoot(page, '45-electrician-electrocuted');
  await pass(page, 0.6);
  await shoot(page, '46-electrician-dead');
  await pass(page, 0.4);
  await place(page, 1200, corridorFloor(1));
  await only(page, 'spark', { x: 1520, y: y - 300, corners: [], lead: { x: 1520, y: y - 40, dx: 0, dy: 1 } });
  await pass(page, 0.4);
  await shoot(page, '47-spark-main');
  await showLit(page, 7);
  expect(errors).toEqual([]);
});
