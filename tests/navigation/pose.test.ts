// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mount } from '../../src/navigation/pose'
import { createVoyageEvents } from '../../src/enhance/registry'
import { activeIsland } from '../../src/navigation/active'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

it('N01-1+ selects exact boundaries, fractional bottom, and top of a short page', () => {
  const heading = document.createElement('h2')
  vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({ top: 100 } as DOMRect)
  const stops = [{ id: 'projects' as const, heading }]
  expect(activeIsland(stops, 0, 300, 300)).toBe('intro')
  expect(activeIsland(stops, -2, 300, 300)).toBe('intro')
  expect(activeIsland(stops, 1, 299, 500)).toBe('intro')
  expect(activeIsland(stops, 199, 300, 500)).toBe('projects')
  expect(activeIsland(stops, 199.5, 300, 500)).toBe('contact')
})

it('N01-1− emits only changed islands and releases observers and links on disposal', () => {
  const ids = ['intro', 'about', 'experience', 'projects', 'contact']
  document.body.innerHTML = '<header><nav aria-label="Voyage route"></nav></header>'
    + ids.map(id => `<h2 id="${id}-heading"></h2>`).join('')
  const disconnect = vi.fn()
  const observe = vi.fn()
  vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect = disconnect })
  vi.stubGlobal('scrollY', 0)
  const events = createVoyageEvents()
  const changes = vi.fn()
  events.on('island:change', changes)
  const session = mount({ root: document, key: 'nav', events })
  const link = document.querySelector('.log-pose')!
  const needle = link.querySelector('.log-pose-needle') as HTMLElement
  expect(observe).toHaveBeenCalledWith(document.body)
  expect(link.getAttribute('href')).toBe('#voyage-route')
  expect(link.getAttribute('aria-label')).toBe('Open voyage map. Next island: East Blue, About.')
  expect(link.querySelector('.log-pose-description')?.textContent).toBe('Next island: East Blue, About.')
  expect(needle.textContent).toBe('➤')
  expect(needle.getAttribute('aria-hidden')).toBe('true')
  expect(needle.style.transform).toBe('rotate(-45deg)')
  window.dispatchEvent(new Event('scroll'))
  expect(changes.mock.calls).toEqual([[{ islandId: 'intro' }]])
  vi.stubGlobal('scrollY', 1000)
  window.dispatchEvent(new Event('resize'))
  expect(link.getAttribute('aria-label')).toBe('Voyage complete. Open map.')
  expect(link.textContent).toBe('●MapVoyage complete.')
  expect(needle.style.transform).toBe('')
  expect(changes).toHaveBeenLastCalledWith({ islandId: 'contact' })
  session?.dispose()
  expect(disconnect).toHaveBeenCalledOnce()
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
  expect(link.isConnected).toBe(false)
  vi.stubGlobal('scrollY', 0)
  for (const event of ['scroll', 'resize']) window.dispatchEvent(new Event(event))
  expect(changes).toHaveBeenCalledTimes(2)
})

it('preserves fallback navigation on missing markup', () => {
  const ctx = { root: document, key: 'nav' as const, events: createVoyageEvents() }
  expect(mount(ctx)).toBeUndefined()
  document.body.innerHTML = '<header><nav aria-label="Voyage route"></nav></header>'
  expect(() => mount(ctx)).toThrow('Missing voyage heading: intro-heading')
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
})

it('tracks native scrolling without ResizeObserver and preserves an existing map target', () => {
  const ids = ['intro', 'about', 'experience', 'projects', 'contact']
  document.body.innerHTML = '<header><nav id="chart" aria-label="Voyage route"></nav></header>'
    + ids.map(id => `<h2 id="${id}-heading"></h2>`).join('')
  vi.stubGlobal('ResizeObserver', undefined)
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('innerHeight', 600)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(3000)
  for (const [index, el] of [...document.querySelectorAll('h2')].entries()) {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ top: index * 200 } as DOMRect)
  }
  const listen = vi.spyOn(window, 'addEventListener')
  const session = mount({ root: document, key: 'nav', events: createVoyageEvents() })
  expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true })
  vi.stubGlobal('scrollY', 500)
  window.dispatchEvent(new Event('scroll'))
  const link = document.querySelector('.log-pose')!
  expect(link.getAttribute('data-island')).toBe('about')
  expect(link.getAttribute('href')).toBe('#chart')
  link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  expect(link.hasAttribute('data-dismissed')).toBe(false)
  for (const event of ['focus', 'pointerenter']) {
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(link.getAttribute('data-dismissed')).toBe('')
    link.dispatchEvent(new Event(event))
    expect(link.hasAttribute('data-dismissed')).toBe(false)
  }
  session?.dispose()
  expect(document.querySelector('nav')?.id).toBe('chart')
})
