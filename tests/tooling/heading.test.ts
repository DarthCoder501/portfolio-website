/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { expect, test } from 'vitest'

test('P02-1+ testing library finds a heading', () => {
  render(createElement('h1', null, 'Portfolio'))
  expect(screen.getByRole('heading', { name: 'Portfolio' })).toBeTruthy()
})
