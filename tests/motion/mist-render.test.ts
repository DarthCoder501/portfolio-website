// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountBoundaries } from '../../src/enhance/boundaries'
import { createVoyageEvents } from '../../src/enhance/registry'
import * as spray from '../../src/motion/spray'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-map-open')
  document.body.replaceChildren()
})

function setup(width = 960, sprites = true) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('innerHeight', 540)
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(performance, 'now').mockReturnValue(100)
  let tick: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => { tick = cb; return 1 }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const stops: [number, string][] = []
  const gradient = { addColorStop: (offset: number, color: string) => stops.push([offset, color]) }
  const sprite = { createRadialGradient: vi.fn(() => gradient), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillStyle: null }
  const totals = new Map<string, number[]>()
  function record(kind: string, values: number[]) {
    const row = totals.get(kind) ?? Array(values.length + 2).fill(0)
    row[0]++
    row[1] += ctx.globalAlpha
    values.forEach((value, i) => { row[i + 2] += value })
    totals.set(kind, row)
  }
  const ctx = {
    globalAlpha: 1, fillStyle: '', clearRect: vi.fn(() => totals.clear()),
    beginPath: vi.fn(), fill: vi.fn(),
    arc: (...args: number[]) => record('circles', args),
    fillRect: (...args: number[]) => record('grains', args),
    drawImage: sprites ? (image: HTMLCanvasElement, ...args: number[]) => {
      expect([image.width, image.height]).toEqual([96, 96])
      record('wisps', args)
    } : undefined,
  }
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValueOnce(ctx as unknown as CanvasRenderingContext2D)
    .mockReturnValue(sprite as unknown as CanvasRenderingContext2D)
  const events = createVoyageEvents()
  function drawing() {
    return Object.fromEntries([...totals].map(([key, row]) => [key, row.map(n => +n.toFixed(5))]))
  }
  return { events, ctx, context, sprite, gradient, stops, drawing, tick: (now: number) => tick(now), mount: () => mountBoundaries(document, events) }
}

it('paints layered sprites and disperses grains near an off-center mouse stroke', () => {
  const addSpy = vi.spyOn(window, 'addEventListener')
  const h = setup()
  const dispose = h.mount()
  expect(addSpy).toHaveBeenCalledWith('pointermove', expect.any(Function), expect.objectContaining({ passive: true, signal: expect.any(AbortSignal) }))
  expect(h.context.mock.calls.every(call => call[0] === '2d')).toBe(true)
  expect(h.sprite.beginPath).toHaveBeenCalledTimes(12)
  expect(h.sprite.fill).toHaveBeenCalledTimes(12)
  expect(h.sprite.arc.mock.calls[0][4]).toBeCloseTo(Math.PI * 2, 5)
  expect(h.sprite.createRadialGradient.mock.calls.slice(0, 4)).toEqual([
    [48, 48, 0, 48, 48, 44], [32, 46, 0, 32, 46, 32], [64, 50, 0, 64, 50, 30], [46, 34, 0, 46, 34, 26],
  ])
  expect(h.sprite.fillStyle).toBe(h.gradient)
  expect(h.stops.slice(0, 4)).toEqual([[0, 'rgba(250, 241, 218, 0.84)'], [0.35, 'rgba(250, 241, 218, 0.5)'], [0.7, 'rgba(250, 241, 218, 0.18)'], [1, 'rgba(250, 241, 218, 0)']])
  expect(h.stops[16][1]).toBe('rgba(216, 239, 243, 0.84)')
  expect(h.stops[32][1]).toBe('rgba(194, 229, 235, 0.84)')
  expect(h.drawing()).toMatchSnapshot()
  const p = spray.createSeaMistPool().step(0, 960, 540).particles[0]
  const move = (target: EventTarget) => {
    target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: p.x + 12, clientY: p.y - 7 }))
    window.dispatchEvent(new Event('resize'))
  }
  const ambient = h.drawing()
  document.documentElement.setAttribute('data-map-open', '')
  move(window)
  document.documentElement.removeAttribute('data-map-open')
  expect(h.drawing()).toEqual(ambient)
  document.body.innerHTML = '<button><span></span></button>'
  move(document.querySelector('span')!)
  expect(h.drawing()).toEqual(ambient)
  move(document.body)
  expect(h.drawing()).not.toEqual(ambient)
  h.tick(180)
  expect(h.drawing()).toMatchSnapshot()
  expect(h.ctx.globalAlpha).toBe(1)
  dispose()
})

