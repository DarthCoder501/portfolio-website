export default {
  testRunner: 'vitest',
  reporters: ['clear-text', 'json'],
  jsonReporter: { fileName: 'reports/mutation/stryker.json' },
  thresholds: { high: 90, low: 90, break: 90 },
  ignorePatterns: ['.tools', 'test-results', 'dist', 'playwright-report'],
  mutate: ['scripts/quality/gates.js'],
  testFiles: ['tests/tooling/gates.test.ts', 'tests/tooling/heading.test.ts', 'tests/tooling/fixtures/**/*.test.js', 'tests/contracts/**/*.test.ts', 'tests/content/**/*.test.ts', 'tests/shell/**/*.test.tsx', 'tests/navigation/**/*.test.ts'],
  vitest: { configFile: 'vitest.config.ts' },
}
