import { defineConfig } from '@playwright/test'
import theme from './theme.config.ts'

export default defineConfig({ ...theme, testMatch: 'posters.spec.ts', outputDir: '../../test-results/posters' })
