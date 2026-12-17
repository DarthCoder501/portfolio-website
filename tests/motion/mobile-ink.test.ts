// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountPosters } from '../../src/enhance/posters'
import { createVoyageEvents } from '../../src/enhance/registry'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function portraitScene(width = 640, density = 3) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('devicePixelRatio', density)
  const preference = { matches: false }
  vi.stubGlobal('matchMedia', () => preference)
  const frames = new Map<number, FrameRequestCallback>()
  let next = 1
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(next, fn); return next++ })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  const step = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const fn of pending) fn(0)
  }
  vi.spyOn(performance, 'now').mockReturnValue(325)
  vi.spyOn(Math, 'random').mockReturnValue(0.32)
  document.body.innerHTML = '<article class="wanted-sheet"><div data-poster-portrait><img><img data-poster-reveal></div></article>'
  const sheet = document.querySelector('article')!
  const portrait = document.querySelector('div')!
  const image = document.querySelectorAll('img')[1]
  Object.defineProperties(image, { complete: { configurable: true, value: true }, naturalWidth: { configurable: true, value: 200 } })
  image.decode = vi.fn(async () => {})
  Object.defineProperties(portrait, { clientWidth: { configurable: true, value: 121 }, clientHeight: { configurable: true, value: 83 } })
  vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 200, 100))
  const ctx = {
    save: vi.fn(), restore: vi.fn(), clearRect: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(),
    fill: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), drawImage: vi.fn(),
    globalCompositeOperation: '', fillStyle: '',
  }
  const composites: string[] = []
  Object.defineProperty(ctx, 'globalCompositeOperation', { set: value => composites.push(value) })
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  const events = createVoyageEvents()
  const dispose = mountPosters(document, events)
  const canvas = portrait.querySelector('canvas')!
  const point = (type: string, x = 70, y = 90, pointerType = 'mouse') =>
    sheet.dispatchEvent(new PointerEvent(type, { pointerType, clientX: x, clientY: y, bubbles: true }))
  return { canvas, sheet, portrait, image, point, frames, step, events, ctx, context, preference, composites, dispose }
}

it.each([[640, 182, 125, 18], [641, 242, 166, 42]])('limits the drawing buffer and live drop count at %i pixels', (width, w, h, count) => {
  const { canvas, image, point, ctx, frames, step, dispose, portrait, context, composites } = portraitScene(width)
  try {
    expect(context).toHaveBeenCalledWith('2d')
    expect(image.decode).toHaveBeenCalledOnce()
    expect(portrait.dataset.ink).toBe('liquid')
    expect(canvas.className).toBe('liquid-reveal-canvas')
    expect(canvas.getAttribute('aria-hidden')).toBe('true')
    point('pointerenter')
    expect(portrait.style.getPropertyValue('--ink-y')).toBe('60%')
    expect(portrait.style.getPropertyValue('--ink-x')).toBe('25%')
    for (let i = 0; i < 24; i++) point('pointermove', 205, 135)
    expect(portrait.style.getPropertyValue('--ink-x')).toBe('90%')
    expect(portrait.style.getPropertyValue('--ink-y')).toBe('90%')
    expect(frames.size).toBe(1)
    step()
    expect([canvas.width, canvas.height]).toEqual([w, h])
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, w, h)
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 0, 0, w, h)
    expect(ctx.arc).toHaveBeenCalledTimes(count)
    expect(composites).toEqual(['source-over', 'source-in'])
    expect(ctx.fillStyle).toBe('#000')
    expect(ctx.moveTo).toHaveBeenCalledOnce()
    expect(ctx.lineTo).toHaveBeenCalledTimes(28)
    expect(ctx.beginPath).toHaveBeenCalledTimes(count + 1)
    expect(ctx.fill).toHaveBeenCalledTimes(count + 1)
    for (const fn of [ctx.save, ctx.restore, ctx.closePath]) expect(fn).toHaveBeenCalledOnce()
    point('pointercancel')
    expect(portrait.dataset.inkPointer).toBeUndefined()
    for (let i = 0; i < 29; i++) step()
    expect(frames.size).toBe(0)
    expect(ctx.drawImage).toHaveBeenCalledTimes(27)
    expect(ctx.moveTo).toHaveBeenCalledOnce()
  } finally { dispose() }
  expect(canvas.isConnected).toBe(false)
  expect(portrait.dataset.ink).toBeUndefined()
})

