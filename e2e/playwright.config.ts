import { defineConfig, devices } from '@playwright/test';
import { BASE_URL } from './server.ts';

const browsers = [
  { name: 'chromium', device: devices['Desktop Chrome'] },
  { name: 'firefox', device: devices['Desktop Firefox'] },
];

const viewports = [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
];

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  globalTimeout: 10 * 60 * 1000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: browsers.flatMap(({ name, device }) =>
    viewports.map((viewport) => ({
      name: `${name}-${viewport.width}`,
      use: { ...device, viewport },
    })),
  ),
});
