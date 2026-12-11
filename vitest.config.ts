import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['tests/tooling/**/*.test.ts', 'tests/tooling/**/*.test.js', 'tests/tooling/**/*.integration.ts', 'tests/contracts/**/*.test.ts', 'tests/content/**/*.test.ts', 'tests/shell/**/*.test.tsx', 'tests/navigation/**/*.test.ts'],
    passWithNoTests: false,
    testTimeout: 180000,
  },
})
