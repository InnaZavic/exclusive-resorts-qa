import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for the Exclusive Resorts inquiry-form suite.
 *
 * Highlights the assignment asks for:
 *  - retries + parallelism
 *  - HTML reporter (+ list/github in CI)
 *  - at least two browser engines (Chromium + WebKit)
 *  - a dedicated mobile (375px) project for the responsive case
 *
 * BASE_URL is overridable so the same suite can target staging or prod:
 *   BASE_URL=https://www.exclusiveresorts.com npx playwright test
 */
const BASE_URL =
  process.env.BASE_URL ?? 'https://public-site.stage.exclusiveresorts.com';

export default defineConfig({
  testDir: './playwright/tests',
  // Fail the build if someone leaves test.only in the source.
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  // Cap parallelism: the SUT is a live site, so too many concurrent sessions
  // cause contention/flake. CI pins 2; locally keep it modest.
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 2 : 1,
  timeout: 30_000,
  expect: { timeout: 7_000 },

  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }], ['list']]
    : [['html', { open: 'never' }], ['list']],

  use: {
    baseURL: BASE_URL,
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      // Mobile viewport project — drives the 375px responsive case (TC-14).
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
});
