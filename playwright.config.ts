import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'
import { appOrigin, appPort, cronSecret, fixtureOrigin, password, sessionSecret, token } from './tests/fixture-env.mjs'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'], baseURL: appOrigin,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined },
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'node tests/blob-fixture.mjs', url: `${fixtureOrigin}/control`, timeout: 30_000 },
    {
      command: `npm run start -- --port ${appPort} --hostname 0.0.0.0`,
      url: appOrigin,
      timeout: 60_000,
      env: {
        APP_ORIGIN: appOrigin, ADMIN_PASSWORD: password, SESSION_SECRET: sessionSecret, CRON_SECRET: cronSecret,
        BLOB_READ_WRITE_TOKEN: token, VERCEL_BLOB_API_URL: fixtureOrigin, VERCEL_BLOB_RETRIES: '0',
        NODE_OPTIONS: `--import=${resolve('tests/blob-dispatcher.mjs')}`,
      },
    },
  ],
})
