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
  const tops = [0, 400, 800, 1200, 1600]
  ids.forEach((id, i) => {
    vi.spyOn(document.getElementById(`${id}-heading`)!, 'getBoundingClientRect')
      .mockImplementation(() => ({ top: tops[i] - window.scrollY } as DOMRect))
  })
  const disconnect = vi.fn()
  const observe = vi.fn()
  vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect = disconnect })
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('innerHeight', 400)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000)
  const addSpy = vi.spyOn(window, 'addEventListener')
  const removeSpy = vi.spyOn(window, 'removeEventListener')
  const events = createVoyageEvents()
  const changes = vi.fn()
  events.on('island:change', changes)
  const session = mount({ root: document, key: 'nav', events })
  const link = document.querySelector<HTMLElement>('.log-pose')!
  const needle = link.querySelector('.log-pose-needle') as unknown as SVGGElement
  const activeNeedle = link.querySelector('.log-pose-arrow') as unknown as SVGPathElement
  const restBar = link.querySelector('.log-pose-rest-bar') as unknown as SVGPathElement
  const description = link.querySelector('.log-pose-description') as HTMLElement
  expect(observe).toHaveBeenCalledWith(document.body)
  expect(addSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true })
  expect(addSpy).toHaveBeenCalledWith('resize', expect.any(Function))
  expect(link.getAttribute('href')).toBe('#voyage-route')
  expect(link.querySelector('.log-pose-charm svg.log-pose-svg')?.getAttribute('viewBox')).toBe('0 0 64 64')
  expect(link.querySelector('.log-pose-tag')?.textContent).toBe('Departure · Intro Next island: East Blue')
  expect(link.getAttribute('aria-label')).toBe('Departure · Intro Next island: East Blue. Open voyage map.')
  expect(description.getAttribute('aria-hidden')).toBe('true')
  expect(description.textContent).toBe('Scroll down  · Next island: East Blue')
  expect(needle.style.transform).toBe('rotate(-45deg)')
  expect(activeNeedle.style.display).toBe('')
  expect(restBar.style.display).toBe('none')
  expect(link.dataset.island).toBe('intro')
  expect(changes).toHaveBeenLastCalledWith({ islandId: 'intro' })

  // Scroll & resize events update island before flythrough takes over
  vi.stubGlobal('scrollY', 450)
  window.dispatchEvent(new Event('scroll'))
  expect(changes).toHaveBeenLastCalledWith({ islandId: 'about' })
  const countAtAbout = changes.mock.calls.length
  window.dispatchEvent(new Event('scroll'))
  expect(changes).toHaveBeenCalledTimes(countAtAbout)
  vi.stubGlobal('scrollY', 1700)
  window.dispatchEvent(new Event('resize'))
  expect(changes).toHaveBeenLastCalledWith({ islandId: 'contact' })
  expect(link.dataset.resting).toBe('true')
  expect(link.querySelector('.log-pose-cue')?.textContent).toBe('Voyage complete')

  // Escape dismisses tooltip; non-Escape ignores; focus & pointerenter clear dismissal
  link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  expect(link.hasAttribute('data-dismissed')).toBe(false)
  link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  expect(link.getAttribute('data-dismissed')).toBe('')
  link.dispatchEvent(new Event('focus'))
  expect(link.hasAttribute('data-dismissed')).toBe(false)
  link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  expect(link.getAttribute('data-dismissed')).toBe('')
  link.dispatchEvent(new Event('pointerenter'))
  expect(link.hasAttribute('data-dismissed')).toBe(false)

  // Flythrough progress rotates the hand-drawn Log Pose needle for right, down, and left directions
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 0, slot: 0, totalStages: 10, islandId: 'intro',
      islandLabel: 'Departure · Intro', nextIslandLabel: 'East Blue', nextIslandId: 'about', direction: 'right', bearing: 0, isLast: false,
    },
  }))
  expect(link.querySelector('.log-pose-cue')?.textContent).toBe('Next island: East Blue →')
  expect(description.textContent).toBe('Scroll right → · Next island: East Blue')
  expect(needle.style.transform).toBe('rotate(0deg)')

  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 1, slot: 1, totalStages: 10, islandId: 'about',
      islandLabel: 'East Blue · About', nextIslandLabel: 'Bounty Board', nextIslandId: 'experience', direction: 'down', bearing: 90, isLast: false,
    },
  }))
  expect(link.querySelector('.log-pose-cue')?.textContent).toBe('Next island: Bounty Board ↓')
  expect(description.textContent).toBe('Scroll down ↓ · Next island: Bounty Board')
  expect(needle.style.transform).toBe('rotate(90deg)')

  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 2, slot: 2, totalStages: 10, islandId: 'experience',
      islandLabel: 'Bounty Board · Experience', nextIslandLabel: 'Grand Line', nextIslandId: 'projects', direction: 'left', bearing: 180, isLast: false,
    },
  }))
  expect(link.querySelector('.log-pose-stage')?.textContent).toBe('Bounty Board · Experience')
  expect(link.querySelector('.log-pose-cue')?.textContent).toBe('Next island: Grand Line ←')
  expect(description.textContent).toBe('Scroll left ← · Next island: Grand Line')
  expect(needle.style.transform).toBe('rotate(180deg)')

  // Once flythrough-driven, window scroll/resize no longer emit island:change
  const countBefore = changes.mock.calls.length
  vi.stubGlobal('scrollY', 0)
  window.dispatchEvent(new Event('scroll'))
  window.dispatchEvent(new Event('resize'))
  expect(changes).toHaveBeenCalledTimes(countBefore)

  // Reaching Raftel parks the needle flat
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 9, slot: 9, totalStages: 10, islandId: 'contact',
      islandLabel: 'Raftel · Contact', nextIslandLabel: null, nextIslandId: null, direction: null, bearing: null, isLast: true,
    },
  }))
  expect(link.getAttribute('aria-label')).toBe('Raftel · Contact Voyage complete. Open voyage map.')
  expect(description.textContent).toBe('Voyage complete · Click Log Pose for Voyage Map')
  expect(link.dataset.resting).toBe('true')
  expect(activeNeedle.style.display).toBe('none')
  expect(restBar.style.display).toBe('')
  expect(needle.style.transform).toBe('')

  // Moving back off Raftel clears resting state
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 8, slot: 8, totalStages: 10, islandId: 'projects',
      islandLabel: 'Grand Line · Projects', nextIslandLabel: 'Raftel', nextIslandId: 'contact', direction: 'down', bearing: 90, isLast: false,
    },
  }))
  expect(link.hasAttribute('data-resting')).toBe(false)
  expect(activeNeedle.style.display).toBe('')
  expect(restBar.style.display).toBe('none')

  session?.dispose()
  expect(disconnect).toHaveBeenCalledOnce()
  expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function))
  expect(removeSpy).toHaveBeenCalledWith('resize', expect.any(Function))
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
  expect(link.isConnected).toBe(false)

  // Listeners are removed on dispose
  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 9, slot: 9, totalStages: 10, islandId: 'contact',
      islandLabel: 'Raftel · Contact', nextIslandLabel: null, nextIslandId: null, direction: null, bearing: null, isLast: true,
    },
  }))
  expect(link.dataset.island).toBe('projects')

  // Preserves an existing nav id on dispose
  const nav = document.querySelector('nav')!
  nav.id = 'custom-route'
  const session2 = mount({ root: document, key: 'nav', events })
  expect(document.querySelector<HTMLAnchorElement>('.log-pose')?.getAttribute('href')).toBe('#custom-route')
  session2?.dispose()
  expect(nav.id).toBe('custom-route')
})

