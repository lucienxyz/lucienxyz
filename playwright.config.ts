import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e', timeout: 45_000, expect: { timeout: 10_000 }, retries: process.env.CI ? 1 : 0, workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:3000', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /admin\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /(public|quality)\.spec/ },
    // Changes shared data, so it runs after everything that reads it.
    { name: 'admin', use: { ...devices['Desktop Chrome'] }, testMatch: /admin\.spec/, dependencies: ['desktop', 'mobile'] },
  ],
  webServer: { command: 'npm run start', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI, timeout: 60_000 },
})
