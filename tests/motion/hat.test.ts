// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { collectVisibleRects, coversSafeBounds, mount, overlapsHat, readSafeBounds } from '../../src/enhance/hat'
import { createHatPhysics } from '../../src/motion/hat-physics'
import { createVoyageEvents } from '../../src/enhance/registry'

type RectInit = { left: number; top: number; right: number; bottom: number }
const box = (r: RectInit): DOMRect => ({ ...r, width: r.right - r.left, height: r.bottom - r.top, x: r.left, y: r.top, toJSON: () => ({}) })
const pos = (el: HTMLElement) => {
  const m = el.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px,\s*0(?:px)?\)\s*rotate\(([-\d.]+)deg\)/)
  return m ? { x: Number(m[1]), y: Number(m[2]), angle: Number(m[3]) } : null
}
const handles: Array<{ dispose?: () => void }> = []
afterEach(() => {
  while (handles.length) handles.pop()?.dispose?.()
  vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.replaceChildren(); document.documentElement.removeAttribute('data-map-open')
  Object.defineProperty(document, 'hidden', { configurable: true, value: false }); Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
})

function setup(reduced = false) {
  let matches = reduced, hidden = false, nextId = 1
  const mqlListeners = new Set<(e: { matches: boolean }) => void>(), mqlRemove = vi.fn((_: string, fn: (e: { matches: boolean }) => void) => mqlListeners.delete(fn))
  const frames = new Map<number, FrameRequestCallback>(), cancelFrame = vi.fn((id: number) => { frames.delete(id) })
  vi.stubGlobal('innerWidth', 600); vi.stubGlobal('innerHeight', 400)
  vi.stubGlobal('matchMedia', () => ({ get matches() { return matches }, addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => mqlListeners.add(fn), removeEventListener: mqlRemove }))
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { const id = nextId++; frames.set(id, cb); return id })
  vi.stubGlobal('cancelAnimationFrame', cancelFrame); Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  return {
    events: createVoyageEvents(), frames, cancelFrame, mqlRemove,
    stepFrame: (ts: number) => { const [[id, cb]] = [...frames.entries()]; frames.delete(id); cb(ts) },
    setReduced: (v: boolean) => { matches = v; mqlListeners.forEach(fn => fn({ matches: v })) },
    setHidden: (v: boolean) => { hidden = v; document.dispatchEvent(new Event('visibilitychange')) },
  }
}

