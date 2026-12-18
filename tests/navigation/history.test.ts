// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getVoyageFlythrough, mountFlythrough } from '../../src/enhance/flythrough'
import { createVoyageEvents } from '../../src/enhance/registry'
import { createMotionRuntime } from '../../src/motion/runtime'
import { prepareOpening } from '../../src/navigation/entry-policy'
import { mount } from '../../src/navigation/history'
import { mount as mountMap } from '../../src/navigation/map-dialog'

const ids = ['intro', 'about', 'experience', 'projects', 'contact']
const heading = (id: string) => document.getElementById(id + '-heading')!
const skip = () => document.querySelector<HTMLAnchorElement>('[data-slot="skip-link"]')!
const pose = () => document.querySelector<HTMLAnchorElement>('.log-pose')!
function click(element: Element, init: MouseEventInit = {}) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
  let native = false
  const observe = (candidate: MouseEvent) => { if (candidate === event) { native = !event.defaultPrevented; event.preventDefault() } }
  document.addEventListener('click', observe)
  element.dispatchEvent(event)
  document.removeEventListener('click', observe)
  return native
}

let cleanups: (() => void)[]
let errors: ErrorEvent[]
beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  sessionStorage.clear()
  errors = []
  const onError = (error: ErrorEvent) => errors.push(error)
  window.addEventListener('error', onError)
  cleanups = [() => window.removeEventListener('error', onError)]
  document.body.innerHTML = '<a data-slot="skip-link" href="#about">Skip to East Blue</a><header><nav aria-label="Voyage route"><a href="#contact">Contact</a><a href="#unknown">Unknown</a></nav><a class="log-pose" data-island="intro" href="#voyage-route">Map</a></header><main>' +
    ids.map(id => `<section id="${id}"><h2 id="${id}-heading">${id}</h2></section>`).join('') + '</main>'
  for (const id of ids) Object.assign(heading(id), { scrollIntoView: vi.fn() })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanups.reverse().forEach(dispose => dispose())
  vi.restoreAllMocks()
  vi.useRealTimers()
  expect(errors).toEqual([])
})

function controller(root: ParentNode = document) {
  const events = createVoyageEvents()
  const route = vi.fn()
  const cancel = vi.fn()
  events.on('route:select', route)
  events.on('effect:cancel', cancel)
  cleanups.push(mount({ root, key: 'history', events }).dispose)
  return { events, route, cancel }
}

it('N03-1+ forwards native entry focus and coalesces history signals without writing history', async () => {
  history.replaceState(null, '', '/#projects')
  const focus = vi.spyOn(heading('projects'), 'focus')
  const { events, route } = controller(document.body)
  cleanups.push(mountMap({ root: document, key: 'dialog', events }).dispose!)
  expect(heading('projects').scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' })
  const section = document.getElementById('projects')!
  expect(section.tabIndex).toBe(-1)
  section.focus()
  await Promise.resolve()
  expect(focus.mock.calls).toEqual(Array(2).fill([{ preventScroll: true }]))
  focus.mockClear(); section.focus(); skip().focus()
  await Promise.resolve()
  expect([document.activeElement, focus.mock.calls]).toEqual([skip(), []])
  pose().click()
  const push = vi.spyOn(history, 'pushState')
  history.replaceState(null, '', '/#contact')
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(document.activeElement).toBe(document.querySelector('.voyage-map-close'))
  vi.runAllTimers()
  expect([document.activeElement, document.querySelector('main')?.hasAttribute('inert')]).toEqual([heading('contact'), false])
  history.replaceState(null, '', '/#about')
  window.dispatchEvent(new HashChangeEvent('hashchange')); vi.runAllTimers()
  window.dispatchEvent(new HashChangeEvent('hashchange')); vi.runAllTimers()
  expect(route.mock.calls).toEqual([[{ islandId: 'projects', source: 'hash' }], [{ islandId: 'contact', source: 'history' }], [{ islandId: 'about', source: 'history' }]])
  expect([heading('about').tabIndex, push.mock.calls.length]).toEqual([-1, 0])
  cleanups.splice(1, 1)[0]()
  expect(section.hasAttribute('tabindex')).toBe(false)
})

it('N03-1− keeps native fallback and drops obsolete restoration on a newer action or disposal', () => {
  const { route, cancel } = controller()
  pose().setAttribute('aria-haspopup', 'dialog'); pose().setAttribute('aria-expanded', 'false')
  const link = document.querySelector<HTMLAnchorElement>('nav a')!
  const push = vi.spyOn(history, 'pushState')
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) expect(click(link, init)).toBe(true)
  expect(click(document.querySelector('a[href="#unknown"]')!)).toBe(true)
  expect([click(skip()), route.mock.lastCall]).toEqual([false, [{ islandId: 'about', source: 'hash' }]])
  route.mockClear()
  document.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  pose().dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }))
  push.mockImplementationOnce(() => { throw new DOMException('denied', 'SecurityError') })
  expect([click(link), route.mock.calls, cancel.mock.calls]).toEqual([true, [], []])
  history.replaceState(null, '', '/#projects')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  expect(vi.getTimerCount()).toBeGreaterThan(0)
  history.replaceState(null, '', '/#%ZZ')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  vi.runAllTimers()
  expect(route).not.toHaveBeenCalled()
  history.replaceState(null, '', '/#experience')
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(click(link)).toBe(false)
  const length = history.length
  expect(click(link)).toBe(false)
  vi.runAllTimers()
  expect([document.activeElement, history.length, route.mock.calls]).toEqual([heading('contact'), length, Array(2).fill([{ islandId: 'contact', source: 'hash' }])])
  history.replaceState(null, '', '/#about')
  window.dispatchEvent(new PopStateEvent('popstate'))
  cleanups.pop()!()
  vi.runAllTimers()
  expect([click(link), document.activeElement]).toEqual([true, heading('contact')])
})

