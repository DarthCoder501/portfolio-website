// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountAbout } from '../../src/enhance/about'
import { mountBoundaries } from '../../src/enhance/boundaries'
import { createVoyageEvents } from '../../src/enhance/registry'
import { classifyBoundary, createSprayPool, MAX_SPRAY_PARTICLES, parallaxOffset, SPRAY_DURATION_MS, sprayBudget } from '../../src/motion/spray'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.replaceChildren() })

it('M03-1+ · computes bounded parallax, adjacent boundary transitions, budgets and pool steps', () => {
  expect([parallaxOffset(0, 0, 800), parallaxOffset(0, 400, 0), parallaxOffset(200, 400, 800)]).toEqual([0, 0, 0])
  expect([parallaxOffset(-2000, 400, 800), parallaxOffset(2000, 400, 800), parallaxOffset(0, 400, 800)]).toEqual([18, -18, 3])
  expect([classifyBoundary('intro', 'about', 0), classifyBoundary('about', 'experience', 1), classifyBoundary('about', 'intro', 0), classifyBoundary('experience', 'about', -1)])
    .toEqual([{ kind: 'spray', direction: 1 }, { kind: 'spray', direction: 1 }, { kind: 'spray', direction: -1 }, { kind: 'spray', direction: -1 }])
  expect([classifyBoundary('about', 'intro', 1), classifyBoundary('intro', 'about', -1), classifyBoundary('intro', 'projects', 0), classifyBoundary('about', 'about', 0)])
    .toEqual([{ kind: 'settle' }, { kind: 'settle' }, { kind: 'settle' }, { kind: 'settle' }])
  expect([sprayBudget(1440, 900, 2.5), sprayBudget(641, 400, 0.5), sprayBudget(640, 800, 3), sprayBudget(0, 0, 1)])
    .toEqual([{ width: 2880, height: 1800, count: 48 }, { width: 641, height: 400, count: 48 }, { width: 960, height: 1200, count: 24 }, { width: 1, height: 1, count: 24 }])

  const pool = createSprayPool()
  expect(pool.capacity).toBe(MAX_SPRAY_PARTICLES)
  pool.reset(99, 1); expect(pool.step(0, 100, 100)).toHaveLength(48)
  pool.reset(-5, 1); expect(pool.step(0.5, 100, 100)).toHaveLength(0)
  pool.reset(4, 1)
  const q1 = pool.step(0.25, 200, 100)
  expect(q1[1].x).toBeCloseTo(71.88, 2); expect(q1[1].y).toBeCloseTo(40.66, 2)
  const mid = pool.step(0.5, 200, 100)
  expect(mid[0].x).toBeCloseTo(1, 5); expect(mid[0].y).toBeCloseTo(32, 5)
  expect([mid[0].size, mid[1].size, mid[2].size, mid[0].alpha]).toEqual([2, 3, 4, 0.72])
  expect([pool.step(0.75, 200, 100)[0].alpha, pool.step(1, 200, 100)[0].alpha, pool.step(-1, 200, 100)[0].alpha, pool.step(2, 200, 100)[0].alpha]).toEqual([0.36, 0, 0, 0])
  pool.reset(2, -1); expect(pool.step(0.25, 200, 100)[0].y).toBeGreaterThan(50)
})

function stubCanvas2d() {
  const ctx = { clearRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillStyle: '', globalAlpha: 1 }
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  return { ctx, getContext }
}

