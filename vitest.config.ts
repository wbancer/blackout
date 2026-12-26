import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The sweeps take some seconds, and longer on a busy machine.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
