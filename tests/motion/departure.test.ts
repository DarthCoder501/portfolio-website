// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { mountDeparture } from '../../src/enhance/departure'
import { createVoyageEvents } from '../../src/enhance/registry'
const opening = () => document.querySelector('#intro')?.getAttribute('data-departure')
beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn(() => Object.assign(new EventTarget(), { matches: false })))
  history.replaceState(null, '', '/')
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] })
  document.body.innerHTML = '<a data-slot="skip-link" href="#about">Skip to East Blue</a><section id="intro"><h1 id="intro-heading">Joshua Peguero</h1></section>'
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('M02-1+ shows the tunnel once and settles at the deadline', async () => {
  const events = createVoyageEvents()
  await mountDeparture(document, events)
  expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
  expect(opening()).toBe('opening')
  expect(document.querySelector('a')?.getAttribute('href')).toBe('#intro')
  vi.advanceTimersByTime(1999)
  expect(opening()).toBe('opening')
  vi.advanceTimersByTime(1)
  expect(opening()).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
  await mountDeparture(document, events)
  expect(opening()).toBeNull()
})
test.each(['reduced', 'hidden', 'fragment', 'storage denied', 'missing Departure'])('M02-1− stays static with %s', async reason => {
  if (reason === 'reduced') vi.mocked(matchMedia).mockReturnValue({ matches: true } as MediaQueryList)
  if (reason === 'hidden') vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  if (reason === 'fragment') history.replaceState(null, '', '#projects')
  if (reason === 'storage denied') vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Denied') })
  if (reason === 'missing Departure') document.querySelector('#intro')?.remove()
  const events = createVoyageEvents()
  await mountDeparture(document, events)
  expect(opening() ?? null).toBeNull()
  expect(document.querySelector('a')?.getAttribute('href')).toBe('#about')
  expect(vi.getTimerCount()).toBe(0)
  expect(sessionStorage.getItem('voyage-opening-seen')).toBeNull()
  const section = document.querySelector('#intro')
  section?.setAttribute('data-departure', 'opening')
  events.emit('effect:cancel', { cause: 'dispose' })
  events.emit('route:select', { islandId: 'about', source: 'hash' })
  document.documentElement.toggleAttribute('data-map-open')
  await Promise.resolve()
  expect(opening()).toBe(section ? 'opening' : undefined)
})
test.each([
  ['skip', 'route:select', { islandId: 'intro', source: 'skip' }],
  ['map', 'effect:cancel', { cause: 'route' }],
] as const)('M02-1− %s cancels once and clears the timer', async (_label, type, detail) => {
  const events = createVoyageEvents()
  await mountDeparture(document, events)
  vi.advanceTimersByTime(700)
  events.emit(type, detail)
  events.emit(type, detail)
  expect(opening()).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})
test.each(['scroll', 'resize', 'pagehide', 'hashchange', 'click', 'visibilitychange', 'change'])('M02-1− %s settles and disconnects listeners', async type => {
  const events = createVoyageEvents()
  const set = vi.spyOn(globalThis, 'setTimeout')
  await mountDeparture(document, events)
  const deadline = set.mock.calls.findIndex(([, delay]) => delay === 2000)
  const timer = Number(set.mock.results[deadline]?.value)
  const targets: Record<string, EventTarget> = { click: document.querySelector('a')!, visibilitychange: document, change: vi.mocked(matchMedia).mock.results[0].value }
  const target = targets[type] ?? window
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  target.dispatchEvent(new Event(type, { cancelable: true }))
  expect(opening()).toBeNull()
  expect(clear).toHaveBeenCalledWith(timer)
  const section = document.querySelector('#intro')!
  section.setAttribute('data-departure', 'opening')
  target.dispatchEvent(new Event(type))
  events.emit('effect:cancel', { cause: 'dispose' })
  expect(opening()).toBe('opening')
})

test('M02-1+ mounts Departure from the browser entry', async () => {
  const session = await (await import('../../src/entry')).sessionPromise
  try {
    expect(opening()).toBe('opening')
    expect(session.cancel('dispose')).toBe(0)
    expect(opening()).toBeNull()
  } finally {
    session.dispose()
  }
})

test('M02-1− skips detached documents and documents without a skip link', async () => {
  const events = createVoyageEvents()
  await mountDeparture(document.implementation.createHTMLDocument(), events)
  document.querySelector('a')?.remove()
  await mountDeparture(document, events)
  expect(opening()).toBeNull()
  expect(sessionStorage.getItem('voyage-opening-seen')).toBeNull()
})

test.each(['map', 500, 501] as const)('M02-1± renderer start eligibility after %s', async cause => {
  const events = createVoyageEvents()
  const pending = mountDeparture(document, events)
  if (cause === 'map') document.documentElement.setAttribute('data-map-open', 'true')
  else vi.advanceTimersByTime(cause)
  await pending
  expect(opening()).toBe(cause === 500 ? 'opening' : null)
  events.emit('effect:cancel', { cause: 'dispose' })
})
