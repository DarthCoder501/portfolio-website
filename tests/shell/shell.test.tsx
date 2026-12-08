// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Shell } from '../../src/Shell'
import { createVoyageRoute } from '../../src/content/route'
import {
  ENHANCEMENT_KEYS, collectRequestedKeys, createDefaultEnhancements, createVoyageEvents,
  getDocumentEnhancementKeys, getEnhancementEntryPaths, isEnhancementKey, mountEnhancements, type EnhancementRegistry, type VoyageEventBus,
} from '../../src/enhance/registry'

describe('P05-1+ Static island composition and enhancement slots', () => {
  it('renders five ordered sections, one h1, skip link, ordinary anchors, and empty art slots with scripting off', () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const route = createVoyageRoute()
    const skip = document.querySelector('a')
    expect([skip?.getAttribute('href'), skip?.textContent]).toEqual([route[1].fragment, `Skip to ${route[1].label}`])
    expect([...document.querySelectorAll('nav[aria-label="Voyage route"] a')].map((a) => [a.getAttribute('href'), a.textContent])).toEqual(route.map((s) => [s.fragment, s.label]))
    const sections = [...document.querySelectorAll('main > section')]
    expect([sections.map((s) => s.id), sections.map((s) => s.getAttribute('aria-labelledby')), sections.map((s) => s.querySelector('h1, h2')?.id)]).toEqual([route.map((s) => s.id), route.map((s) => s.headingId), route.map((s) => s.headingId)])
    expect([document.querySelectorAll('h1').length, document.querySelectorAll('h2').length]).toEqual([1, 4])
    expect([document.querySelector('[data-art-slot="voyage"]')?.textContent, document.querySelector('[data-art-slot="poster"]')?.textContent, document.querySelectorAll('[data-art-slot="island"]').length]).toEqual(['', '', 5])
  })

  it('loads and mounts each known enhancement once and runs cancel then dispose in reverse order', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const order: string[] = []; const loaderCalls = new Map<string, number>(); const mountCalls = new Map<string, number>()
    const registry: EnhancementRegistry = Object.fromEntries(ENHANCEMENT_KEYS.map((key) => [key, async () => {
      loaderCalls.set(key, (loaderCalls.get(key) ?? 0) + 1)
      return {
        mount: ({ events }) => {
          mountCalls.set(key, (mountCalls.get(key) ?? 0) + 1); order.push(`mount:${key}`)
          expect(typeof events.emit).toBe('function')
          return { cancel: (c) => order.push(`cancel:${key}:${c}`), dispose: () => order.push(`dispose:${key}`) }
        },
      }
    }]))
    const session = await mountEnhancements(document, registry)
    expect([session.mounted, session.failed, session.ignored]).toEqual([[...ENHANCEMENT_KEYS], [], []])
    for (const key of ENHANCEMENT_KEYS) { expect(loaderCalls.get(key)).toBe(1); expect(mountCalls.get(key)).toBe(1) }
    const cancelEvents: string[] = []
    session.events.on('effect:cancel', ({ cause }) => cancelEvents.push(cause))
    expect([session.cancel('skip'), [...cancelEvents]]).toEqual([0, ['skip']])
    expect([session.dispose(), [...cancelEvents]]).toEqual([0, ['skip', 'dispose']])
    session.events.emit('effect:cancel', { cause: 'hidden' })
    session.events.on('effect:cancel', ({ cause }) => cancelEvents.push(cause))
    expect([session.cancel('route'), session.dispose(), cancelEvents]).toEqual([0, 0, ['skip', 'dispose']])
    const rev = [...ENHANCEMENT_KEYS].reverse()
    expect(order).toEqual([...ENHANCEMENT_KEYS.map((k) => `mount:${k}`), ...rev.map((k) => `cancel:${k}:skip`), ...rev.map((k) => `cancel:${k}:dispose`), ...rev.map((k) => `dispose:${k}`)])
  })

  it('provides safe default loaders, browser entry boot, and typed event bus', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const expectedPaths = [
      ['nav', '../navigation/pose.ts'], ['dialog', '../navigation/map-dialog.ts'], ['history', '../navigation/history.ts'],
      ['runtime', '../motion/runtime.ts'], ['hat', './hat.ts'], ['project-cylinder', './project-cylinder.ts'],
      ['project-flip', './project-flip.ts'], ['project-gesture', './project-gesture.ts'],
    ] as const
    expect(Object.entries(getEnhancementEntryPaths())).toEqual(expectedPaths)
    expect(Object.keys(createDefaultEnhancements({}))).toEqual([])
    const defaultKeys = Object.keys(createDefaultEnhancements())
    expect(defaultKeys.every(isEnhancementKey)).toBe(true)
    const mounts: string[] = []
    const mapped = createDefaultEnhancements(Object.fromEntries(expectedPaths.map(([k, p]) => [p, async () => (k === 'hat' ? ({} as never) : { mount: ({ key, events }) => { events.on('island:change', ({ islandId }) => mounts.push(`${k}:${islandId}`)); if (k === 'nav') events.clear(); if (k === 'dialog') expect(events.emit('island:change', { islandId: 'about' })).toBe(0); mounts.push(`${k}:${key}`) } })])))
    expect(Object.keys(mapped)).toEqual([...ENHANCEMENT_KEYS])
    const sMapped = await mountEnhancements(document, mapped)
    expect([sMapped.mounted, sMapped.failed, sMapped.events.emit('island:change', { islandId: 'intro' }), mounts, sMapped.cancel('skip'), sMapped.dispose()]).toEqual([
      ENHANCEMENT_KEYS.filter((k) => k !== 'hat'), ['hat'], 0, ['nav:nav', 'dialog:about', 'dialog:dialog', ...ENHANCEMENT_KEYS.slice(2).filter((k) => k !== 'hat').map((k) => `${k}:${k}`), ...ENHANCEMENT_KEYS.filter((k) => k !== 'hat' && k !== 'nav').map((k) => `${k}:intro`)], 0, 0,
    ])

    const { sessionPromise } = await import('../../src/entry')
    const booted = await sessionPromise
    expect([[...booted.mounted, ...booted.failed].sort(), booted.failed, booted.dispose()]).toEqual([[...defaultKeys].sort(), [], 0])

    const bus = createVoyageEvents()
    const seenA: string[] = []; const seenB: string[] = []
    const unsubA = bus.on('island:change', ({ islandId }) => seenA.push(islandId))
    const unsubRef: { fn?: () => void } = {}
    bus.on('island:change', () => unsubRef.fn?.())
    unsubRef.fn = bus.on('island:change', ({ islandId }) => seenB.push(`late:${islandId}`))
    bus.on('island:change', ({ islandId }) => seenB.push(islandId))
    bus.emit('island:change', { islandId: 'projects' })
    unsubA()
    bus.emit('island:change', { islandId: 'contact' })
    expect([seenA, seenB]).toEqual([['projects'], ['projects', 'contact']])
    bus.clear()
    expect([bus.emit('island:change', { islandId: 'intro' }), seenB]).toEqual([0, ['projects', 'contact']])
  })
})