it('preserves fallback navigation on missing markup', () => {
  const ctx = { root: document, key: 'nav' as const, events: createVoyageEvents() }
  expect(mount(ctx)).toBeUndefined()
  document.body.innerHTML = '<header><nav aria-label="Voyage route"></nav></header>'
  expect(() => mount(ctx)).toThrow('Missing voyage heading: intro-heading')
  expect(document.querySelector('nav')?.hasAttribute('id')).toBe(false)
})

it('syncs header nav aria-current during native scroll and resumes after voyage:flythrough-stop', () => {
  const ids = ['intro', 'about', 'experience', 'projects', 'contact'] as const
  document.body.innerHTML = `<header><nav aria-label="Voyage route"><ul>${
    ids.map(id => `<li><a href="#${id}">${id}</a></li>`).join('')
  }</ul></nav></header>${ids.map(id => `<h2 id="${id}-heading">${id}</h2>`).join('')}`
  const tops = [0, 400, 800, 1200, 1600]
  ids.forEach((id, i) => {
    vi.spyOn(document.getElementById(`${id}-heading`)!, 'getBoundingClientRect')
      .mockImplementation(() => ({ top: tops[i] - window.scrollY } as DOMRect))
  })
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('innerHeight', 400)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000)

  const session = mount({ root: document, key: 'nav', events: createVoyageEvents() })
  const navLink = (id: string) => document.querySelector<HTMLAnchorElement>(`nav a[href="#${id}"]`)!

  expect(navLink('intro').getAttribute('aria-current')).toBe('location')
  expect(navLink('about').hasAttribute('aria-current')).toBe(false)

  vi.stubGlobal('scrollY', 450)
  window.dispatchEvent(new Event('scroll'))
  expect(navLink('about').getAttribute('aria-current')).toBe('location')
  expect(navLink('intro').hasAttribute('aria-current')).toBe(false)

  document.dispatchEvent(new CustomEvent('voyage:progress', {
    detail: {
      depth: 3, slot: 3, totalStages: 5, islandId: 'projects',
      islandLabel: 'Grand Line · Projects', nextIslandLabel: 'Raftel', nextIslandId: 'contact', direction: 'down', bearing: 90, isLast: false,
    },
  }))
  vi.stubGlobal('scrollY', 1700)
  window.dispatchEvent(new Event('scroll'))
  expect(document.querySelector<HTMLElement>('.log-pose')?.dataset.island).toBe('projects')

  document.dispatchEvent(new CustomEvent('voyage:flythrough-stop'))
  expect(document.querySelector<HTMLElement>('.log-pose')?.dataset.island).toBe('contact')
  expect(navLink('contact').getAttribute('aria-current')).toBe('location')
  expect(navLink('about').hasAttribute('aria-current')).toBe(false)

  session?.dispose()
})

