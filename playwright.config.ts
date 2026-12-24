import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'
import { appOrigin, appPort, cronSecret, fixtureOrigin, mongoDatabase, mongoUri, password, sessionSecret } from './tests/fixture-env.mjs'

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
    { command: 'node tests/mongodb-fixture.mjs', url: `${fixtureOrigin}/control`, timeout: 30_000 },
    {
      command: `npm run start -- --port ${appPort} --hostname 0.0.0.0`,
      url: appOrigin,
      timeout: 60_000,
      env: {
        APP_ORIGIN: appOrigin, ADMIN_PASSWORD: password, SESSION_SECRET: sessionSecret, CRON_SECRET: cronSecret,
        MONGODB_URI: mongoUri, MONGODB_DATABASE: mongoDatabase,
        NODE_OPTIONS: `--import=${resolve('tests/fixture-clock.mjs')}`,
      },
    },
  ],
})