test('M09-1+ · geometry helpers, single mount, deterministic seed/dt, settlement and re-fling', () => {
  const b = { left: 12, top: 12, right: 588, bottom: 388 }, r = { left: 100, top: 100, right: 200, bottom: 200 }
  expect([
    overlapsHat(52, 100, [r]), overlapsHat(200, 100, [r]), overlapsHat(100, 52, [r]), overlapsHat(100, 200, [r]),
    overlapsHat(53, 100, [r]), overlapsHat(199, 100, [r]), overlapsHat(100, 53, [r]), overlapsHat(100, 199, [r]),
    overlapsHat(100, 100, [{ left: 0, top: 0, right: 10, bottom: 10 }, r]),
    coversSafeBounds({ left: 60, top: 60, right: 588, bottom: 388 }, b), coversSafeBounds({ left: 61, top: 60, right: 588, bottom: 388 }, b),
    coversSafeBounds({ left: 60, top: 61, right: 588, bottom: 388 }, b), coversSafeBounds({ left: 60, top: 60, right: 587, bottom: 388 }, b),
    coversSafeBounds({ left: 60, top: 60, right: 588, bottom: 387 }, b), coversSafeBounds({ left: 12, top: 12, right: 588, bottom: 388 }, b),
  ]).toEqual([false, false, false, false, true, true, true, true, true, true, false, false, false, false, true])

  const pad = document.createElement('div'); document.body.append(pad); pad.style.padding = '16px 20px 24px 14px'
  expect([readSafeBounds(pad, 600, 400), readSafeBounds(pad, 10, 10)]).toEqual([{ left: 14, top: 16, right: 580, bottom: 376 }, { left: 14, top: 16, right: 14, bottom: 16 }])
  document.body.innerHTML = `<div id="a"></div><div id="h" hidden></div><div inert><div id="i"></div></div><div data-hat-overlay><div id="o"></div></div><div id="z1"></div><div id="z2"></div><div id="l"></div><div id="r"></div><div id="t"></div><div id="b"></div><div id="full"></div>`
  const setR = (id: string, rect: RectInit) => vi.spyOn(document.getElementById(id)!, 'getBoundingClientRect').mockReturnValue(box(rect))
  for (const id of ['a', 'h', 'i', 'o']) setR(id, { left: 50, top: 60, right: 150, bottom: 120 })
  setR('z1', { left: 50, top: 60, right: 50, bottom: 120 }); setR('z2', { left: 50, top: 60, right: 150, bottom: 60 })
  setR('l', { left: -40, top: 50, right: 0, bottom: 90 }); setR('r', { left: 600, top: 50, right: 640, bottom: 90 })
  setR('t', { left: 50, top: -40, right: 90, bottom: 0 }); setR('b', { left: 50, top: 400, right: 90, bottom: 440 }); setR('full', { left: 0, top: 0, right: 600, bottom: 400 })
  expect(collectVisibleRects(document, 'div', 600, 400, 4, b)).toEqual([{ left: 46, top: 56, right: 154, bottom: 124 }])

  const { events, frames, stepFrame } = setup(), emptyDoc = document.implementation.createHTMLDocument('empty'); emptyDoc.body.remove()
  expect(mount({ key: 'hat', root: emptyDoc, events })).toBeUndefined()
  document.body.innerHTML = `<main><h1>Title</h1><section id="contact"><span id="contact-address">a@b.edu</span><button id="copy-email" type="button">Copy</button></section></main>`
  vi.spyOn(document.querySelector('h1')!, 'getBoundingClientRect').mockReturnValue(box({ left: 10, top: 342, right: 120, bottom: 370 }))
  vi.spyOn(document.querySelector('#contact-address')!, 'getBoundingClientRect').mockReturnValue(box({ left: 0, top: 340, right: 80, bottom: 396 }))
  vi.spyOn(document.querySelector('#copy-email')!, 'getBoundingClientRect').mockReturnValue(box({ left: 200, top: 340, right: 300, bottom: 390 }))
  const addSpy = vi.spyOn(window, 'addEventListener'), handle = mount({ key: 'hat', root: document.body, events })!; handles.push(handle)
  expect([mount({ key: 'hat', root: document, events }), addSpy.mock.calls.some(c => c[0] === 'scroll' && (c[2] as AddEventListenerOptions)?.passive === true)]).toEqual([undefined, true])

  const overlay = document.querySelector<HTMLElement>('[data-hat-overlay]')!, button = overlay.querySelector<HTMLButtonElement>('[data-hat-button]')!, img = button.querySelector<HTMLImageElement>('img')!
  expect([overlay.className, overlay.dataset.hatOverlay, overlay.dataset.motionEffect, button.type, button.className, button.dataset.hatButton, button.getAttribute('aria-label'), button.dataset.hatStatus]).toEqual(['hat-overlay', '', '', 'button', 'hat-button', '', 'Fling straw hat', 'idle'])
  expect([img.className, img.getAttribute('src'), img.alt, img.width, img.height, img.draggable, pos(button)]).toEqual(['hat-art', '/art/islands/straw-hat.svg', '', 48, 32, false, { x: 12, y: 288, angle: 0 }])

  const expected = createHatPhysics({ x: 12, y: 288 }), unobstructed = createHatPhysics({ x: 12, y: 288 }), obs = [{ left: 10, top: 342, right: 120, bottom: 370 }], ex = [{ left: -4, top: 336, right: 84, bottom: 400 }, { left: 196, top: 336, right: 304, bottom: 394 }]
  expected.fling(2); unobstructed.fling(2); const e1 = expected.step(16, b, obs, ex), e2 = expected.step(24, b, obs, ex), u1 = unobstructed.step(16, b, [], ex)
  expect(e1.y).not.toBe(u1.y)
  overlay.dataset.hatSeed = '2'; button.click(); expect([button.dataset.hatStatus, frames.size]).toEqual(['flying', 1])
  button.click(); expect(frames.size).toBe(1); stepFrame(100); expect(pos(button)).toEqual({ x: e1.x, y: e1.y, angle: e1.angle }); stepFrame(124); expect(pos(button)).toEqual({ x: e2.x, y: e2.y, angle: e2.angle })
  let ts = 124; const qSpy = vi.spyOn(document, 'querySelectorAll')
  for (let i = 0; i < 80 && frames.size > 0; i++) { qSpy.mockClear(); ts += 32; stepFrame(ts) }
  expect([button.dataset.hatStatus, frames.size, qSpy.mock.calls.length]).toEqual(['settled', 0, 2])
  overlay.dataset.hatSeed = ''; const auto1 = createHatPhysics(pos(button)!); auto1.fling(1); const a1 = auto1.step(16, b, obs, ex)
  button.click(); stepFrame(200); expect(pos(button)).toEqual({ x: a1.x, y: a1.y, angle: a1.angle })
})
test('M09-1− / M09-2+ / M09-2− · interruptions, exclusion priority, reduced motion, visibility, missing art and dispose', async () => {
  const { events, frames, cancelFrame, stepFrame, setReduced, setHidden, mqlRemove } = setup()
  document.body.innerHTML = `<main><section id="about"><p id="o1">1</p><p id="o2">2</p></section><button id="ex" type="button">Ex</button></main>`
  let o1: RectInit = { left: 0, top: 0, right: 0, bottom: 0 }, o2: RectInit = { left: 0, top: 0, right: 0, bottom: 0 }, exRect: RectInit = { left: 400, top: 100, right: 500, bottom: 160 }
  vi.spyOn(document.querySelector('#o1')!, 'getBoundingClientRect').mockImplementation(() => box(o1))
  vi.spyOn(document.querySelector('#o2')!, 'getBoundingClientRect').mockImplementation(() => box(o2))
  vi.spyOn(document.querySelector('#ex')!, 'getBoundingClientRect').mockImplementation(() => box(exRect))

  const subscribe = events.on, onSpy = vi.spyOn(events, 'on').mockImplementation((t, l) => vi.fn(subscribe(t, l)))
  const handle = mount({ key: 'hat', root: document, events })!; handles.push(handle)
  const overlay = document.querySelector<HTMLElement>('[data-hat-overlay]')!, button = overlay.querySelector<HTMLButtonElement>('[data-hat-button]')!, img = button.querySelector<HTMLImageElement>('img')!

  o1 = { left: 0, top: 0, right: 320, bottom: 400 }; o2 = { left: 280, top: 0, right: 600, bottom: 400 }; exRect = { left: 0, top: 320, right: 80, bottom: 390 }
  window.dispatchEvent(new Event('resize'))
  expect([button.dataset.hatStatus, overlapsHat(pos(button)!.x, pos(button)!.y, [{ left: -4, top: 316, right: 84, bottom: 394 }])]).toEqual(['idle', false])
  o1 = { left: 0, top: 0, right: 0, bottom: 0 }; o2 = { left: 0, top: 0, right: 0, bottom: 0 }; exRect = { left: 400, top: 100, right: 500, bottom: 160 }

  const beforeScroll = pos(button)!; button.style.transform = ''
  window.dispatchEvent(new Event('scroll')); expect(button.style.transform).toBe('')
  exRect = { left: beforeScroll.x, top: beforeScroll.y, right: beforeScroll.x + 50, bottom: beforeScroll.y + 50 }
  window.dispatchEvent(new Event('scroll'))
  const afterScroll = pos(button)
  expect([afterScroll !== null, overlapsHat(afterScroll!.x, afterScroll!.y, [{ left: beforeScroll.x - 4, top: beforeScroll.y - 4, right: beforeScroll.x + 54, bottom: beforeScroll.y + 54 }])]).toEqual([true, false])
  exRect = { left: 400, top: 100, right: 500, bottom: 160 }

  const fling = () => { button.click(); expect([button.dataset.hatStatus, frames.size]).toEqual(['flying', 1]) }
  const interrupts: Array<() => Promise<void> | void> = [
    () => window.dispatchEvent(new Event('resize')), () => window.dispatchEvent(new Event('orientationchange')),
    () => { Object.defineProperty(window, 'scrollY', { configurable: true, value: 139 }); button.click(); window.dispatchEvent(new Event('scroll')); expect(button.dataset.hatStatus).toBe('flying'); Object.defineProperty(window, 'scrollY', { configurable: true, value: 140 }); window.dispatchEvent(new Event('scroll')) },
    async () => { document.documentElement.setAttribute('data-map-open', 'true'); await Promise.resolve(); expect(button.dataset.hatStatus).toBe('settled'); button.click(); expect(frames.size).toBe(0); document.documentElement.removeAttribute('data-map-open'); await Promise.resolve() },
    () => events.emit('route:select', { islandId: 'contact', source: 'map' }), () => events.emit('effect:cancel', { cause: 'skip' }), () => events.emit('island:change', { islandId: 'projects' }),
    () => { events.emit('motion:change', { reduced: false }); expect(button.dataset.hatStatus).toBe('flying'); events.emit('motion:change', { reduced: true }) },
    () => { events.emit('visibility:change', { hidden: false }); expect(button.dataset.hatStatus).toBe('flying'); events.emit('visibility:change', { hidden: true }) },
    () => setReduced(true), () => setHidden(true), () => handle.cancel?.('route'),
  ]
  for (const run of interrupts) {
    events.emit('motion:change', { reduced: false }); events.emit('visibility:change', { hidden: false }); setReduced(false); setHidden(false)
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 100 }); fling()
    const before = cancelFrame.mock.calls.length; await run()
    expect([button.dataset.hatStatus, frames.size, cancelFrame.mock.calls.length]).toEqual(['settled', 0, before + 1])
  }
  document.documentElement.setAttribute('data-map-open', 'true'); await Promise.resolve(); document.documentElement.removeAttribute('data-map-open')
  fling(); await Promise.resolve(); expect([button.dataset.hatStatus, frames.size]).toEqual(['flying', 1]); handle.cancel?.('route')

  for (const block of [() => events.emit('motion:change', { reduced: true }), () => { events.emit('motion:change', { reduced: false }); events.emit('visibility:change', { hidden: true }) }, () => { events.emit('visibility:change', { hidden: false }); setHidden(true) }, () => { setHidden(false); setReduced(true) }]) { block(); button.click(); expect(frames.size).toBe(0) }
  setReduced(false); img.dispatchEvent(new Event('error'))
  expect([img.hidden, button.dataset.hatFallback, button.getAttribute('aria-label')]).toEqual([true, 'true', 'Fling straw hat'])

  const qSpy = vi.spyOn(document, 'querySelectorAll')
  fling(); stepFrame(16); handle.dispose?.()
  expect([button.dataset.hatStatus, frames.size, document.querySelector('[data-hat-overlay]'), mqlRemove.mock.calls.length]).toEqual(['flying', 0, null, 1])
  for (const r of onSpy.mock.results) expect(r.value).toHaveBeenCalledTimes(1)
  handle.dispose?.(); expect(mqlRemove).toHaveBeenCalledTimes(1)
  qSpy.mockClear(); window.dispatchEvent(new Event('resize')); document.documentElement.setAttribute('data-map-open', 'true'); await Promise.resolve(); expect(qSpy).not.toHaveBeenCalled()

  document.body.innerHTML = ''; document.documentElement.removeAttribute('data-map-open'); setReduced(true)
  const cold = mount({ key: 'hat', root: document, events })!; handles.push(cold)
  const coldBtn = document.querySelector<HTMLButtonElement>('[data-hat-button]')!
  expect([coldBtn.dataset.hatStatus, frames.size]).toEqual(['idle', 0]); coldBtn.click(); expect([coldBtn.dataset.hatStatus, frames.size]).toEqual(['idle', 0])
})