it('renders mobile circles and gust trails without sprite support', () => {
  const h = setup(390, false)
  const dispose = h.mount()
  const initialCircles = h.drawing().circles[0]
  expect(h.ctx.beginPath).toHaveBeenCalledTimes(initialCircles)
  expect(h.ctx.fill).toHaveBeenCalledTimes(initialCircles)
  expect(h.drawing()).toMatchSnapshot()
  h.events.emit('island:change', { islandId: 'intro' })
  h.events.emit('island:change', { islandId: 'about' })
  h.ctx.beginPath.mockClear()
  h.ctx.fill.mockClear()
  h.tick(116)
  const gustCircles = h.drawing().circles[0]
  expect(h.ctx.beginPath).toHaveBeenCalledTimes(gustCircles)
  expect(h.ctx.fill).toHaveBeenCalledTimes(gustCircles)
  expect(h.drawing()).toMatchSnapshot()
  dispose()
})

it('falls back to circles when a sprite canvas is unavailable or gradients fail', () => {
  const h = setup()
  h.sprite.createRadialGradient.mockImplementation(() => { throw new Error('unavailable') })
  const dispose = h.mount()
  expect(h.sprite.createRadialGradient).toHaveBeenCalledOnce()
  expect(h.drawing().wisps).toBeUndefined()
  expect(h.drawing().circles[0]).toBe(93)
  dispose()
})

it('keeps a single pending frame and ignores late callbacks while paused or disposed', () => {
  const h = setup()
  const dispose = h.mount()
  const canvas = document.querySelector('canvas')!
  h.events.emit('motion:change', { reduced: false })
  h.events.emit('visibility:change', { hidden: false })
  expect(requestAnimationFrame).toHaveBeenCalledOnce()
  for (const cause of ['hidden', 'reduced-motion'] as const) {
    h.events.emit('effect:cancel', { cause })
    expect([canvas.hidden, canvas.dataset.sprayState]).toEqual([true, undefined])
    h.ctx.clearRect.mockClear()
    h.tick(350)
    expect(h.ctx.clearRect).not.toHaveBeenCalled()
    h.events.emit('route:select', { islandId: 'intro', source: 'map' })
    expect([canvas.hidden, canvas.dataset.sprayState]).toEqual([false, 'ambient'])
  }
  h.events.emit('effect:cancel', { cause: 'hidden' })
  h.events.emit('island:change', { islandId: 'about' })
  expect([canvas.hidden, canvas.dataset.sprayState]).toEqual([false, 'gust'])
  h.ctx.clearRect.mockClear()
  h.events.emit('visibility:change', { hidden: true })
  expect(h.ctx.clearRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height)
  const cancelCallsBeforeSecondPause = vi.mocked(cancelAnimationFrame).mock.calls.length
  h.events.emit('motion:change', { reduced: true })
  expect(cancelAnimationFrame).toHaveBeenCalledTimes(cancelCallsBeforeSecondPause)
  h.events.emit('visibility:change', { hidden: false })
  h.events.emit('route:select', { islandId: 'intro', source: 'map' })
  expect([canvas.hidden, canvas.dataset.sprayState]).toEqual([true, undefined])
  h.events.emit('motion:change', { reduced: false })
  expect(canvas.dataset.sprayState).toBe('ambient')
  dispose()
  h.ctx.clearRect.mockClear()
  dispose()
  h.tick(400)
  expect(h.ctx.clearRect).not.toHaveBeenCalled()
})

