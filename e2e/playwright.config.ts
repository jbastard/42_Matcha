import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { SERVER_LOG } from './server-log.ts';

const root = join(import.meta.dirname, '..');
process.loadEnvFile(join(root, '.env'));

const port = 3300;
const baseURL = `http://localhost:${port}`;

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
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  globalTimeout: 10 * 60 * 1000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: browsers.flatMap(({ name, device }) =>
    viewports.map((viewport) => ({
      name: `${name}-${viewport.width}`,
      use: { ...device, viewport },
    })),
  ),
  webServer: {
    command: `{ node server/scripts/migrate.ts && exec node server/src/main.ts; } > "${SERVER_LOG}" 2>&1`,
    cwd: root,
    url: `${baseURL}/health`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    env: {
      NODE_ENV: 'production',
      PORT: String(port),
      PUBLIC_URL: baseURL,
      DATABASE_URL: process.env.DATABASE_URL_TEST ?? '',
    },
  },
});
