import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config.ts'

export default defineConfig({
  testDir: '.',
  testMatch: 'theme.spec.ts',
  workers: 2,
  reporter: 'list',
  use: bootstrap.use,
  outputDir: '../../test-results/theme',
  projects: bootstrap.projects,
  webServer: bootstrap.webServer,
})
