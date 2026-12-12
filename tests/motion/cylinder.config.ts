import { defineConfig } from '@playwright/test'
import bootstrap from '../bootstrap/playwright.config'
export default defineConfig({ ...bootstrap, testDir: '.', testMatch: 'cylinder.spec.ts' })
