// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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
  const observe = (candidate: MouseEvent) => {
    if (candidate !== event) return
    native = !event.defaultPrevented
    event.preventDefault()
  }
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
  document.body.innerHTML = '<a data-slot="skip-link" href="#about">Skip to East Blue</a>' +
    '<header><nav aria-label="Voyage route"><a href="#contact">Contact</a><a href="#unknown">Unknown</a></nav>' +
    '<a class="log-pose" data-island="intro" href="#voyage-route">Map</a></header><main>' +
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
  pose().click()
  const push = vi.spyOn(history, 'pushState')
  history.replaceState(null, '', '/#contact')
  window.dispatchEvent(new PopStateEvent('popstate'))
  expect(document.activeElement).toBe(document.querySelector('.voyage-map-close'))
  vi.runAllTimers()
  expect(document.activeElement).toBe(heading('contact'))
  expect(document.querySelector('main')?.hasAttribute('inert')).toBe(false)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  vi.runAllTimers()
  expect(route.mock.calls).toEqual([[{ islandId: 'projects', source: 'hash' }], [{ islandId: 'contact', source: 'history' }]])
  expect(push).not.toHaveBeenCalled()
  cleanups.splice(1, 1)[0]()
  expect(section.hasAttribute('tabindex')).toBe(false)
})

it('N03-1− keeps native fallback and drops obsolete restoration on a newer action or disposal', () => {
  const { route, cancel } = controller()
  pose().setAttribute('aria-haspopup', 'dialog')
  pose().setAttribute('aria-expanded', 'false')
  const link = document.querySelector<HTMLAnchorElement>('nav a')!
  const push = vi.spyOn(history, 'pushState')
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    expect(click(link, init)).toBe(true)
  }
  expect(click(document.querySelector('a[href="#unknown"]')!)).toBe(true)
  expect(click(skip())).toBe(false)
  expect(route.mock.lastCall).toEqual([{ islandId: 'about', source: 'hash' }])
  route.mockClear()
  document.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  pose().dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }))
  push.mockImplementationOnce(() => { throw new DOMException('denied', 'SecurityError') })
  expect(click(link)).toBe(true)
  expect([route.mock.calls, cancel.mock.calls]).toEqual([[], []])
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
  expect(document.activeElement).toBe(heading('contact'))
  expect(history.length).toBe(length)
  expect(route.mock.calls).toEqual(Array(2).fill([{ islandId: 'contact', source: 'hash' }]))
  history.replaceState(null, '', '/#about')
  window.dispatchEvent(new PopStateEvent('popstate'))
  cleanups.pop()!()
  vi.runAllTimers()
  expect(click(link)).toBe(true)
  expect(document.activeElement).toBe(heading('contact'))
})

it.each(['skip', 'map click', 'map Space', 'map Enter'])('N03-2+ %s cancels the real runtime timer before it can move focus', action => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const { events, route, cancel } = controller()
  cleanups.push(mountMap({ root: document, key: 'dialog', events }).dispose!)
  const runtime = createMotionRuntime({ events })
  cleanups.push(runtime.dispose)
  expect(prepareOpening(document)).toBe(true)
  expect([document.body.firstElementChild, skip().textContent, skip().hash]).toEqual([skip(), 'Skip the voyage', '#intro'])

  const late = vi.fn(() => heading('intro').focus())
  const settled = vi.fn()
  runtime.register({ id: 'opening-fixture', start(ctx) {
    ctx.scheduleTimeout(late, 2000)
    return settled
  } }, { visible: true })
  vi.advanceTimersByTime(400)
  expect(runtime.getActiveEffectId()).toBe('opening-fixture')
  const length = history.length
  if (action === 'skip') {
    expect(click(skip())).toBe(false)
    skip().focus()
    expect(click(skip())).toBe(false)
    expect(settled).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(heading('intro'))
    expect(route.mock.calls).toEqual([[{ islandId: 'intro', source: 'skip' }]])
  } else {
    if (action === 'map click') click(pose().firstElementChild ?? pose())
    else pose().dispatchEvent(new KeyboardEvent('keydown',
      { key: action === 'map Enter' ? 'Enter' : ' ', bubbles: true, cancelable: true }))
    expect(cancel.mock.calls).toEqual([[{ cause: 'route' }]])
    expect(settled).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.mapOpen).toBe('true')
    click(document.querySelector('a.voyage-map-stop[aria-current="location"]')!)
    expect(document.activeElement).toBe(pose())
    route.mockClear()
    click(pose())
    click(document.querySelector('a.voyage-map-stop[href="#contact"]')!)
    expect(location.hash).toBe('#contact')
    expect(route.mock.calls).toEqual([[{ islandId: 'contact', source: 'map' }]])
    expect(document.querySelector('main')!.hasAttribute('inert')).toBe(false)
  }
  expect(history.length).toBe(length + 1)
  vi.advanceTimersByTime(2000)
  expect(late).not.toHaveBeenCalled()
  expect(heading(action === 'skip' ? 'intro' : 'contact').tabIndex).toBe(-1)
  expect(document.activeElement).toBe(heading(action === 'skip' ? 'intro' : 'contact'))
})

it('N03-2− skips repeated loads, nonempty fragments, history loads and missing markup', () => {
  for (const fragment of ['#projects', '#unknown', '#%ZZ']) {
    history.replaceState(null, '', '/' + fragment)
    expect(prepareOpening(document)).toBe(false)
    expect(skip().hash).toBe('#about')
  }
  history.replaceState(null, '', '/')
  const entries = vi.spyOn(performance, 'getEntriesByType').mockReturnValueOnce([{ type: 'back_forward' }] as unknown as PerformanceEntry[])
  expect(prepareOpening(document)).toBe(false)
  expect(entries).toHaveBeenCalledWith('navigation')
  expect(prepareOpening(document)).toBe(true)
  expect(sessionStorage.getItem('voyage-opening-seen')).toBe('1')
  expect(prepareOpening(document)).toBe(false)
  skip().remove()
  expect(prepareOpening(document)).toBe(false)
  const detached = document.implementation.createHTMLDocument()
  detached.body.innerHTML = '<a data-slot="skip-link" href="#about">Skip</a>'
  expect(prepareOpening(detached)).toBe(false)
})

it.each(['getItem', 'setItem'] as const)('N03-2− a denied storage %s keeps the native link and direct content usable', method => {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
  expect(prepareOpening(document)).toBe(false)
  expect(skip().hash).toBe('#about')
  history.replaceState(null, '', '/#projects')
  controller()
})
