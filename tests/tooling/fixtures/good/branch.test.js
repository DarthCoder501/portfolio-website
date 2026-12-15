import { expect, test } from 'vitest'
import { passage } from './branch.js'

test('P02-1+ both sides of the seeded conditional', () => {
  expect(passage(1)).toBe('open')
  expect(passage(0)).toBe('shut')
  expect(passage(-1)).toBe('shut')
})
