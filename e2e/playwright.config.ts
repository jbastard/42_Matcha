import { defineConfig, devices } from '@playwright/test';
import { DESIGN_PORT, DESIGN_URL } from './design/server.ts';
import { BASE_URL } from './server.ts';

const browsers = [
  { name: 'chromium', device: devices['Desktop Chrome'] },
  { name: 'firefox', device: devices['Desktop Firefox'] },
];

const designBrowsers = browsers.filter(({ name }) => name !== 'firefox');

const appViewports = [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
];

const designViewports = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

const colorSchemes = ['light', 'dark'] as const;

export default defineConfig({
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  globalTimeout: 15 * 60 * 1000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -w @matcha/client',
    cwd: '..',
    env: { VITE_PORT: String(DESIGN_PORT) },
    url: `${DESIGN_URL}/_design`,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
  projects: [
    ...browsers.flatMap(({ name, device }) =>
      appViewports.map((viewport) => ({
        name: `${name}-${viewport.width}`,
        testDir: './tests',
        use: { ...device, viewport, baseURL: BASE_URL },
      })),
    ),
    ...designBrowsers.flatMap(({ name, device }) =>
      designViewports.flatMap((viewport) =>
        colorSchemes.map((colorScheme) => ({
          name: `design-${name}-${viewport.width}-${colorScheme}`,
          testDir: './design',
          use: { ...device, viewport, colorScheme, baseURL: DESIGN_URL },
        })),
      ),
    ),
  ],
});
