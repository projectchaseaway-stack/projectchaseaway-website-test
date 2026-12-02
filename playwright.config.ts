import { defineConfig } from '@playwright/test';

const baseURL = process.env.QA_BASE_URL || 'http://127.0.0.1:4321';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL, channel: process.env.QA_BROWSER_CHANNEL || undefined },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'reduced motion', use: { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' } },
  ],
  webServer: process.env.QA_BASE_URL ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1 --port 4321',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
