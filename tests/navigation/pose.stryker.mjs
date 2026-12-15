import base from '../../stryker.config.js'

export default {
  ...base,
  testFiles: ['tests/navigation/pose.test.ts'],
  vitest: { configFile: 'tests/navigation/pose.vitest.ts' },
  mutate: ['src/navigation/{active,bearing,pose}.ts'],
}
