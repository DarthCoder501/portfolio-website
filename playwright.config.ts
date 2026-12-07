import { defineConfig } from '@playwright/test'
import bootstrap from './tests/bootstrap/playwright.config.ts'

export default defineConfig({
  testDir: '.',
  testMatch: ['tests/tooling/**/*.spec.ts', 'tests/bootstrap/shell.spec.ts'],
  testIgnore: '**/.stryker-tmp/**',
  use: bootstrap.use,
  webServer: bootstrap.webServer,
  projects: (bootstrap.projects ?? []).filter(project => project.name === 'chromium'),
})
