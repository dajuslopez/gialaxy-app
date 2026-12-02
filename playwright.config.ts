import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = fs.existsSync(systemChrome);

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ...(useSystemChrome
      ? {
          launchOptions: {
            executablePath: systemChrome,
          },
        }
      : {}),
  },
  projects: [
    {
      name: 'mobile-390',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop-1440',
      use: {
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npx next start -H 127.0.0.1 -p 3000',
    url: 'http://127.0.0.1:3000/api/health',
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      BOOTSTRAP_ADMIN_EMAILS: 'parent@family.test',
      GIALAXY_USE_MOCKS: 'true',
      GIALAXY_REGION: 'asia-southeast1',
      NEXT_PUBLIC_USE_EMULATORS: 'true',
      NEXT_PUBLIC_GIALAXY_E2E_AUTH: 'true',
      NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-gialaxy.firebaseapp.com',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-gialaxy',
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'demo-gialaxy.appspot.com',
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
      NEXT_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
      FIREBASE_STORAGE_EMULATOR_HOST: '127.0.0.1:9199',
    },
  },
});
