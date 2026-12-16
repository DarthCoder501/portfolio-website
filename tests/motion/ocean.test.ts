// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountAbout } from '../../src/enhance/about'
import { mountBoundaries } from '../../src/enhance/boundaries'
import { createVoyageEvents } from '../../src/enhance/registry'
import {
  classifyBoundary,
  createSeaMistPool,
  createSprayPool,
  MAX_SEA_MIST_PARTICLES,
  MAX_SPRAY_PARTICLES,
  MOBILE_SEA_MIST_PARTICLES,
  parallaxOffset,
  seaMistBudget,
  SPRAY_DURATION_MS,
  sprayBudget,
} from '../../src/motion/spray'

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

it('M03-2+ · maintains zero-allocation constant sea-mist pool with framing distribution and gust easing', () => {
  expect([
    seaMistBudget(1440, 900, 2.5),
    seaMistBudget(641, 400, 0.5),
    seaMistBudget(640, 800, 3),
    seaMistBudget(0, 0, 1),
  ]).toEqual([
    { width: 2880, height: 1800, dpr: 2, count: MAX_SEA_MIST_PARTICLES },
    { width: 641, height: 400, dpr: 1, count: MAX_SEA_MIST_PARTICLES },
    { width: 960, height: 1200, dpr: 1.5, count: MOBILE_SEA_MIST_PARTICLES },
    { width: 1, height: 1, dpr: 1, count: MOBILE_SEA_MIST_PARTICLES },
  ])

  const pool = createSeaMistPool()
  expect(pool.capacity).toBe(MAX_SEA_MIST_PARTICLES)

  pool.configure(MOBILE_SEA_MIST_PARTICLES)
  const mobileFrame = pool.step(0, 390, 844)
  expect(mobileFrame.count).toBe(MOBILE_SEA_MIST_PARTICLES)
  const mobileFraming = mobileFrame.particles.slice(0, mobileFrame.count).filter(p => p.zone !== 'center').length
  expect(mobileFraming / mobileFrame.count).toBeCloseTo(20 / 28, 5)
  expect(mobileFrame.particles.slice(0, mobileFrame.count).some(p => p.kind === 'wisp')).toBe(true)
  expect(mobileFrame.particles.slice(0, mobileFrame.count).some(p => p.kind === 'droplet')).toBe(true)

  pool.configure(MAX_SEA_MIST_PARTICLES)
  const f1 = pool.step(0, 1366, 768)
  const firstPositions = f1.particles.slice(0, f1.count).map(p => [p.x, p.y])
  const desktopFraming = f1.particles.slice(0, f1.count).filter(p => p.zone !== 'center').length
  expect(desktopFraming / f1.count).toBeCloseTo(45 / 64, 5)

  for (let i = 0; i < f1.count; i += 1) {
    const p = f1.particles[i]
    if (p.zone === 'center') {
      expect(p.kind).toBe('droplet')
      expect(p.alpha).toBeLessThanOrEqual(0.14)
    }
    if (p.kind === 'droplet') {
      expect(p.baseRadius).toBeGreaterThanOrEqual(1.4)
      expect(p.baseRadius).toBeLessThanOrEqual(4.2)
    }
  }

  const f2 = pool.step(40, 1366, 768)
  expect(f2).toBe(f1)
  expect(f2.particles).toBe(f1.particles)
  const movedCount = f2.particles.slice(0, f2.count).filter((p, i) => p.x !== firstPositions[i][0] || p.y !== firstPositions[i][1]).length
  expect(movedCount).toBe(f2.count)

  // Continuous disintegration & seamless respawn across multi-second simulation
  for (let step = 0; step < 120; step += 1) pool.step(50, 1366, 768)
  expect(pool.step(16, 1366, 768).particles.slice(0, f2.count).some(p => p.disintegration > 0)).toBe(true)

  // Smooth gust impulse eases back to 0 without stopping
  pool.triggerGust(1)
  expect([pool.getGustStrength(), pool.getGustDirection()]).toEqual([1, 1])
  const midGust = pool.step(SPRAY_DURATION_MS / 2, 1366, 768)
  expect(midGust.gustStrength).toBeGreaterThan(0)
  expect(midGust.gustStrength).toBeLessThan(1)
  expect(midGust.gustDirection).toBe(1)

  const settledGust = pool.step(SPRAY_DURATION_MS / 2, 1366, 768)
  expect([settledGust.gustStrength, settledGust.gustDirection]).toEqual([0, 0])

  pool.triggerGust(-1)
  pool.calmGust()
  expect([pool.getGustStrength(), pool.getGustDirection()]).toEqual([0, 0])
})

function stubCanvas2d() {
  const ctx = { clearRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillRect: vi.fn(), fillStyle: '', globalAlpha: 1 }
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  return { ctx, getContext }
}

it('scatters grains from a nearby wisp while touch input leaves ambient spray alone', () => {
  const { ctx } = stubCanvas2d()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('requestAnimationFrame', () => 1)
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal('innerWidth', 1366)
  vi.stubGlobal('innerHeight', 768)
  vi.stubGlobal('devicePixelRatio', 1)

  const frame = createSeaMistPool().step(0, 1366, 768)
  const wisp = frame.particles.find(p => p.kind === 'wisp' && p.zone === 'bottom' && p.life > 0.22 && p.life < 0.6)!
  const dispose = mountBoundaries(document, createVoyageEvents())
  const ambient = ctx.fillRect.mock.calls.slice()
  expect(ambient.length).toBeGreaterThan(0)

  const redrawNearWisp = (pointerType: 'mouse' | 'touch') => {
    ctx.fillRect.mockClear()
    window.dispatchEvent(new PointerEvent('pointermove', { pointerType, clientX: wisp.x, clientY: wisp.y }))
    window.dispatchEvent(new Event('resize'))
    return ctx.fillRect.mock.calls.slice()
  }

  expect(redrawNearWisp('touch')).toEqual(ambient)
  const brushed = redrawNearWisp('mouse')
  expect(brushed.length).toBeGreaterThan(ambient.length)
  expect(brushed).toContainEqual(ambient.find(([, y]) => y < wisp.y - 140))
  dispose()
})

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

