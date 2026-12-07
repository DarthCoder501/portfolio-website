import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config.ts'

export default defineConfig({
  ...bootstrap,
  testDir: '..',
  testMatch: ['bootstrap/shell.spec.ts', 'tooling/platform-probe.spec.ts'],
  testIgnore: '**/.stryker-tmp/**',
  projects: (bootstrap.projects ?? []).filter(project => ['chromium', 'iphone'].includes(project.name ?? '')),
})
