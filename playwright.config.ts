import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:3200/',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1080, height: 1080 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ...(process.env.ALL_BROWSERS
      ? [
          { name: 'webkit', use: { ...devices['iPhone 14'] } },
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        ]
      : []),
  ],
  webServer: {
    command: 'npm run dev -- --port 3200 --strictPort',
    url: 'http://localhost:3200/',
    reuseExistingServer: !process.env.CI,
  },
})