it('M03-1+ · mounts East Blue parallax behind text and settles on interruptions', () => {
  const events = createVoyageEvents()
  expect(mountAbout(document, events)).toBeTypeOf('function')
  document.body.innerHTML = '<section id="about"><h2>East Blue</h2><p>Bio</p></section>'
  const section = document.querySelector<HTMLElement>('section#about')!
  let top = 0
  vi.spyOn(section, 'getBoundingClientRect').mockImplementation(() => ({ top, height: 400, left: 0, right: 600, bottom: top + 400, width: 600, x: 0, y: top, toJSON: () => ({}) }))
  const addSpy = vi.spyOn(window, 'addEventListener')
  vi.stubGlobal('innerHeight', 800); vi.stubGlobal('matchMedia', () => ({ matches: false }))

  const dispose = mountAbout(document, events)
  expect(addSpy).toHaveBeenCalledWith('scroll', expect.any(Function), expect.objectContaining({ passive: true }))
  const backdrop = section.firstElementChild as HTMLElement
  expect([backdrop.className, backdrop.getAttribute('aria-hidden'), backdrop.dataset.oceanBackdrop, backdrop.children[0].className, backdrop.children[1].className])
    .toEqual(['ocean-backdrop', 'true', '', 'ocean-layer ocean-layer--far', 'ocean-layer ocean-layer--near'])
  expect([backdrop.style.getPropertyValue('--ocean-shift'), section.style.transform]).toEqual(['3px', ''])

  top = -200; window.dispatchEvent(new Event('scroll')); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('6px')
  top = 100; window.dispatchEvent(new Event('resize')); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('1.5px')
  events.emit('motion:change', { reduced: true }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('0px')
  events.emit('motion:change', { reduced: false }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('1.5px')
  events.emit('visibility:change', { hidden: true }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('0px')
  events.emit('visibility:change', { hidden: false }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('1.5px')
  events.emit('route:select', { islandId: 'contact', source: 'map' }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('0px')
  top = -200; window.dispatchEvent(new Event('scroll'))
  events.emit('effect:cancel', { cause: 'route' }); expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('0px')
  events.emit('effect:cancel', { cause: 'dispose' }); expect(backdrop.isConnected).toBe(false)
  top = -200; window.dispatchEvent(new Event('scroll')); window.dispatchEvent(new Event('resize')); events.emit('motion:change', { reduced: false })
  expect(backdrop.style.getPropertyValue('--ocean-shift')).toBe('0px')
  dispose()
})

it('M03-1− · runs bounded sea-spray, cancels on reverse/jump/resize/reduced/hidden, and stays static on null context', () => {
  const events = createVoyageEvents()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValueOnce(null)
  mountBoundaries(document, events)(); expect(document.querySelector('canvas')).toBeNull()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementationOnce(() => { throw new Error('blocked') })
  mountBoundaries(document, events)(); expect(document.querySelector('canvas')).toBeNull()

  const { ctx, getContext } = stubCanvas2d()
  vi.spyOn(performance, 'now').mockReturnValue(100)
  const frames = new Map<number, FrameRequestCallback>()
  let nextId = 1
  const cancelFrame = vi.fn((id: number) => { frames.delete(id) })
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { const id = nextId++; frames.set(id, cb); return id })
  vi.stubGlobal('cancelAnimationFrame', cancelFrame)
  vi.stubGlobal('innerWidth', 400); vi.stubGlobal('innerHeight', 800); vi.stubGlobal('devicePixelRatio', 0)

  document.body.innerHTML = '<a class="log-pose" data-island="intro">Map</a>'
  const dispose = mountBoundaries(document, events)
  const canvas = document.querySelector<HTMLCanvasElement>('canvas.ocean-spray')!
  expect(getContext).toHaveBeenCalledWith('2d')
  expect([canvas.hidden, canvas.dataset.oceanSpray, canvas.getAttribute('aria-hidden')]).toEqual([true, '', 'true'])
  window.dispatchEvent(new Event('resize')); expect(cancelFrame).not.toHaveBeenCalled()

  events.emit('island:change', { islandId: 'about' })
  expect([canvas.hidden, canvas.dataset.sprayState, canvas.dataset.sprayTo, canvas.width, canvas.height]).toEqual([false, 'active', 'about', 400, 800])
  const tick1 = [...frames.values()][0]; frames.clear()
  ctx.clearRect.mockClear()
  tick1(100 + SPRAY_DURATION_MS * 0.25)
  expect([ctx.fillStyle, ctx.globalAlpha, ctx.clearRect.mock.calls.length, ctx.beginPath.mock.calls.length, ctx.arc.mock.calls.length, ctx.fill.mock.calls.length, frames.size]).toEqual(['#9ec5d6', 0.36, 1, 24, 24, 24, 1])
  expect(ctx.arc.mock.calls[0][4]).toBeCloseTo(Math.PI * 2, 5)

  vi.stubGlobal('devicePixelRatio', 2)
  events.emit('island:change', { islandId: 'experience' })
  expect([cancelFrame.mock.calls.length, canvas.width]).toEqual([1, 600])
  events.emit('island:change', { islandId: 'about' })
  expect([cancelFrame.mock.calls.length, canvas.hidden, canvas.dataset.sprayState]).toEqual([2, true, undefined])

  events.emit('island:change', { islandId: 'experience' })
  const endFrame = [...frames.values()][0]; frames.clear()
  ctx.clearRect.mockClear(); endFrame(100 + SPRAY_DURATION_MS)
  expect([canvas.hidden, frames.size, ctx.clearRect.mock.calls.length]).toEqual([true, 0, 2])

  events.emit('island:change', { islandId: 'contact' }); expect(canvas.hidden).toBe(true)
  events.emit('route:select', { islandId: 'projects', source: 'map' })
  for (const interrupt of [
    () => window.dispatchEvent(new Event('resize')),
    () => events.emit('route:select', { islandId: 'projects', source: 'map' }),
    () => { events.emit('motion:change', { reduced: true }); events.emit('motion:change', { reduced: false }) },
    () => { events.emit('visibility:change', { hidden: true }); events.emit('visibility:change', { hidden: false }) },
    () => events.emit('effect:cancel', { cause: 'route' }),
  ]) {
    events.emit('island:change', { islandId: 'contact' }); expect(canvas.hidden).toBe(false)
    interrupt(); expect([canvas.hidden, canvas.isConnected]).toEqual([true, true])
    events.emit('route:select', { islandId: 'projects', source: 'map' })
  }
  events.emit('motion:change', { reduced: true }); events.emit('island:change', { islandId: 'contact' }); expect(canvas.hidden).toBe(true)
  events.emit('motion:change', { reduced: false }); events.emit('visibility:change', { hidden: true }); events.emit('island:change', { islandId: 'projects' }); expect(canvas.hidden).toBe(true)
  events.emit('visibility:change', { hidden: false }); events.emit('island:change', { islandId: 'contact' })
  const beforeDispose = cancelFrame.mock.calls.length
  events.emit('effect:cancel', { cause: 'dispose' })
  expect([canvas.isConnected, cancelFrame.mock.calls.length]).toEqual([false, beforeDispose + 1])
  ctx.clearRect.mockClear(); window.dispatchEvent(new Event('resize')); events.emit('island:change', { islandId: 'projects' })
  expect(ctx.clearRect).not.toHaveBeenCalled(); dispose()

  document.body.innerHTML = '<a class="log-pose" data-island="invalid">Map</a>'
  const dispose2 = mountBoundaries(document, events)
  events.emit('island:change', { islandId: 'intro' })
  expect(document.querySelector<HTMLCanvasElement>('canvas.ocean-spray')!.hidden).toBe(true)
  dispose2()
})

it('boots M03 through the production entry', async () => {
  document.body.innerHTML = '<section id="about"><h2>East Blue</h2></section>'
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('IntersectionObserver', class { observe = vi.fn(); disconnect = vi.fn() })
  stubCanvas2d(); vi.resetModules()
  const { sessionPromise } = await import('../../src/entry')
  const session = await sessionPromise
  expect([Boolean(document.querySelector('[data-ocean-backdrop]')), Boolean(document.querySelector('[data-ocean-spray]'))]).toEqual([true, true])
  session.dispose()
  expect([document.querySelector('[data-ocean-backdrop]'), document.querySelector('[data-ocean-spray]')]).toEqual([null, null])
})
