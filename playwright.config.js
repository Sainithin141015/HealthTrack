import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  use: {
    baseURL: 'http://127.0.0.1:4181',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'node server/index.js',
    url: 'http://127.0.0.1:4181',
    env: { PORT: '4181', HOST: '127.0.0.1', DATABASE_PATH: ':memory:', ENABLE_DEMO: '1' },
  },
});
