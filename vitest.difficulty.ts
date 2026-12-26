import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/difficulty.measure.ts'], testTimeout: 120_000, reporters: ['default'], silent: false },
});
