import { defineConfig } from '@playwright/test';

const url = 'http://localhost:5199';

export default defineConfig({
  testDir: 'e2e',
  // Runs in other browsers, see playwright.browsers.config.ts.
  testIgnore: 'browsers.spec.ts',
  outputDir: 'test-results',
  // Software rendering takes all cores and only reaches a few frames per second.
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL: url,
    launchOptions: {
      // Headless machines have no GPU: render WebGL in software.
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: { command: 'npm run dev -- --port 5199 --strictPort', url },
});
