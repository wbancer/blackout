import { describe, expect, it } from 'vitest';
import { WORLD_H, WORLD_W } from '../src/sim/constants';
import { arrowAt, boxOf, COLUMNS, entryAt } from '../src/ui/menu-layout';
import type { ScreenName } from '../src/ui/menu';

const MOST: Record<ScreenName, number> = { title: 5, houses: 9, help: 2, scores: 1, settings: 6, pause: 4 };

describe.each(Object.keys(COLUMNS) as ScreenName[])('the entries of %s', (screen) => {
  it('are on the screen, legible, and do not overlap', () => {
    expect(COLUMNS[screen].fontSize).toBeGreaterThanOrEqual(28);
    for (let i = 0; i < MOST[screen]; i++) {
      const { x, y, w, h } = boxOf(screen, i);
      expect(x).toBeGreaterThan(0);
      expect(x + w).toBeLessThan(WORLD_W);
      expect(y).toBeGreaterThan(0);
      // Below them there is a note.
      expect(y + h).toBeLessThanOrEqual(WORLD_H - 50);
      if (i > 0) expect(y).toBeGreaterThanOrEqual(boxOf(screen, i - 1).y + boxOf(screen, i - 1).h);
    }
  });

  it('are found where they are', () => {
    for (let i = 0; i < MOST[screen]; i++) {
      const { x, y, w, h } = boxOf(screen, i);
      expect(entryAt(screen, MOST[screen], x + w / 2, y + h / 2)).toBe(i);
      expect(entryAt(screen, MOST[screen], x - 5, y + h / 2)).toBeNull();
    }
    const last = boxOf(screen, MOST[screen] - 1);
    expect(entryAt(screen, MOST[screen], last.x + 5, last.y + last.h + 5)).toBeNull();
  });
});

it('has an arrow on each side of a value, and none at its name', () => {
  const { x, w } = boxOf('settings', 2);
  expect(arrowAt('settings', x + w - 14)).toBe('right');
  for (const fromRight of [135, 168]) expect(arrowAt('settings', x + w - fromRight)).toBe('left');
  expect(arrowAt('settings', x + 60)).toBeNull();
});
