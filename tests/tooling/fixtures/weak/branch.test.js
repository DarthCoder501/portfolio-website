import { expect, test } from 'vitest'
import { passage } from './branch.js'

test('P02-1- misses the shut side of the seeded conditional', () => {
  expect(passage(1)).toBe('open')
})
