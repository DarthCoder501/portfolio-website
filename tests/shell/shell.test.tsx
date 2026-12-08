// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Shell } from '../../src/Shell'
import { createVoyageRoute } from '../../src/content/route'
import {
  ENHANCEMENT_KEYS,
  collectRequestedKeys,
  createDefaultEnhancements,
  createVoyageEvents,
  getDocumentEnhancementKeys,
  isEnhancementKey,
  mountEnhancements,
  type EnhancementRegistry,
} from '../../src/enhance/registry'

describe('P05-1+ Static island composition and enhancement slots', () => {
  it('renders five ordered sections, one h1, skip link, ordinary anchors, and empty art slots with scripting off', () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)

    const route = createVoyageRoute()
    const skip = document.querySelector('a')
    expect(skip?.getAttribute('href')).toBe(route[1].fragment)
    expect(skip?.textContent).toBe(`Skip to ${route[1].label}`)

    const navLinks = [...document.querySelectorAll('nav[aria-label="Voyage route"] a')]
    expect(navLinks.map((a) => [a.getAttribute('href'), a.textContent])).toEqual(
      route.map((stop) => [stop.fragment, stop.label]),
    )

    const sections = [...document.querySelectorAll('main > section')]
    expect(sections.map((s) => s.id)).toEqual(route.map((stop) => stop.id))
    expect(sections.map((s) => s.getAttribute('aria-labelledby'))).toEqual(route.map((stop) => stop.headingId))
    expect(document.querySelectorAll('h1')).toHaveLength(1)
    expect(document.querySelectorAll('h2')).toHaveLength(4)
    expect(sections.map((s) => s.querySelector('h1, h2')?.id)).toEqual(route.map((stop) => stop.headingId))

    expect(document.querySelector('[data-art-slot="voyage"]')?.textContent).toBe('')
    expect(document.querySelector('[data-art-slot="poster"]')?.textContent).toBe('')
    expect(document.querySelectorAll('[data-art-slot="island"]')).toHaveLength(5)
  })

  it('mounts each known enhancement once and runs cancel then dispose in reverse order', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const order: string[] = []
    const mountCalls = new Map<string, number>()

    const registry: EnhancementRegistry = Object.fromEntries(
      ENHANCEMENT_KEYS.map((key) => [
        key,
        async () => ({
          mount: ({ events }) => {
            mountCalls.set(key, (mountCalls.get(key) ?? 0) + 1)
            order.push(`mount:${key}`)
            expect(typeof events.emit).toBe('function')
            return {
              cancel: (cause) => order.push(`cancel:${key}:${cause}`),
              dispose: () => order.push(`dispose:${key}`),
            }
          },
        }),
      ]),
    )

    const session = await mountEnhancements(document, registry)
    expect(session.mounted).toEqual([...ENHANCEMENT_KEYS])
    expect(session.failed).toEqual([])
    expect(session.ignored).toEqual([])
    for (const key of ENHANCEMENT_KEYS) expect(mountCalls.get(key)).toBe(1)

    const cancelEvents: string[] = []
    session.events.on('effect:cancel', ({ cause }) => cancelEvents.push(cause))
    expect(session.cancel('skip')).toBe(0)
    expect(cancelEvents).toEqual(['skip'])

    expect(session.dispose()).toBe(0)
    expect(cancelEvents).toEqual(['skip', 'dispose'])
    session.events.emit('effect:cancel', { cause: 'hidden' })
    expect(cancelEvents).toEqual(['skip', 'dispose'])
    session.events.on('effect:cancel', ({ cause }) => cancelEvents.push(cause))
    expect(session.cancel('route')).toBe(0)
    expect(session.dispose()).toBe(0)
    expect(cancelEvents).toEqual(['skip', 'dispose'])

    const reversed = [...ENHANCEMENT_KEYS].reverse()
    expect(order).toEqual([
      ...ENHANCEMENT_KEYS.map((k) => `mount:${k}`),
      ...reversed.map((k) => `cancel:${k}:skip`),
      ...reversed.map((k) => `cancel:${k}:dispose`),
      ...reversed.map((k) => `dispose:${k}`),
    ])
  })

  it('provides safe default loaders, browser entry boot, and typed event bus', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const defaults = createDefaultEnhancements()
    expect(Object.keys(defaults)).toEqual([...ENHANCEMENT_KEYS])

    const { sessionPromise } = await import('../../src/entry')
    const booted = await sessionPromise
    expect(booted.mounted).toEqual([...ENHANCEMENT_KEYS])
    expect(booted.failed).toEqual([])
    booted.dispose()

    const bus = createVoyageEvents()
    const seenA: string[] = []
    const seenB: string[] = []
    const unsubA = bus.on('island:change', ({ islandId }) => seenA.push(islandId))
    bus.on('island:change', ({ islandId }) => seenB.push(islandId))
    bus.emit('island:change', { islandId: 'projects' })
    unsubA()
    bus.emit('island:change', { islandId: 'contact' })
    expect(seenA).toEqual(['projects'])
    expect(seenB).toEqual(['projects', 'contact'])
    bus.clear()
    bus.emit('island:change', { islandId: 'intro' })
    expect(seenB).toEqual(['projects', 'contact'])
  })
})

describe('P05-1− Adverse enhancement isolation and unknown module handling', () => {
  it('isolates rejected imports, mount throws, partial handles, and cancel/dispose throws', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const okMount = vi.fn(() => ({
      cancel: () => { throw new Error('cancel boom') },
      dispose: () => { throw new Error('dispose boom') },
    }))
    const survivorDispose = vi.fn()
    const cancelOnly = vi.fn()
    const registry: EnhancementRegistry = {
      nav: async () => ({ mount: okMount }),
      dialog: async () => { throw new Error('chunk failed') },
      history: async () => ({ mount: () => { throw new Error('init failed') } }),
      runtime: async () => ({ mount: () => ({ dispose: survivorDispose }) }),
      hat: async () => ({ mount: () => ({ cancel: cancelOnly }) }),
    }

    const session = await mountEnhancements(document, registry, {
      keys: ['nav', 'dialog', 'history', 'runtime', 'hat', 'project-flip', 'unknown-mod', 'nav', ''],
    })

    expect(session.mounted).toEqual(['nav', 'runtime', 'hat', 'project-flip'])
    expect(session.failed).toEqual(['dialog', 'history'])
    expect(session.ignored).toEqual(['unknown-mod'])
    expect(okMount).toHaveBeenCalledTimes(1)

    expect(session.cancel('hidden')).toBe(1)
    expect(cancelOnly).toHaveBeenCalledWith('hidden')
    expect(session.dispose()).toBe(2)
    expect(survivorDispose).toHaveBeenCalledTimes(1)
  })

  it('ignores unknown keys in data-enhance and validates enhancement key guard', () => {
    document.body.innerHTML = ''
    expect(collectRequestedKeys(document).known).toEqual([...getDocumentEnhancementKeys()])
    expect(getDocumentEnhancementKeys()).toEqual(['nav', 'dialog', 'history', 'runtime', 'hat'])

    document.body.innerHTML = '<div data-enhance="  hat   unknown-x  "></div><div data-enhance=""></div>'
    const collected = collectRequestedKeys(document)
    expect(collected.known).toEqual(['nav', 'dialog', 'history', 'runtime', 'hat'])
    expect(collected.unknown).toEqual(['unknown-x'])
    expect(isEnhancementKey('project-cylinder')).toBe(true)
    expect(isEnhancementKey('hijack')).toBe(false)
  })
})