it('N03-1− native anchors, missing targets and a stale current stop stay exact', () => {
  const { route } = controller()
  const outside = Object.assign(document.createElement('a'), { href: '#projects' })
  const trap = Object.assign(document.createElement('h2'), { id: 'null-heading' })
  const intro = Object.assign(document.createElement('a'), { className: 'voyage-map-stop', href: '#intro' })
  const stale = Object.assign(document.createElement('a'), { className: 'voyage-map-stop', href: '#about' })
  stale.setAttribute('aria-current', 'location')
  document.body.append(outside, trap, intro, stale)
  expect([click(outside), click(document.querySelector('a[href="#unknown"]')!)]).toEqual([true, true])
  heading('contact').remove()
  expect(click(document.querySelector('nav a')!)).toBe(true)
  expect([click(intro), location.hash]).toEqual([false, '#intro'])
  history.replaceState(null, '', '/#contact')
  const push = vi.spyOn(history, 'pushState')
  expect([click(stale), push.mock.lastCall]).toEqual([false, [null, '', '#about']])
  route.mockClear()
  vi.clearAllTimers()
  history.replaceState(null, '', '/#%ZZ')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  expect(vi.getTimerCount()).toBe(0)
  heading('experience').remove()
  history.replaceState(null, '', '/#experience')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  vi.runAllTimers()
  expect(route).not.toHaveBeenCalled()
})

it('N03-1− preserves existing user focus on initial hash mount while forwarding section or empty focus', () => {
  history.replaceState(null, '', '/#contact')
  const section = document.getElementById('contact')!
  const button = document.createElement('button')
  section.append(button)
  button.focus()
  const { route } = controller()
  expect([document.activeElement, heading('contact').scrollIntoView, route.mock.calls]).toEqual([
    button,
    expect.any(Function),
    [[{ islandId: 'contact', source: 'hash' }]],
  ])
  expect(heading('contact').scrollIntoView).not.toHaveBeenCalled()
  cleanups.pop()!()

  section.tabIndex = -1
  section.focus()
  const fromSection = controller()
  expect([document.activeElement, fromSection.route.mock.calls]).toEqual([
    heading('contact'),
    [[{ islandId: 'contact', source: 'hash' }]],
  ])
  expect(heading('contact').scrollIntoView).toHaveBeenCalledTimes(1)
  cleanups.pop()!()

  const activeSpy = vi.spyOn(document, 'activeElement', 'get').mockReturnValueOnce(null)
  const fromNull = controller()
  expect([document.activeElement, fromNull.route.mock.calls]).toEqual([
    heading('contact'),
    [[{ islandId: 'contact', source: 'hash' }]],
  ])
  expect(heading('contact').scrollIntoView).toHaveBeenCalledTimes(2)
  activeSpy.mockRestore()
})

