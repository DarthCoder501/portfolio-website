export default {
  testRunner: 'vitest',
  incrementalFile: 'reports/stryker-incremental.json',
  reporters: ['clear-text', 'json'],
  jsonReporter: { fileName: 'reports/mutation/stryker.json' },
  thresholds: { high: 90, low: 90, break: 90 },
  ignorePatterns: ['.tools', 'test-results', 'dist', 'playwright-report'],
  mutate: ['scripts/quality/gates.js'],
  testFiles: ['tests/tooling/**/*.test.*', 'tests/contracts/**/*.test.ts', 'tests/content/**/*.test.ts', 'tests/shell/**/*.test.*', 'tests/contact/**/*.test.ts', 'tests/navigation/**/*.test.ts', 'tests/motion/**/*.test.ts'],
  vitest: { configFile: 'vitest.config.ts' },
}
