import base from '../../stryker.config.js'

export default {
  ...base,
  mutate: ['src/enhance/contact.ts', 'src/sections/Raftel.tsx'],
  testFiles: ['tests/contact/*.test.ts'],
  vitest: { configFile: 'tests/contact/vitest.config.ts' },
}
