import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',

  // Authentication tests can affect shared test data and sessions.
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,

  // 1. Shows live pass/fail counts in GitHub logs AND generates the HTML report
  reporter: process.env.CI 
    ? [['list'], ['html', { open: 'never' }], ['github']] 
    : [['list'], ['html']],

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