it('calms pool gusts on pause and non-adjacent route changes', () => {
  const h = setup()
  const pool = spray.createSeaMistPool()
  const calmSpy = vi.spyOn(pool, 'calmGust')
  vi.spyOn(spray, 'createSeaMistPool').mockReturnValue(pool)
  const dispose = h.mount()
  h.events.emit('island:change', { islandId: 'intro' })
  h.events.emit('island:change', { islandId: 'about' })
  expect(pool.getGustStrength()).toBeGreaterThan(0)
  h.events.emit('route:select', { islandId: 'contact', source: 'map' })
  expect(pool.getGustStrength()).toBe(0)
  expect(calmSpy).toHaveBeenCalledTimes(1)
  h.events.emit('island:change', { islandId: 'projects' })
  expect(pool.getGustStrength()).toBeGreaterThan(0)
  h.events.emit('visibility:change', { hidden: true })
  expect(pool.getGustStrength()).toBe(0)
  expect(calmSpy).toHaveBeenCalledTimes(2)
  dispose()
})

it('does no drawing or scheduling on hidden pages until visibility returns', () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const h = setup()
  const dispose = h.mount()
  h.events.emit('route:select', { islandId: 'intro', source: 'map' })
  h.events.emit('island:change', { islandId: 'about' })
  window.dispatchEvent(new Event('resize'))
  expect(h.ctx.clearRect).not.toHaveBeenCalled()
  expect(requestAnimationFrame).not.toHaveBeenCalled()
  h.events.emit('visibility:change', { hidden: false })
  expect(requestAnimationFrame).toHaveBeenCalledOnce()
  expect(document.querySelector('canvas')!.dataset.sprayState).toBe('ambient')
  dispose()
})

it('respects the visibility, halo and trail thresholds of an isolated droplet', () => {
  const h = setup()
  const pool = spray.createSeaMistPool()
  const droplet = pool.step(0, 1, 1).particles[5]
  Object.assign(droplet, { alpha: 0.004, radius: 2, disintegration: 0.25 })
  const frame = { particles: [droplet], count: 1, gustStrength: 0.15, gustDirection: 1 as const }
  vi.spyOn(pool, 'step').mockReturnValue(frame)
  vi.spyOn(spray, 'createSeaMistPool').mockReturnValue(pool)
  const dispose = h.mount()
  expect(h.drawing()).toEqual({})
  droplet.alpha = 0.5
  window.dispatchEvent(new Event('resize'))
  expect(h.drawing().circles.slice(0, 2)).toEqual([2, 0.63])
  droplet.zone = 'center'
  window.dispatchEvent(new Event('resize'))
  expect(h.drawing().circles.slice(0, 2)).toEqual([1, 0.5])
  frame.gustStrength = 0.16
  window.dispatchEvent(new Event('resize'))
  expect(h.drawing().circles.slice(0, 2)).toEqual([2, 0.775])
  dispose()
})

it('starts unanchored when the log pose has no valid route', () => {
  const h = setup()
  document.body.innerHTML = '<div class="log-pose" data-island="unknown"></div>'
  const dispose = h.mount()
  h.events.emit('island:change', { islandId: 'intro' })
  expect(document.querySelector('canvas')!.dataset.sprayState).toBe('ambient')
  dispose()
})

it('skips invisible grains at release and at the end of drift', () => {
  const h = setup()
  const pool = spray.createSeaMistPool()
  const wisp = pool.step(0, 1, 1).particles[0]
  Object.assign(wisp, { alpha: 0.5, phase: 0, disintegration: 0, zone: 'horizon', x: 960 })
  vi.spyOn(pool, 'step').mockReturnValue({ particles: [wisp], count: 1, gustStrength: 0, gustDirection: 0 })
  vi.spyOn(spray, 'createSeaMistPool').mockReturnValue(pool)
  const distance = vi.spyOn(Math, 'hypot')
  const dispose = h.mount()
  expect(h.drawing().grains).toBeUndefined()
  expect(distance).not.toHaveBeenCalled()
  wisp.disintegration = 1 / 1.4
  window.dispatchEvent(new Event('resize'))
  const drawing = h.drawing()
  expect(drawing.grains[0]).toBe(39)
  expect(drawing.grains[2] / 39).toBeGreaterThan(wisp.x)
  dispose()
})

it('does not rewrite ambient state or create extra frames on ordinary ticks', () => {
  const h = setup()
  const dispose = h.mount()
  const observer = new MutationObserver(() => {})
  observer.observe(document.querySelector('canvas')!, { attributes: true })
  h.tick(116)
  expect(observer.takeRecords()).toEqual([])
  observer.disconnect()
  dispose()
})