it('draws the rippling contour and carries momentum into subsequent frames', () => {
  const { point, ctx, step, dispose } = portraitScene(420, 1)
  const sample = () => {
    ctx.arc.mockClear()
    ctx.moveTo.mockClear()
    ctx.lineTo.mockClear()
    step()
    return [ctx.moveTo.mock.calls[0], ctx.lineTo.mock.calls[8], ctx.lineTo.mock.calls[27],
      ctx.arc.mock.calls.length, ctx.arc.mock.calls[0], ctx.arc.mock.calls.at(-1)]
      .flat().map(n => Number(n.toFixed(5)))
  }
  try {
    point('pointerdown')
    const first = sample()
    point('pointermove', 155, 45)
    expect([first, sample(), sample()]).toMatchInlineSnapshot(`
      [
        [
          64.58323,
          49.8,
          14.95554,
          81.55927,
          64.58323,
          49.8,
          6,
          27.15158,
          49.63424,
          39.76835,
          0,
          6.28319,
          27.15158,
          49.63424,
          39.76835,
          0,
          6.28319,
        ],
        [
          82.06773,
          37.101,
          32.44004,
          68.86027,
          82.06773,
          37.101,
          8,
          26.28824,
          51.46894,
          40.7246,
          0,
          6.28319,
          86.44967,
          5.6238,
          27.18663,
          0,
          6.28319,
        ],
        [
          93.6075,
          28.71966,
          43.97981,
          60.47893,
          93.6075,
          28.71966,
          8,
          25.49396,
          53.15686,
          41.64001,
          0,
          6.28319,
          92.82956,
          1.3309,
          27.84034,
          0,
          6.28319,
        ],
      ]
    `)
  } finally { dispose() }
})

it('defers drawing until the image is usable, then resets on visibility, route and motion changes', () => {
  const { point, portrait, frames, step, dispose, events, image, preference, ctx, sheet } = portraitScene()
  try {
    image.dispatchEvent(new Event('load'))
    expect(frames.size).toBe(0)
    point('pointerenter', 50, 40, 'touch')
    expect(frames.size).toBe(0)
    Object.defineProperty(image, 'complete', { value: false })
    point('pointerdown')
    step()
    expect(frames.size).toBe(0)
    Object.defineProperty(image, 'complete', { value: true })
    Object.defineProperty(image, 'naturalWidth', { value: 0 })
    image.dispatchEvent(new Event('load'))
    step()
    expect(frames.size).toBe(0)
    expect(ctx.drawImage).not.toHaveBeenCalled()
    Object.defineProperty(image, 'naturalWidth', { value: 50 })
    image.dispatchEvent(new Event('load'))
    step()
    expect(ctx.drawImage).toHaveBeenCalledOnce()
    point('pointerup')
    expect(portrait.dataset.inkPointer).toBe('')
    point('pointerup', 40, 55, 'touch')
    expect(portrait.dataset.inkPointer).toBeUndefined()
    const reset = () => {
      expect(frames.size).toBe(0)
      expect(portrait.dataset.inkPointer).toBeUndefined()
      expect(portrait.style.getPropertyValue('--ink-x')).toBe('')
      expect(portrait.style.getPropertyValue('--ink-y')).toBe('')
      expect(ctx.clearRect).toHaveBeenLastCalledWith(0, 0, 182, 125)
      point('pointermove')
      expect(frames.size).toBe(1)
    }
    events.emit('visibility:change', { hidden: true })
    reset()
    events.emit('motion:change', { reduced: false })
    document.dispatchEvent(new Event('voyage:progress'))
    expect(frames.size).toBe(1)
    events.emit('motion:change', { reduced: true })
    reset()
    events.emit('route:select', { islandId: 'projects', source: 'map' })
    reset()
    events.emit('effect:cancel', { cause: 'skip' })
    reset()
    sheet.setAttribute('inert', '')
    document.dispatchEvent(new Event('voyage:progress'))
    reset()
    step()
    expect(ctx.arc).toHaveBeenCalledTimes(8)
    events.emit('visibility:change', { hidden: true })
    preference.matches = true
    point('pointerdown')
    expect(frames.size).toBe(0)
    events.emit('effect:cancel', { cause: 'dispose' })
    expect(portrait.querySelector('canvas')).toBeNull()
    preference.matches = false
    point('pointerdown')
    expect(frames.size).toBe(0)
  } finally { dispose() }
})

