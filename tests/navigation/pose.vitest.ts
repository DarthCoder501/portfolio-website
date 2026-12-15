import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['tests/navigation/pose.test.ts'], environment: 'jsdom' },
})
