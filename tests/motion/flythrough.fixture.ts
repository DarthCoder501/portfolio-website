import { vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mountFlythrough, getVoyageFlythrough } from '../../src/enhance/flythrough'

export function buildPage(reduced = false) {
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
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
  const scrollTo = vi.fn()
  window.scrollTo = scrollTo
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  let pendingFrame: FrameRequestCallback | undefined
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { pendingFrame = callback; return 1 })
  const scroll = (position: number) => {
    vi.stubGlobal('scrollY', position)
    window.dispatchEvent(new Event('scroll'))
    const callback = pendingFrame
    pendingFrame = undefined
    callback?.(0)
  }
  return { events: createVoyageEvents(), scrollTo, scroll }
}

export function mountPage() {
  const page = buildPage()
  const dispose = mountFlythrough(document, page.events)
  const controller = getVoyageFlythrough(document)!
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const viewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
  Object.defineProperty(runway, 'offsetHeight', { value: 900 })
  runway.getBoundingClientRect = () => new DOMRect(0, -window.scrollY, 1200, 900)
  return { ...page, controller, dispose, viewport, runway }
}
