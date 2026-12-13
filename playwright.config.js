import { defineConfig, devices } from '@playwright/test'

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseURL = 'http://127.0.0.1:3197'
const database = mkdtempSync(join(tmpdir(), 'visual-editor-'))
process.on('exit', () => rmSync(database, { force: true, recursive: true }))

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: ['**/dev/e2e.spec.{ts,js}', '**/*.spec.{ts,js}'],
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: 1,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'list',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm dev --hostname 127.0.0.1 --port 3197',
    env: {
      NEXT_PUBLIC_SERVER_URL: baseURL,
      PAYLOAD_TEST_DB: `file:${join(database, 'payload.db')}`,
    },
    reuseExistingServer: false,
    timeout: 120_000,
    url: `${baseURL}/home`,
  },
})
