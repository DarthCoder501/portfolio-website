// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mountDeparture } from '../../src/enhance/departure'
import { mountFlythrough } from '../../src/enhance/responsive-voyage'
import { mountAbout } from '../../src/enhance/about'
import { mountBoundaries } from '../../src/enhance/boundaries'
import { mountPosters } from '../../src/enhance/posters'
import { mountResumePreview } from '../../src/enhance/resume-preview'

vi.mock('../../src/enhance/departure', () => ({ mountDeparture: vi.fn() }))
vi.mock('../../src/enhance/responsive-voyage', () => ({ mountFlythrough: vi.fn() }))
vi.mock('../../src/enhance/about', () => ({ mountAbout: vi.fn() }))
vi.mock('../../src/enhance/boundaries', () => ({ mountBoundaries: vi.fn() }))
vi.mock('../../src/enhance/posters', () => ({ mountPosters: vi.fn() }))
vi.mock('../../src/enhance/resume-preview', () => ({ mountResumePreview: vi.fn() }))
vi.mock('../../src/enhance/registry', async original => ({
  ...await original<typeof import('../../src/enhance/registry')>(),
  mountEnhancements: vi.fn(async (_root, _registry, options) => options),
}))

it('attaches every optional effect to the shared session before bootstrap resolves', async () => {
  const { sessionPromise } = await import('../../src/entry')
  const session = await sessionPromise
  expect(Object.keys(session.events)).toEqual(Object.keys(createVoyageEvents()))
  for (const effect of [mountDeparture, mountFlythrough, mountAbout, mountBoundaries, mountPosters, mountResumePreview]) {
    expect(effect).toHaveBeenCalledWith(document, session.events)
  }
})
