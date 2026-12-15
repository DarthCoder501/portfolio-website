import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config'

export default defineConfig({
  ...bootstrap,
  testDir: '.',
  testMatch: 'map-dialog.spec.ts',
})
