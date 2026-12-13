// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountPosters } from '../../src/enhance/posters'
import { createVoyageEvents } from '../../src/enhance/registry'
import { inkPosition } from '../../src/motion/ink'

afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren() })

it('M04-1+ · positions the reveal relative to the color layer', () => {
  expect(inkPosition({ clientX: 165, clientY: 102 }, { left: 120, top: 88 })).toEqual(['45px', '14px'])
})

function fixture() {
  document.body.innerHTML = `
    <a class="log-pose" href="#route">Map</a><p>Ordinary content</p>
    <article><h3>Guardian Life</h3><div data-poster-portrait><img><img data-poster-reveal></div></article>
    <article><h3>Missing sketch</h3><div data-poster-portrait><img data-poster-reveal></div></article>
    <article><h3>Missing color</h3><div data-poster-portrait><img></div></article>
    <div data-poster-portrait><img><img data-poster-reveal></div>`
  const portrait = document.querySelector<HTMLElement>('[data-poster-portrait]')!
  const layers = [...portrait.querySelectorAll('img')]
  for (const layer of layers) Object.defineProperty(layer, 'naturalWidth', { writable: true, value: 200 })
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  const intersection = { notify: vi.fn<(visible: boolean) => void>() }
  const observe = vi.fn()
  const disconnect = vi.fn()
  vi.stubGlobal('IntersectionObserver', class {
    observe = observe
    disconnect = disconnect
    constructor(callback: (entries: Pick<IntersectionObserverEntry, 'isIntersecting' | 'target'>[]) => void) {
      intersection.notify.mockImplementation(isIntersecting => callback([{ isIntersecting, target: portrait }]))
    }
  })
  const events = createVoyageEvents()
  const move = (pointerType = 'mouse') => portrait.dispatchEvent(new PointerEvent('pointermove', { pointerType, clientX: 60, clientY: 30 }))
  return { layers, disconnect, events, intersection, move, observe, portrait, preference }
}

it('M04-1+ · mounts only complete portrait markup and tracks a mouse over ready sketch art', () => {
  const { events, move, observe, portrait, preference } = fixture()
  const dispose = mountPosters(document, events)
  const toggle = document.querySelector('button')!
  expect(document.querySelectorAll('button')).toHaveLength(1)
  expect(observe).toHaveBeenCalledExactlyOnceWith(portrait)
  expect(toggle.outerHTML).toContain('type="button" class="ink-toggle" aria-label="Color portrait · Guardian Life" aria-pressed="false"')
  expect(toggle.textContent).toBe('Color portrait')
  move('touch')
  expect(portrait.dataset.inkPointer).toBeUndefined()
  preference.matches = true
  move()
  expect(portrait.dataset.inkPointer).toBeUndefined()
  preference.matches = false
  move()
  expect([portrait.dataset.inkPointer, portrait.style.cssText]).toEqual(['', '--ink-x: 60px; --ink-y: 30px;'])
  toggle.click()
  expect([portrait.dataset.ink, toggle.ariaPressed]).toEqual(['color', 'true'])
  portrait.dispatchEvent(new Event('pointerleave'))
  move()
  expect(portrait.style.cssText).toBe('')
  toggle.click()
  expect([portrait.dataset.ink, toggle.ariaPressed]).toEqual(['sketch', 'false'])
  dispose()
})

it('M04-1− · settles on interruption and releases work after asset failure or disposal', () => {
  const { layers: [sketch, color], disconnect, events, intersection, move, portrait } = fixture()
  mountPosters(document, events)
  const toggle = document.querySelector('button')!
  const map = document.querySelector('a')!
  const key = (k: string) => map.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
  for (const type of ['click', 'keydown']) map.addEventListener(type, event => event.stopPropagation())
  move(); intersection.notify(true); document.querySelector('p')!.click(); key('Tab')
  expect(portrait.dataset.inkPointer).toBe('')
  const interrupts = [
    () => intersection.notify(false), () => portrait.dispatchEvent(new Event('pointerleave')),
    () => events.emit('motion:change', { reduced: true }), () => events.emit('visibility:change', { hidden: true }),
    () => events.emit('route:select', { islandId: 'about', source: 'map' }), () => events.emit('effect:cancel', { cause: 'route' }),
    () => map.click(), () => key('Enter'), () => key(' '),
  ]
  for (const interrupt of interrupts) {
    move()
    interrupt()
    expect([portrait.dataset.inkPointer, portrait.style.cssText]).toEqual([undefined, ''])
  }
  toggle.click()
  color.dispatchEvent(new Event('load'))
  expect(portrait.dataset.ink).toBe('color')
  toggle.click(); move()
  Reflect.set(color, 'naturalWidth', 0)
  color.dispatchEvent(new Event('error'))
  move()
  expect([portrait.dataset.ink, portrait.dataset.inkPointer, toggle.hidden]).toEqual([undefined, undefined, true])
  expect(toggle.ariaPressed).toBe('false')
  Reflect.set(color, 'naturalWidth', 200)
  sketch.dispatchEvent(new Event('load'))
  expect(portrait.dataset.ink).toBe('sketch')
  move()
  events.emit('effect:cancel', { cause: 'dispose' })
  expect(disconnect).toHaveBeenCalledOnce()
  expect(toggle.isConnected).toBe(false)
  sketch.dispatchEvent(new Event('load'))
  move()
  expect([portrait.dataset.ink, portrait.dataset.inkPointer]).toEqual([undefined, undefined])
  portrait.dataset.inkPointer = ''
  map.click(); key('Enter'); events.emit('motion:change', { reduced: true })
  expect(portrait.dataset.inkPointer).toBe('')
})

it('boots M04 through the production entry', async () => {
  const { portrait } = fixture()
  const { sessionPromise } = await import('../../src/entry')
  const session = await sessionPromise
  expect(portrait.nextElementSibling?.tagName).toBe('BUTTON')
  session.dispose()
})
