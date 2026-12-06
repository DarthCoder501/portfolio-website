import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'

const cwd = resolve(import.meta.dirname, '../..')
const host = '127.0.0.1'

export default defineConfig({
  testDir: '.',
  testMatch: 'shell.spec.ts',
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4181', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', viewport: { width: 1366, height: 768 } } },
    { name: 'firefox', use: { browserName: 'firefox', viewport: { width: 1440, height: 900 } } },
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } } },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
  ],
  webServer: [
    {
      command: 'sirv dist --host 127.0.0.1 --port 4181',
      cwd,
      url: 'http://127.0.0.1:4181',
    },
    ...(['dev', 'preview'] as const).map((script, index) => {
      const port = 4182 + index
      return {
        command: `npm run ${script} -- --host ${host} --port ${port} --strictPort`,
        cwd,
        url: `http://${host}:${port}`,
      }
    }),
  ],
})
