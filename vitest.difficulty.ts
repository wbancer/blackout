import { defineConfig } from 'vitest/config';
import { carefulReport } from './tests/careful-report';

/** Workers that share the games of the careful player. Another one measures the bot that never dodges. */
const PARTS = 6;

export default defineConfig({
  test: {
    reporters: ['default', carefulReport],
    silent: false,
    projects: [
      { test: { name: 'bot', include: ['tests/difficulty.measure.ts'], testTimeout: 120_000 } },
      ...Array.from({ length: PARTS }, (_, part) => ({
        test: { name: `careful ${part + 1}`, include: ['tests/careful.measure.ts'], testTimeout: 300_000, provide: { part, parts: PARTS } },
      })),
    ],
  },
});