it('M03-2+ · runs constant sea-mist immediately, eases boundary gusts, pauses/resumes on reduced/hidden, and stays static on null context', () => {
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
  expect([canvas.hidden, canvas.dataset.oceanSpray, canvas.dataset.sprayState, canvas.getAttribute('aria-hidden'), canvas.width, canvas.height, frames.size])
    .toEqual([false, '', 'ambient', 'true', 400, 800, 1])
  expect(ctx.clearRect).toHaveBeenCalledTimes(1)
  expect(ctx.fill.mock.calls.length).toBeGreaterThanOrEqual(MOBILE_SEA_MIST_PARTICLES)

  // Resize keeps constant sea mist running and updates DPR-capped budget
  vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('devicePixelRatio', 3)
  window.dispatchEvent(new Event('resize'))
  expect([cancelFrame.mock.calls.length, canvas.hidden, canvas.dataset.sprayState, canvas.width, canvas.height, frames.size])
    .toEqual([0, false, 'ambient', 2560, 1440, 1])

  // Adjacent island transition energizes into a directional gust and eases back to ambient
  events.emit('island:change', { islandId: 'about' })
  expect([canvas.hidden, canvas.dataset.sprayState, canvas.dataset.sprayTo]).toEqual([false, 'gust', 'about'])
  const tick1 = [...frames.values()][0]; frames.clear()
  ctx.clearRect.mockClear()
  tick1(100 + SPRAY_DURATION_MS * 0.4)
  expect([canvas.hidden, canvas.dataset.sprayState, frames.size]).toEqual([false, 'gust', 1])
  const tick2 = [...frames.values()][0]; frames.clear()
  tick2(100 + SPRAY_DURATION_MS * 1.2)
  expect([canvas.hidden, canvas.dataset.sprayState, canvas.dataset.sprayTo, frames.size]).toEqual([false, 'ambient', undefined, 1])

  // Reverse/jump/route interruptions calm active gust back to ambient without hiding mist
  events.emit('island:change', { islandId: 'experience' })
  expect(canvas.dataset.sprayState).toBe('gust')
  events.emit('island:change', { islandId: 'about' })
  expect([canvas.hidden, canvas.dataset.sprayState, canvas.dataset.sprayTo]).toEqual([false, 'ambient', undefined])

  for (const calm of [
    () => events.emit('island:change', { islandId: 'intro' }),
    () => events.emit('route:select', { islandId: 'projects', source: 'map' }),
    () => events.emit('effect:cancel', { cause: 'route' }),
  ]) {
    events.emit('route:select', { islandId: 'projects', source: 'map' })
    events.emit('island:change', { islandId: 'contact' })
    expect(canvas.dataset.sprayState).toBe('gust')
    calm()
    expect([canvas.hidden, canvas.dataset.sprayState, canvas.isConnected]).toEqual([false, 'ambient', true])
  }

  // Reduced motion and hidden pause cleanly and automatically resume when restored
  events.emit('motion:change', { reduced: true })
  expect([canvas.hidden, canvas.dataset.sprayState, frames.size]).toEqual([true, undefined, 0])
  events.emit('island:change', { islandId: 'contact' }); window.dispatchEvent(new Event('resize'))
  expect(canvas.hidden).toBe(true)

  events.emit('motion:change', { reduced: false })
  expect([canvas.hidden, canvas.dataset.sprayState, frames.size]).toEqual([false, 'ambient', 1])

  events.emit('visibility:change', { hidden: true })
  expect([canvas.hidden, canvas.dataset.sprayState, frames.size]).toEqual([true, undefined, 0])
  events.emit('island:change', { islandId: 'projects' })
  expect(canvas.hidden).toBe(true)

  events.emit('visibility:change', { hidden: false })
  expect([canvas.hidden, canvas.dataset.sprayState, frames.size]).toEqual([false, 'ambient', 1])

  const beforeDispose = cancelFrame.mock.calls.length
  events.emit('effect:cancel', { cause: 'dispose' })
  expect([canvas.isConnected, cancelFrame.mock.calls.length]).toEqual([false, beforeDispose + 1])
  ctx.clearRect.mockClear(); window.dispatchEvent(new Event('resize')); events.emit('island:change', { islandId: 'about' })
  expect(ctx.clearRect).not.toHaveBeenCalled(); dispose()

  // Mounting while reduced stays hidden until motion preference returns to full
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  document.body.innerHTML = '<a class="log-pose" data-island="invalid">Map</a>'
  const dispose2 = mountBoundaries(document, events)
  const canvas2 = document.querySelector<HTMLCanvasElement>('canvas.ocean-spray')!
  expect(canvas2.hidden).toBe(true)
  events.emit('island:change', { islandId: 'intro' })
  expect(canvas2.hidden).toBe(true)
  events.emit('motion:change', { reduced: false })
  expect([canvas2.hidden, canvas2.dataset.sprayState]).toEqual([false, 'ambient'])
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