afterEach(() => {
  vi.useRealTimers()
  delete document.documentElement.dataset.voyageStep
  delete document.documentElement.dataset.voyageMobile
})

function windFixture(width: number, coarse = false) {
  vi.useFakeTimers()
  const runtime = setup()
  vi.stubGlobal('innerWidth', width)
  if (coarse) vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }))
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const handle = mount({ key: 'hat', root: document, events: runtime.events })!
  handles.push(handle)
  const button = document.querySelector<HTMLElement>('[data-hat-button]')!
  const progress = (slot: number) => {
    document.documentElement.dataset.voyageStep = String(slot)
    document.dispatchEvent(new Event('voyage:progress'))
  }
  return { ...runtime, button, handle, progress, random }
}

test('desktop winds repeat, reset on resize and stop on compact or coarse screens', () => {
  const { button, handle, stepFrame } = windFixture(1000)
  vi.advanceTimersByTime(5000)
  window.dispatchEvent(new Event('resize'))
  vi.advanceTimersByTime(5099)
  expect(button.dataset.hatStatus).toBe('idle')
  vi.advanceTimersByTime(1)
  expect(button.dataset.hatStatus).toBe('flying')
  stepFrame(16)
  const model = createHatPhysics({ x: 12, y: 340 })
  model.fling({ vx: 700, vy: -470, angularVelocity: 890 })
  const { x, y, angle } = model.step(16, { left: 12, right: 988, top: 12, bottom: 388 })
  expect(pos(button)).toEqual({ x, y, angle })
  handle.cancel?.('route')
  vi.advanceTimersByTime(5100)
  expect(button.dataset.hatStatus).toBe('flying')
  vi.stubGlobal('innerWidth', 768)
  window.dispatchEvent(new Event('resize'))
  vi.advanceTimersByTime(7000)
  expect(button.dataset.hatStatus).toBe('settled')
  handle.dispose?.()
  const touch = windFixture(1024, true)
  vi.advanceTimersByTime(7000)
  expect(touch.button.dataset.hatStatus).toBe('idle')
})

