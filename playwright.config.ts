import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: /.*\.spec\.ts$/,
  timeout: 45000,
  retries: 0,
  workers: 2,
  reporter: 'list',
  use: { locale: 'en-US', reducedMotion: 'reduce', viewport: { width: 1366, height: 820 } },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
