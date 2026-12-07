import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config.ts'

export default defineConfig({
  ...bootstrap,
  testDir: '..',
  testMatch: ['bootstrap/shell.spec.ts', 'tooling/platform-probe.spec.ts'],
  use: { ...bootstrap.use, screenshot: 'only-on-failure' },
})