test('travel debounces slot changes and directs wind from the midpoint and upper half', () => {
  const { button, progress, random, stepFrame, events } = windFixture(600)
  const overlay = button.parentElement!
  overlay.style.paddingLeft = '300px'
  vi.stubGlobal('innerHeight', 260)
  window.dispatchEvent(new Event('resize'))
  overlay.style.paddingLeft = ''
  vi.stubGlobal('innerHeight', 400)
  expect(pos(button)).toMatchObject({ x: 300, y: 200 })
  progress(0); vi.advanceTimersByTime(120)
  progress(0); vi.advanceTimersByTime(120)
  expect(button.dataset.hatStatus).toBe('idle')
  progress(1); vi.advanceTimersByTime(60); progress(2); vi.advanceTimersByTime(119)
  expect(button.dataset.hatStatus).toBe('idle')
  random.mockReturnValue(0.25)
  vi.advanceTimersByTime(1)
  stepFrame(16)
  const model = createHatPhysics({ x: 300, y: 200 })
  model.fling({ vx: -590, vy: -375, angularVelocity: -770 })
  const { x, y, angle } = model.step(16, { left: 12, right: 588, top: 12, bottom: 388 })
  expect(pos(button)).toEqual({ x, y, angle })
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 100 })
  window.dispatchEvent(new Event('scroll'))
  events.emit('island:change', { islandId: 'about' })
  expect(button.dataset.hatStatus).toBe('flying')
  delete document.documentElement.dataset.voyageStep
  events.emit('island:change', { islandId: 'about' })
  expect(button.dataset.hatStatus).toBe('settled')
  progress(3); vi.advanceTimersByTime(120); stepFrame(32)
  expect(pos(button)!.y).toBeGreaterThan(y)
})