it('tracks the stationary mouse across scrolling sheets and drops pending work when it leaves', () => {
  const listen = vi.spyOn(window, 'addEventListener')
  const { point, sheet, frames, step, dispose, events, portrait, ctx } = portraitScene()
  expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function), expect.objectContaining({ capture: true, passive: true }))
  const hit = vi.fn().mockReturnValue(portrait)
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
  const scroll = () => window.dispatchEvent(new Event('scroll'))
  const leave = () => document.documentElement.dispatchEvent(new Event('pointerleave'))
  try {
    scroll()
    expect(frames.size).toBe(0)
    point('pointermove')
    scroll()
    scroll()
    expect(frames.size).toBe(2)
    step()
    expect(hit).toHaveBeenCalledWith(70, 90)
    expect(frames.size).toBe(1)
    step()
    expect(ctx.arc).toHaveBeenCalledTimes(4)
    events.emit('effect:cancel', { cause: 'route' })
    scroll()
    step()
    expect(portrait.dataset.inkPointer).toBe('')
    ctx.arc.mockClear()
    step()
    expect(ctx.arc).toHaveBeenCalledTimes(6)
    sheet.dispatchEvent(new Event('pointerleave'))
    scroll()
    step()
    expect(portrait.dataset.inkPointer).toBeUndefined()
    const unknown = document.createElement('article')
    unknown.className = 'wanted-sheet'
    hit.mockReturnValueOnce(unknown)
    scroll()
    expect(step).not.toThrow()
    hit.mockReturnValueOnce(document.createElement('section'))
    scroll()
    step()
    hit.mockReturnValueOnce(null)
    scroll()
    step()
    scroll()
    leave()
    step()
    expect(hit).toHaveBeenCalledTimes(6)
    events.emit('effect:cancel', { cause: 'route' })
    point('pointermove', 5, 12, 'touch')
    scroll()
    expect(frames.size).toBe(1)
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 14, clientY: 27 }))
    scroll()
    step()
    expect(hit).toHaveBeenLastCalledWith(14, 27)
    scroll()
  } finally { dispose(); Reflect.deleteProperty(document, 'elementFromPoint') }
  expect(frames.size).toBe(0)
})

it('keeps a sketch fallback for missing images, unavailable canvas and older browsers', () => {
  document.body.innerHTML = `
    <div data-poster-portrait><img></div>
    <div data-poster-portrait><img data-poster-reveal></div>
    <section data-poster-portrait><img><img data-poster-reveal></section>`
  vi.stubGlobal('matchMedia', undefined)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => { throw Error() })
  const portrait = document.querySelector('section')!
  vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  const cancel = vi.fn()
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const dispose = mountPosters(document, createVoyageEvents())
  expect(document.querySelectorAll('[data-ink]')).toHaveLength(1)
  expect(portrait.dataset.ink).toBe('sketch')
  portrait.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50 }))
  expect(portrait.dataset.inkPointer).toBe('')
  dispose()
  expect(cancel).toHaveBeenCalledTimes(1)
})

it('resizes each axis independently and avoids resetting the drawing buffer between frames', () => {
  const { portrait, point, step, canvas, ctx, dispose } = portraitScene(420, 0)
  try {
    const width = vi.spyOn(canvas, 'width', 'set')
    const height = vi.spyOn(canvas, 'height', 'set')
    point('pointerenter')
    step()
    expect(ctx.arc).toHaveBeenCalledTimes(6)
    expect([canvas.width, canvas.height]).toEqual([121, 83])
    step()
    expect(width).toHaveBeenCalledOnce()
    expect(height).toHaveBeenCalledOnce()
    Object.defineProperty(portrait, 'clientWidth', { value: 131 })
    step()
    expect(canvas.width).toBe(131)
    Object.defineProperty(portrait, 'clientHeight', { value: 77 })
    step()
    expect(canvas.height).toBe(77)
    for (let i = 4; i < 69; i++) step()
    ctx.arc.mockClear()
    step()
    expect(ctx.arc).not.toHaveBeenCalled()
    expect(ctx.drawImage).toHaveBeenCalledTimes(70)
  } finally { dispose() }
})

it('skips zero-area portraits and clears the painted mask when interrupted', () => {
  const { portrait, point, frames, step, events, ctx, image, dispose } = portraitScene()
  try {
    for (const rect of [new DOMRect(0, 0, 0, 100), new DOMRect(0, 0, 100, 0)]) {
      vi.mocked(portrait.getBoundingClientRect).mockReturnValueOnce(rect)
      point('pointerdown')
      expect(frames.size).toBe(0)
    }
    point('pointerdown')
    step()
    ctx.clearRect.mockClear()
    events.emit('visibility:change', { hidden: true })
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 182, 125)
    image.dispatchEvent(new Event('load'))
    expect(frames.size).toBe(0)
  } finally { dispose() }
  ctx.clearRect.mockClear()
  events.emit('visibility:change', { hidden: true })
  expect(ctx.clearRect).not.toHaveBeenCalled()
})

it('scales both the cursor outline and droplets to the backing buffer', () => {
  const { point, step, ctx, dispose } = portraitScene(900, 2)
  try {
    point('pointerdown')
    step()
    const [x, y] = ctx.moveTo.mock.calls[0]
    expect(x).toBeCloseTo(129.16646)
    expect(y).toBeCloseTo(99.6)
    const [dropX, dropY, radius] = ctx.arc.mock.calls[0]
    expect(dropX).toBeCloseTo(54.30316)
    expect(dropY).toBeCloseTo(99.26848)
    expect(radius).toBeCloseTo(79.5367)
  } finally { dispose() }
})
