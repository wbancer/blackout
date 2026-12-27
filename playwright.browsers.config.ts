import { defineConfig, devices } from '@playwright/test';
import config from './playwright.config';

/**
 * A short look at the game in other browsers: `npm run e2e:browsers`, once `npx playwright install firefox webkit` has got them.
 * For one of them alone: `npm run e2e:browsers -- --project firefox`. Under Linux add `--headed`: there, Firefox has WebGL only
 * in a window.
 */
export default defineConfig({
  ...config,
  testIgnore: [],
  testMatch: 'browsers.spec.ts',
  projects: [
    { name: 'firefox', use: { ...devices['Desktop Firefox'], launchOptions: { args: [] } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], launchOptions: { args: [] } } },
  ],
});
