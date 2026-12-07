import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/tooling/**/*.test.ts', 'tests/tooling/**/*.test.js', 'tests/tooling/**/*.integration.ts'],
    passWithNoTests: false,
    testTimeout: 180000,
  },
})
