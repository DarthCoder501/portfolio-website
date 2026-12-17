import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'

const cwd = resolve(import.meta.dirname, '../..')
const url = 'http://127.0.0.1:4202'

export default defineConfig({
  testDir: '.',
  testMatch: ['poster-hint.spec.ts', 'ink.spec.ts'],
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1366, height: 768 },
      },
    },
    {
      name: 'iphone',
      use: {
        ...devices['iPhone 13'],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: 'sirv dist --host 127.0.0.1 --port 4202',
    cwd,
    url,
    reuseExistingServer: false,
  },
})