it('N03-1+ delegates heading scrolling to flythrough with auto for history/skip and smooth for hash', () => {
  const originalMatchMedia = window.matchMedia
  window.matchMedia = vi.fn(() => ({ matches: false }) as unknown as MediaQueryList)
  cleanups.push(() => { window.matchMedia = originalMatchMedia })
  const { events } = controller()
  cleanups.push(mountFlythrough(document, events))
  const fly = getVoyageFlythrough(document)!
  const scrollToIsland = vi.spyOn(fly, 'scrollToIsland')

  expect(click(document.querySelector('nav a[href="#contact"]')!)).toBe(false)
  expect(scrollToIsland).toHaveBeenLastCalledWith('contact', 'smooth')
  expect(heading('contact').scrollIntoView).not.toHaveBeenCalled()

  history.replaceState(null, '', '/#about')
  window.dispatchEvent(new PopStateEvent('popstate'))
  vi.runAllTimers()
  expect(scrollToIsland).toHaveBeenLastCalledWith('about', 'auto')

  history.replaceState(null, '', '/')
  expect(prepareOpening(document)).toBe(true)
  expect(click(skip())).toBe(false)
  expect(scrollToIsland).toHaveBeenLastCalledWith('intro', 'auto')
  scrollToIsland.mockClear()
  expect(click(skip())).toBe(false)
  expect(scrollToIsland).toHaveBeenLastCalledWith('intro', 'auto')
})

it('N03-1− a cold fragment without its section neither focuses nor cleans the heading', () => {
  history.replaceState(null, '', '/#projects')
  const moved = heading('projects')
  document.body.append(moved)
  document.getElementById('projects')!.remove()
  const { route } = controller()
  expect(route).not.toHaveBeenCalled()
  expect(() => cleanups.pop()!()).not.toThrow()
})

it.each(['skip', 'map click', 'map Space', 'map Enter'])('N03-2+ %s cancels the real runtime timer before it can move focus', action => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const { events, route, cancel } = controller()
  const runtime = createMotionRuntime({ events })
  cleanups.push(mountMap({ root: document, key: 'dialog', events }).dispose!, runtime.dispose)
  expect([prepareOpening(document), document.body.firstElementChild, skip().textContent, skip().hash]).toEqual([true, skip(), 'Skip the voyage', '#intro'])
  const late = vi.fn(() => heading('intro').focus())
  const settled = vi.fn()
  runtime.register({ id: 'opening-fixture', start(ctx) { ctx.scheduleTimeout(late, 2000); return settled } }, { visible: true })
  vi.advanceTimersByTime(400)
  expect(runtime.getActiveEffectId()).toBe('opening-fixture')
  const length = history.length
  if (action === 'skip') {
    expect(click(skip())).toBe(false); skip().focus()
    expect([click(skip()), document.activeElement, route.mock.calls, settled.mock.calls.length]).toEqual([false, heading('intro'), [[{ islandId: 'intro', source: 'skip' }]], 1])
  } else {
    if (action === 'map click') click(pose().firstElementChild ?? pose())
    else pose().dispatchEvent(new KeyboardEvent('keydown', { key: action === 'map Enter' ? 'Enter' : ' ', bubbles: true, cancelable: true }))
    expect([cancel.mock.calls, settled.mock.calls.length]).toEqual([[[{ cause: 'route' }]], 1])
    click(document.querySelector('a.voyage-map-stop[aria-current="location"]')!)
    expect(document.activeElement).toBe(pose())
    route.mockClear()
    click(pose())
    click(document.querySelector('a.voyage-map-stop[href="#contact"]')!)
    expect([location.hash, route.mock.calls, document.querySelector('main')!.hasAttribute('inert')]).toEqual(['#contact', [[{ islandId: 'contact', source: 'map' }]], false])
  }
  vi.advanceTimersByTime(2000)
  expect([history.length, late.mock.calls, document.activeElement]).toEqual([length + 1, [], heading(action === 'skip' ? 'intro' : 'contact')])
})

it('N03-2− skips repeated loads, nonempty fragments, history loads and missing markup', () => {
  for (const fragment of ['#projects', '#unknown', '#%ZZ']) {
    history.replaceState(null, '', '/' + fragment)
    expect(prepareOpening(document)).toBe(false)
  }
  history.replaceState(null, '', '/')
  vi.spyOn(performance, 'getEntriesByType').mockReturnValueOnce([{ type: 'back_forward' }] as unknown as PerformanceEntry[])
  expect([prepareOpening(document), prepareOpening(document), sessionStorage.getItem('voyage-opening-seen'), prepareOpening(document)]).toEqual([false, true, '1', false])
  skip().remove()
  const detached = document.implementation.createHTMLDocument()
  detached.body.innerHTML = '<a data-slot="skip-link" href="#about">Skip</a>'
  expect([prepareOpening(document), prepareOpening(detached)]).toEqual([false, false])
})

it.each(['getItem', 'setItem'] as const)('N03-2− a denied storage %s keeps the native link and direct content usable', method => {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
  expect(prepareOpening(document)).toBe(false)
  expect(skip().hash).toBe('#about')
  history.replaceState(null, '', '/#projects')
  controller()
})
