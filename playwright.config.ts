import { defineConfig } from '@playwright/test';
// Set CHROMIUM_PATH to use a Chromium that is already installed instead of Playwright's own download.
const executablePath = process.env.CHROMIUM_PATH;
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, forbidOnly: !!process.env.CI, reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' }, // so nothing is checked halfway through a fade
    ...executablePath && { launchOptions: { executablePath } } },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
});