test('stationary hat skips stage measurements until wind launches it', () => {
  const link = document.body.appendChild(document.createElement('button'))
  const { events, progress, button } = windFixture(900)
  const measure = vi.spyOn(link, 'getBoundingClientRect')
  progress(0)
  events.emit('island:change', { islandId: 'about' })
  progress(1)
  expect(measure).not.toHaveBeenCalled()
  vi.advanceTimersByTime(120)
  expect(button.dataset.hatStatus).toBe('flying')
  expect(measure).toHaveBeenCalledOnce()
})

test.each(['voyageMobile', 'voyageStep'])('scroll layout is deferred for %s and cancelled on teardown', key => {
  const link = document.body.appendChild(document.createElement('button'))
  const measure = vi.spyOn(link, 'getBoundingClientRect')
  const { handle, button, events, progress } = windFixture(900)
  document.documentElement.dataset[key] = 'true'
  const scroll = () => window.dispatchEvent(new Event('scroll'))
  measure.mockClear()
  scroll(); vi.advanceTimersByTime(60); scroll(); vi.advanceTimersByTime(119)
  expect(measure).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(measure).toHaveBeenCalledOnce()
  scroll(); button.click(); measure.mockClear(); vi.advanceTimersByTime(120)
  expect(measure).not.toHaveBeenCalled()
  progress(0)
  expect(measure).toHaveBeenCalledOnce()
  measure.mockClear()
  events.emit('island:change', { islandId: 'about' })
  expect(measure).toHaveBeenCalledOnce()
  events.emit('visibility:change', { hidden: true })
  scroll(); handle.cancel?.('route')
  expect(vi.getTimerCount()).toBe(1)
  progress(1); scroll()
  expect(vi.getTimerCount()).toBe(3)
  handle.dispose?.()
  expect(vi.getTimerCount()).toBe(0)
})

