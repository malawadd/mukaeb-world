import { defineConfig } from '@playwright/test';

const origin = process.env.MUKAEB_TEST_ORIGIN ?? 'http://127.0.0.1:5212';
const hardware = process.env.MUKAEB_TEST_HARDWARE === '1';

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: origin,
    channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome',
    viewport: { width: 1280, height: 800 },
    launchOptions: hardware ? undefined : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  webServer: process.env.MUKAEB_TEST_ORIGIN ? undefined : [{
    command: 'npm run dev -- --host 127.0.0.1 --port 5212 --strictPort --bypass-lock',
    env: { VITE_STORY_TEST_FIXTURES: '1' },
    url: origin,
    reuseExistingServer: true,
  }, {
    command: 'npm run dev -- --host 127.0.0.1 --port 5220 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5220',
    reuseExistingServer: true,
  }],
});
