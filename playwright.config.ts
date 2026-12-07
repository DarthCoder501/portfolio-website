import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/tooling',
  testMatch: '**/*.spec.ts',
  outputDir: 'test-results/playwright',
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
})
