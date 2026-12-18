import { defineConfig, devices } from '@playwright/test';
import { env } from './config/env';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: env.retries,
  workers: env.workers,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'reports/playwright-results.json' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],
  use: {
    baseURL: env.baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    testIdAttribute: 'data-qa',
  },
  projects: [
    {
      // Offline unit tests for the RCA classifier (no browser, no network).
      name: 'rca-unit',
      testDir: './tools/rca',
      testMatch: '*.spec.ts',
    },
    {
      name: 'api',
      testDir: './tests/api',
    },
    {
      name: 'ui',
      testMatch: ['ui/**/*.spec.ts', 'integration/**/*.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
    {
      name: 'fault-injection',
      testDir: './tests/fault-injection',
      retries: 0,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