describe('P05-1− Adverse enhancement isolation and unknown module handling', () => {
  it('isolates rejected imports, mount throws, partial handles, and cancel/dispose throws while preserving the route', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const okMount = vi.fn(() => ({ cancel: () => { throw new Error('cancel boom') }, dispose: () => { throw new Error('dispose boom') } }))
    const survivorDispose = vi.fn(); const cancelOnly = vi.fn(); const leaked: string[] = []
    const registry: EnhancementRegistry = {
      nav: async () => ({ mount: okMount }), dialog: async () => { throw new Error('chunk failed') },
      history: async () => ({ mount: ({ events }) => { events.on('effect:cancel', ({ cause }) => leaked.push(cause)); throw new Error('init failed') } }),
      runtime: async () => ({ mount: () => ({ dispose: survivorDispose }) }), hat: async () => ({ mount: () => ({ cancel: cancelOnly }) }),
    }
    const session = await mountEnhancements(document, registry, { keys: ['nav', 'dialog', 'history', 'runtime', 'hat', 'project-flip', 'unknown-mod', 'nav', ''] })
    expect([session.mounted, session.failed, session.ignored, okMount.mock.calls.length]).toEqual([['nav', 'runtime', 'hat'], ['dialog', 'history'], ['unknown-mod'], 1])
    const route = createVoyageRoute()
    expect([document.querySelector('main') !== null, [...document.querySelectorAll('main > section')].map((s) => s.id), [...document.querySelectorAll('nav[aria-label="Voyage route"] a')].map((a) => a.getAttribute('href')), document.querySelector('a[data-slot="skip-link"]')?.getAttribute('href')]).toEqual([true, route.map((s) => s.id), route.map((s) => s.fragment), route[1].fragment])
    expect([session.cancel('hidden'), session.dispose(), survivorDispose.mock.calls.length, leaked]).toEqual([1, 2, 1, []])
    expect(cancelOnly).toHaveBeenCalledWith('hidden')
  })

  it('rolls back only the failing mount, survives a throwing unsubscribe, and disposes only its own listeners', async () => {
    const seen: string[] = []; const shared = () => { seen.push('shared') }; let late: VoyageEventBus
    const bus = createVoyageEvents(); const on = bus.on; let offs = 0
    bus.on = (t, l) => { const off = on(t, l); return () => { if (offs++ === 1) throw new Error('off boom'); off() } }
    bus.on('island:change', () => { seen.push('app') })
    const s = await mountEnhancements(document, {
      nav: async () => ({ mount: ({ events }) => { events.on('island:change', shared); events.on('island:change', () => { seen.push('gone') })(); late = events } }),
      dialog: async () => ({ mount: ({ events }) => { events.on('island:change', () => { seen.push('a') }); events.on('island:change', shared); setTimeout(() => events.on('island:change', shared)); throw new Error('x') } }),
    }, { keys: ['nav', 'dialog'], events: bus })
    await new Promise((r) => setTimeout(r))
    bus.emit('island:change', { islandId: 'intro' })
    expect([s.mounted, s.failed, seen]).toEqual([['nav'], ['dialog'], ['app', 'shared', 'a']])
    seen.length = 0; s.dispose(); late!.on('island:change', shared); bus.emit('island:change', { islandId: 'intro' })
    expect(seen).toEqual(['app', 'a'])
  })

  it('calls each returned unsubscribe exactly once, including after dispose', async () => {
    const bus = createVoyageEvents(); const on = bus.on; let offs = 0; let late = () => {}
    bus.on = (t, l) => { const off = on(t, l); return () => { offs++; off() } }
    const s = await mountEnhancements(document, { nav: async () => ({ mount: ({ events }) => { for (let i = 0; i < 3; i++) events.on('island:change', () => {})(); late = events.on('island:change', () => {}) } }) }, { keys: ['nav'], events: bus })
    s.dispose(); late(); late()
    expect(offs).toBe(4)
  })

  it('ignores unknown keys in data-enhance and validates enhancement key guard', () => {
    document.body.innerHTML = ''
    expect([collectRequestedKeys(document).known, getDocumentEnhancementKeys()]).toEqual([['nav', 'dialog', 'history', 'runtime', 'hat'], ['nav', 'dialog', 'history', 'runtime', 'hat']])
    document.body.innerHTML = '<div data-enhance="  hat   unknown-x  "></div><div data-enhance=""></div>'
    const collected = collectRequestedKeys(document)
    expect([collected.known, collected.unknown, isEnhancementKey('project-cylinder'), isEnhancementKey('hijack')]).toEqual([['nav', 'dialog', 'history', 'runtime', 'hat'], ['unknown-x'], true, false])
  })

  it('runs cancel and dispose in exact reverse mount order when loaders resolve out of request order', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const order: string[] = []; let releaseNav!: () => void
    const navGate = new Promise<void>((resolve) => { releaseNav = resolve })
    const registry: EnhancementRegistry = {
      nav: async () => { await navGate; return { mount: () => { order.push('mount:nav'); return { cancel: (c) => order.push(`cancel:nav:${c}`), dispose: () => order.push('dispose:nav') } } } },
      dialog: async () => ({ mount: () => { order.push('mount:dialog'); releaseNav(); return { cancel: (c) => order.push(`cancel:dialog:${c}`), dispose: () => order.push('dispose:dialog') } } }),
    }
    const session = await mountEnhancements(document, registry, { keys: ['nav', 'dialog'] })
    expect([session.mounted, session.cancel('route'), session.dispose()]).toEqual([['dialog', 'nav'], 0, 0])
    expect(order).toEqual(['mount:dialog', 'mount:nav', 'cancel:nav:route', 'cancel:dialog:route', 'cancel:nav:dispose', 'cancel:dialog:dispose', 'dispose:nav', 'dispose:dialog'])
  })

  it('contains throwing effect:cancel listeners and finishes cancelling and disposing all handles', async () => {
    document.body.innerHTML = renderToStaticMarkup(<Shell />)
    const events: string[] = []
    const registry: EnhancementRegistry = {
      nav: async () => ({ mount: () => ({ cancel: (c) => events.push(`cancel:nav:${c}`), dispose: () => events.push('dispose:nav') }) }),
      dialog: async () => ({ mount: () => ({ cancel: (c) => events.push(`cancel:dialog:${c}`), dispose: () => events.push('dispose:dialog') }) }),
    }
    const session = await mountEnhancements(document, registry, { keys: ['nav', 'dialog'] })
    session.events.on('effect:cancel', () => { throw new Error('listener boom') })
    session.events.on('effect:cancel', ({ cause }) => events.push(`seen:${cause}`))
    expect([session.cancel('skip'), session.dispose()]).toEqual([1, 1])
    const customEvents: string[] = []
    const badBus = { on: () => () => {}, emit: () => { throw new Error('emit boom') }, clear: () => { throw new Error('clear boom') } }
    const sCustom = await mountEnhancements(document, { nav: async () => ({ mount: () => ({ cancel: (c) => customEvents.push(c), dispose: () => customEvents.push('disposed') }) }) }, { keys: ['nav'], events: badBus })
    expect([sCustom.cancel('skip'), sCustom.dispose(), customEvents]).toEqual([1, 1, ['skip', 'dispose', 'disposed']])
    expect(events).toEqual(['seen:skip', 'cancel:dialog:skip', 'cancel:nav:skip', 'seen:dispose', 'cancel:dialog:dispose', 'cancel:nav:dispose', 'dispose:dialog', 'dispose:nav'])
  })

  it.each(['route', 'dispose'] as const)('finishes teardown once when %s triggers disposal', async (cause) => {
    const calls: string[] = []
    const session = await mountEnhancements(document, {
      nav: async () => ({ mount: () => ({ cancel: (r) => calls.push(`nav:${r}`), dispose: () => calls.push('nav:disposed') }) }),
      dialog: async () => ({ mount: () => ({ cancel: (r) => { calls.push(`dialog:${r}`); session.dispose() }, dispose: () => calls.push('dialog:disposed') }) }),
    }, { keys: ['nav', 'dialog'] })
    session.events.on('effect:cancel', ({ cause: c }) => calls.push(`event:${c}`))
    expect(cause === 'route' ? session.cancel(cause) : session.dispose()).toBe(0)
    expect(calls).toEqual(cause === 'route' ? ['event:route', 'dialog:route', 'event:dispose', 'dialog:dispose', 'nav:dispose', 'dialog:disposed', 'nav:disposed'] : ['event:dispose', 'dialog:dispose', 'nav:dispose', 'dialog:disposed', 'nav:disposed'])

    const evCalls: string[] = []; let reDepth = 0
    const s2 = await mountEnhancements(document, { nav: async () => ({ mount: () => ({ cancel: (r) => { evCalls.push(r); if (++reDepth < 3) s2.cancel(r as 'route') }, dispose: () => evCalls.push('disposed') }) }) }, { keys: ['nav'] })
    const unsubReentrant = s2.events.on('effect:cancel', ({ cause: c }) => { if (++reDepth < 3) s2.cancel(c); evCalls.push(`re:${c}`) })
    expect(s2.cancel('route')).toBe(0)
    unsubReentrant()
    s2.events.on('effect:cancel', () => { s2.dispose() })
    s2.events.on('effect:cancel', ({ cause: c }) => evCalls.push(`event:${c}`))
    expect(cause === 'route' ? s2.cancel(cause) : s2.dispose()).toBe(0)
    expect(evCalls).toEqual(['re:route', 'route', 'event:dispose', 'dispose', 'disposed'])
  })
})
