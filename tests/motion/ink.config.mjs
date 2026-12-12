import { defineConfig } from '@playwright/test'
import platform from '../tooling/platform-playwright.config.ts'

export default defineConfig({ ...platform, testMatch: 'ink.spec.ts', outputDir: '../../test-results/ink' })
