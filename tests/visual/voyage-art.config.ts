import { defineConfig } from '@playwright/test'
import theme from './theme.config.ts'

export default defineConfig({
  ...theme,
  testMatch: 'voyage-art.spec.ts',
  outputDir: '../../test-results/voyage-art',
})
