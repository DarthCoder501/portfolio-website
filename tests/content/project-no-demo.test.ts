import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { GrandLine } from '../../src/sections/GrandLine'
import { createVoyageRoute } from '../../src/content/route'

vi.mock('../../src/content/projects', async importOriginal => {
  const { PROJECT_ENTRIES } = await importOriginal<typeof import('../../src/content/projects')>()
  const entry = PROJECT_ENTRIES[0]
  return { PROJECT_ENTRIES: [{ ...entry, record: { ...entry.record, links: { repo: entry.record.links.repo } } }] }
})

it('omits the Try link for a repository without a public demo', () => {
  const html = renderToStaticMarkup(createElement(GrandLine, { stop: createVoyageRoute()[3] }))
  expect(html).toContain('Repository')
  expect(html).not.toContain('Try ')
})
