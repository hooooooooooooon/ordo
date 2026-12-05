import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4174', viewport: { width: 1600, height: 1000 } },
  webServer: {
    command: 'npm run offline',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    env: { PORT: '4174', DESIGN_PM_DB: ':memory:' },
  },
});
