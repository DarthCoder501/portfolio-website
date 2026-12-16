import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'

const cwd = resolve(import.meta.dirname, '../..')
const url = 'http://127.0.0.1:4201'

export default defineConfig({
  testDir: '.',
  testMatch: ['sea-mist.spec.ts', 'ocean.spec.ts'],
  workers: 2,
  reporter: 'list',
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', viewport: { width: 1366, height: 768 } } },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: 'sirv dist --host 127.0.0.1 --port 4201',
    cwd,
    url,
    reuseExistingServer: false,
  },
})
