import { defineConfig } from '@playwright/test'
import { resolve } from 'node:path'
import bootstrap from '../bootstrap/playwright.config'

const url = 'http://127.0.0.1:4186'
export default defineConfig({ ...bootstrap, testDir: '.', testMatch: 'ocean.spec.ts', use: { ...bootstrap.use, baseURL: url }, webServer: { command: 'sirv dist --host 127.0.0.1 --port 4186', cwd: resolve(import.meta.dirname, '../..'), url } })