test.each([undefined, () => null])('desktop wind tolerates unavailable media queries (%s)', matchMedia => {
  vi.useFakeTimers()
  const { events } = setup()
  vi.stubGlobal('innerWidth', 1024)
  vi.stubGlobal('matchMedia', matchMedia)
  handles.push(mount({ key: 'hat', root: document, events })!)
  vi.advanceTimersByTime(6500)
  expect(document.querySelector<HTMLElement>('[data-hat-button]')!.dataset.hatStatus).toBe('flying')
})

test('launch measures obstacles added since mount', () => {
  const { button } = windFixture(600)
  const obstacle = document.body.appendChild(document.createElement('button'))
  const measure = vi.spyOn(obstacle, 'getBoundingClientRect')
  button.click()
  expect(measure).toHaveBeenCalledOnce()
})

test('the floating hat avoids the project header, tray and open details', () => {
  const { button } = windFixture(1000)
  const section = document.body.appendChild(document.createElement('section'))
  section.id = 'projects'
  section.innerHTML = '<div class="island-stage-header"></div><div data-cylinder-stage></div><div class="fruit-project-showcase"></div>'
  const measurements = [...section.children].map(element => vi.spyOn(element, 'getBoundingClientRect'))
  button.click()
  measurements.forEach(measure => expect(measure).toHaveBeenCalledOnce())
})

test('flight reuses geometry until an observed resize and avoids repeated status writes', () => {
  const link = document.body.appendChild(document.createElement('button'))
  const anchor = document.body.appendChild(document.createElement('a'))
  anchor.href = '#about'
  const observe = vi.fn(), disconnect = vi.fn()
  let resize!: () => void
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe = observe
    disconnect = disconnect
  })
  const { button, stepFrame, handle } = windFixture(900)
  expect(observe).toHaveBeenCalledWith(link)
  expect(observe).toHaveBeenCalledWith(anchor)
  button.click()
  const measure = vi.spyOn(link, 'getBoundingClientRect')
  const writes = new MutationObserver(() => {})
  writes.observe(button, { attributes: true, attributeFilter: ['data-hat-status'] })
  stepFrame(16)
  expect(measure).not.toHaveBeenCalled()
  resize()
  stepFrame(32)
  stepFrame(48)
  expect(measure).toHaveBeenCalledOnce()
  expect(writes.takeRecords()).toHaveLength(0)
  writes.disconnect()
  handle.dispose?.()
  expect(disconnect).toHaveBeenCalledOnce()
})
