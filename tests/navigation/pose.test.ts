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

it('N01-1− renders hand-drawn Log Pose SVG, rotates needle to real voyage bearings, and rests at Raftel', () => {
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
  const link = document.querySelector<HTMLElement>('.log-pose')!
  const needle = link.querySelector('.log-pose-needle') as unknown as SVGGElement
  expect(observe).toHaveBeenCalledWith(document.body)
  expect(link.getAttribute('href')).toBe('#voyage-route')
  expect(link.querySelector('svg.log-pose-svg')).not.toBeNull()
  expect(link.getAttribute('aria-label')).toBe('Departure · Intro Next island: East Blue. Open voyage map.')
  expect(needle.style.transform).toBe('rotate(-45deg)')

  // Flythrough progress rotates the hand-drawn Log Pose needle to the scroll direction and shows Next island
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 2, slot: 2, totalStages: 10, islandId: 'experience',
      islandLabel: 'Bounty Board · Experience', nextIslandLabel: 'Grand Line', nextIslandId: 'projects', direction: 'left', bearing: 180, isLast: false,
    },
  }))
  expect(link.querySelector('.log-pose-stage')?.textContent).toBe('Bounty Board · Experience')
  expect(link.querySelector('.log-pose-cue')?.textContent).toBe('Next island: Grand Line ←')
  expect(needle.style.transform).toBe('rotate(180deg)')

  // Reaching Raftel parks the needle flat
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 9, slot: 9, totalStages: 10, islandId: 'contact',
      islandLabel: 'Raftel · Contact', nextIslandLabel: null, nextIslandId: null, direction: null, bearing: null, isLast: true,
    },
  }))
  expect(link.getAttribute('aria-label')).toBe('Raftel · Contact Voyage complete. Open voyage map.')
  expect(link.dataset.resting).toBe('true')
  expect(needle.style.transform).toBe('')

  session?.dispose()
  expect(disconnect).toHaveBeenCalledOnce()
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
  expect(link.isConnected).toBe(false)
})

it('preserves fallback navigation on missing markup', () => {
  const ctx = { root: document, key: 'nav' as const, events: createVoyageEvents() }
  expect(mount(ctx)).toBeUndefined()
  document.body.innerHTML = '<header><nav aria-label="Voyage route"></nav></header>'
  expect(() => mount(ctx)).toThrow('Missing voyage heading: intro-heading')
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
})
