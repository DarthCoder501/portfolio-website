// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { getVoyageFlythrough, mountFlythrough } from '../../src/enhance/flythrough'
import { createVoyageEvents } from '../../src/enhance/registry'
import { activeStageSlot, flythroughDepth, slotScrollOffset } from '../../src/motion/flythrough'

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  delete document.documentElement.dataset.voyageIsland
  delete document.documentElement.dataset.voyageStep
  delete document.documentElement.dataset.voyageMobile
})

it('maps scroll across stages cleanly and clamps ends and non-finite inputs', () => {
  expect(flythroughDepth(0, 400, 5)).toBe(0)
  expect(flythroughDepth(200, 400, 5)).toBe(2)
  expect(flythroughDepth(400, 400, 5)).toBe(4)
  expect([
    flythroughDepth(-20, 400, 5),
    flythroughDepth(900, 400, 5),
    flythroughDepth(10, 0, 5),
    flythroughDepth(10, 400, 1),
    flythroughDepth(Number.NaN, 400, 5),
  ]).toEqual([0, 4, 0, 0, 0])
  expect(slotScrollOffset(2, 400, 5)).toBe(200)
  expect(activeStageSlot(2.4, 5)).toBe(2)
  expect(activeStageSlot(2.6, 5)).toBe(3)
})

function buildPage(reduced = false) {
  document.body.innerHTML = `
    <header><nav aria-label="Voyage route"><ul>
      <li><a href="#intro">Departure</a></li>
      <li><a href="#about">East Blue</a></li>
      <li><a href="#experience">Bounty Board</a></li>
      <li><a href="#projects">Grand Line</a></li>
      <li><a href="#contact">Raftel</a></li>
    </ul></nav></header>
    <main>
      <section id="intro"><h1 id="intro-heading">Joshua Peguero</h1></section>
      <section id="about"><h2 id="about-heading">East Blue</h2></section>
      <section id="experience">
        <h2 id="experience-heading">Bounty Board</h2>
        <ol data-board="posters">
          <li data-poster="sju-swe"><article><h3>Role 1</h3><button type="button">First</button></article></li>
          <li data-poster="sju-ml"><article><h3>Role 2</h3><button type="button">Second</button></article></li>
        </ol>
        <section data-strip="recognition"><h3>Recent Hauls</h3></section>
      </section>
      <section id="projects"><h2 id="projects-heading">Grand Line</h2></section>
      <section id="contact"><h2 id="contact-heading">Raftel</h2></section>
    </main>`
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 100 })
  const scrollTo = vi.fn()
  window.scrollTo = scrollTo
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { cb(0); return 1 })
  return { events: createVoyageEvents(), scrollTo }
}

it('flies the whole page in one direction across all stops and handles focus and route jumps', () => {
  const { events, scrollTo } = buildPage()
  const progressEvents: Array<{ slot: number; islandId: string; nextIslandLabel: string | null; direction: string | null }> = []
  document.addEventListener('voyage:progress', e => {
    const d = (e as CustomEvent).detail
    progressEvents.push({ slot: d.slot, islandId: d.islandId, nextIslandLabel: d.nextIslandLabel, direction: d.direction })
  })
  const dispose = mountFlythrough(document, events)
  const main = document.querySelector<HTMLElement>('main')!
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const viewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!

  // 1 intro + 1 about + 2 posters + 1 recognition + 1 projects + 1 contact = 7 stages
  expect(main.dataset.voyageFlythrough).toBe('')
  expect(getVoyageFlythrough(document)?.stages).toHaveLength(7)
  expect(document.querySelectorAll('[data-voyage-stage]')).toHaveLength(7)
  expect(progressEvents[0]).toEqual({ slot: 0, islandId: 'intro', nextIslandLabel: 'East Blue', direction: 'right' })

  Object.defineProperty(runway, 'offsetHeight', { configurable: true, value: 700 })
  runway.getBoundingClientRect = () => ({ top: -200, bottom: 500, left: 0, right: 0, width: 800, height: 700, x: 0, y: -200, toJSON: () => ({}) })
  window.dispatchEvent(new Event('scroll'))
  expect(viewport.style.getPropertyValue('--voyage-depth')).toBe('2.0000')
  expect(document.querySelector('[data-stage-active]')?.getAttribute('data-poster')).toBe('sju-swe')

  // Focus on second poster flies directly to slot 3
  document.querySelectorAll<HTMLButtonElement>('[data-poster] button')[1].focus()
  expect(scrollTo).toHaveBeenCalledWith({ top: 100, behavior: 'instant' })

  // Route selection from Log Pose / Map flies to target island
  events.emit('route:select', { islandId: 'projects', source: 'map' })
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: 'smooth' })

  dispose()
  expect(main.dataset.voyageFlythrough).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(getVoyageFlythrough(document)).toBeUndefined()
})

it('keeps static layout when motion is reduced', () => {
  const { events } = buildPage(true)
  mountFlythrough(document, events)
  expect(document.querySelector('main')?.dataset.voyageFlythrough).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
})

it('uses native scrolling on compact mobile viewports and cleanly switches across 768px', () => {
  const { events } = buildPage(false)
  vi.stubGlobal('innerWidth', 390)

  const stops: Event[] = []
  document.addEventListener('voyage:flythrough-stop', e => stops.push(e))

  const dispose = mountFlythrough(document, events)
  const main = document.querySelector<HTMLElement>('main')!

  expect(document.documentElement.dataset.voyageMobile).toBe('true')
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(main.dataset.voyageFlythrough).toBeUndefined()
  expect(getVoyageFlythrough(document)).toBeUndefined()
  expect(document.querySelectorAll('[inert]')).toHaveLength(0)

  // Resizing above 768px mounts the 3D flythrough cleanly
  vi.stubGlobal('innerWidth', 1024)
  window.dispatchEvent(new Event('resize'))
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).not.toBeNull()
  expect(getVoyageFlythrough(document)).toBeDefined()

  // Resizing back to mobile tears down the runway, clears inert, and notifies Log Pose
  vi.stubGlobal('innerWidth', 390)
  window.dispatchEvent(new Event('resize'))
  expect(stops).toHaveLength(1)
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(document.querySelectorAll('[inert]')).toHaveLength(0)
  expect(document.documentElement.dataset.voyageMobile).toBe('true')

  dispose()
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()

  // Also works with MediaQueryList event listeners when provided
  const compactListeners = new Set<() => void>()
  const removeSpy = vi.fn((_: string, fn: () => void) => compactListeners.delete(fn))
  let compactMatches = true
  vi.stubGlobal('innerWidth', 1024)
  vi.stubGlobal('matchMedia', (query: string) => (
    query.includes('max-width')
      ? {
          get matches() { return compactMatches },
          addEventListener: (_: string, fn: () => void) => compactListeners.add(fn),
          removeEventListener: removeSpy,
        }
      : { matches: false }
  ))
  const disposeMql = mountFlythrough(document, events)
  expect(document.documentElement.dataset.voyageMobile).toBe('true')
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()

  compactMatches = false
  compactListeners.forEach(fn => fn())
  expect(document.querySelector('[data-voyage-runway]')).not.toBeNull()

  disposeMql()
  expect(removeSpy).toHaveBeenCalledTimes(1)
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()
})
