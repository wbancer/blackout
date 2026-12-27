import { expect, type Page } from '@playwright/test';
import { pass } from './game';

/** Keeps every context of the page, in the order in which they begin: first that of the game, then that of the menus. Each gets a meter at its end. */
export function watch() {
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
export const states = (page: Page) => page.evaluate(() => (window as unknown as Watched).contexts.map((c) => c.state()));
export const level = (page: Page, which: 0 | 1 = 0) => page.evaluate((i) => (window as unknown as Watched).contexts[i]!.level(), which);

export const SILENT = 0.0001;
/** The level after some more frames, as music begins with a frame. */
const next = async (page: Page, which: 0 | 1) => (await pass(page, 0.1), level(page, which));
export const isHeard = (page: Page, which: 0 | 1 = 0) => expect.poll(() => next(page, which)).toBeGreaterThan(20 * SILENT);
export const isSilent = (page: Page, which: 0 | 1 = 0) => expect.poll(() => next(page, which)).toBeLessThan(SILENT);