it('centers overflowing links and batches repeated scrolls until the next frame', () => {
  const ids = ['intro', 'about', 'experience', 'projects', 'contact']
  document.body.innerHTML = '<header><nav aria-label="Voyage route"><ul><a href="#intro">Start</a><a href="#contact">End</a></ul></nav></header>'
    + ids.map(id => `<h2 id="${id}-heading"></h2>`).join('')
  const list = document.querySelector('ul')!
  const move = vi.fn()
  list.scrollTo = move
  Object.defineProperties(list, { clientWidth: { value: 150 }, scrollWidth: { value: 400 } })
  Object.defineProperties(list.lastElementChild!, { offsetLeft: { value: 240 }, offsetWidth: { value: 50 } })
  const frames: FrameRequestCallback[] = []
  const cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.push(fn); return 37 })
  vi.stubGlobal('cancelAnimationFrame', cancel)
  vi.stubGlobal('scrollY', 0)
  const session = mount({ root: document, key: 'nav', events: createVoyageEvents() })
  expect(move).toHaveBeenCalledWith({ left: 0, behavior: 'auto' })
  const scroll = (y: number) => { vi.stubGlobal('scrollY', y); window.dispatchEvent(new Event('scroll')) }
  scroll(1000)
  expect(move).toHaveBeenLastCalledWith({ left: 190, behavior: 'auto' })
  scroll(0)
  expect(move).toHaveBeenCalledTimes(2)
  expect(frames).toHaveLength(1)
  frames.shift()!(0)
  expect(move).toHaveBeenCalledTimes(3)
  scroll(1000)
  expect(move).toHaveBeenCalledTimes(4)
  frames.shift()!(0)
  scroll(0)
  expect(frames).toHaveLength(1)
  session?.dispose()
  expect(cancel).toHaveBeenCalledWith(37)
  document.dispatchEvent(new Event('voyage:flythrough-stop'))
  expect(move).toHaveBeenCalledTimes(5)
})

it('leaves fitting lists alone, respects desktop navigation and skips idle scroll frames', () => {
  document.body.innerHTML = '<header><nav aria-label="Voyage route"><ul><a href="#intro">Start</a></ul></nav></header>'
    + ['intro', 'about', 'experience', 'projects', 'contact'].map(id => `<h2 id="${id}-heading"></h2>`).join('')
  const list = document.querySelector('ul')!
  list.scrollTo = vi.fn()
  const cancel = vi.fn()
  let flush = () => {}
  const request = vi.fn((fn: FrameRequestCallback) => { flush = () => fn(0); return 77 })
  vi.stubGlobal('requestAnimationFrame', request)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  vi.stubGlobal('scrollY', 0)
  const events = createVoyageEvents()
  const change = vi.fn()
  events.on('island:change', change)
  const session = mount({ root: document, key: 'nav', events })
  expect(list.scrollTo).not.toHaveBeenCalled()
  const scroll = () => window.dispatchEvent(new Event('scroll'))
  scroll()
  scroll()
  flush()
  expect(change).toHaveBeenCalledOnce()
  scroll()
  vi.stubGlobal('scrollY', 900)
  flush()
  expect(change).toHaveBeenCalledOnce()
  document.dispatchEvent(new CustomEvent('voyage:progress', { detail: {
    islandId: 'projects', islandLabel: 'Projects', nextIslandLabel: null, direction: null, bearing: null,
  } }))
  expect(list.firstElementChild?.getAttribute('aria-current')).toBe('location')
  scroll()
  expect(request).toHaveBeenCalledTimes(2)
  Object.defineProperty(list, 'scrollWidth', { value: 400 })
  document.dispatchEvent(new Event('voyage:flythrough-stop'))
  expect(list.firstElementChild?.hasAttribute('aria-current')).toBe(false)
  session?.dispose()
  expect(cancel).not.toHaveBeenCalled()
})

it('supports a bare route link and does not remeasure on an idle first frame', () => {
  document.body.innerHTML = '<header><nav aria-label="Voyage route"><a href="#intro">Start</a></nav></header>'
    + ['intro', 'about', 'experience', 'projects', 'contact'].map(id => `<h2 id="${id}-heading"></h2>`).join('')
  vi.stubGlobal('scrollY', 0)
  let flush = () => {}
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { flush = () => fn(0); return 1 })
  const session = mount({ root: document, key: 'nav', events: createVoyageEvents() })
  window.dispatchEvent(new Event('scroll'))
  vi.stubGlobal('scrollY', 900)
  flush()
  expect(document.querySelector('nav a')?.getAttribute('aria-current')).toBe('location')
  session?.dispose()
})
