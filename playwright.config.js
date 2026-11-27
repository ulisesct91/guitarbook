import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
// The production build runs on its own port: only it has the service worker.
const PREVIEW_PORT = 4319;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', testIgnore: /offline\.spec/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: /offline\.spec/, use: { ...devices['Pixel 7'] } },
    {
      name: 'offline',
      testMatch: /offline\.spec/,
      use: { ...devices['Pixel 7'], baseURL: `http://localhost:${PREVIEW_PORT}`, serviceWorkers: 'allow' },
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run preview -- --port ${PREVIEW_PORT} --strictPort`,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
