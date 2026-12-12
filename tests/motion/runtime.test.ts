import { afterEach, describe, expect, it, vi } from 'vitest'
import { createVoyageEvents, mountEnhancements } from '../../src/enhance/registry'
import {
  getReducedMotionQuery,
  createBrowserClock,
  createDocumentVisibility,
  createMediaQueryPreference,
  type ClockAdapter,
  type MediaQueryListLike,
  type MotionPreferenceAdapter,
  type VisibilityAdapter,
} from '../../src/motion/preferences'
import { createMotionRuntime, mount, type EffectContext } from '../../src/motion/runtime'

afterEach(() => { vi.unstubAllGlobals() })

function createTestClock() {
  let time = 0; let nextId = 1; let cancelledFrames = 0; let cancelledTimers = 0
  const frames = new Map<number, (ts: number) => void>()
  const timers = new Map<number, { cb: () => void; at: number }>()
  const clock: ClockAdapter = {
    now: () => time,
    setTimeout(cb, ms) { const id = nextId++; timers.set(id, { cb, at: time + ms }); return id },
    clearTimeout(id) { cancelledTimers += 1; timers.delete(id) },
    requestAnimationFrame(cb) { const id = nextId++; frames.set(id, cb); return id },
    cancelAnimationFrame(id) { cancelledFrames += 1; frames.delete(id) },
  }
  return {
    clock,
    pendingFrames: () => frames.size,
    pendingTimers: () => timers.size,
    cancelledFrames: () => cancelledFrames,
    cancelledTimers: () => cancelledTimers,
    tickFrame(dt = 16) { time += dt; const batch = [...frames.entries()]; frames.clear(); for (const [, cb] of batch) cb(time) },
    advanceTimers(ms: number) { time += ms; for (const [id, t] of [...timers.entries()]) if (t.at <= time) { timers.delete(id); t.cb() } },
  }
}

function createManualSignal(initial = false) {
  let value = initial; let disposed = false
  const listeners = new Set<(v: boolean) => void>()
  return {
    get: () => value,
    isDisposed: () => disposed,
    subscribe(cb: (v: boolean) => void) { listeners.add(cb); return () => { listeners.delete(cb) } },
    dispose() { disposed = true; listeners.clear() },
    set(next: boolean) { if (next !== value) { value = next; for (const cb of [...listeners]) cb(value) } },
  }
}

describe('M01-1+ · Shared motion lifecycle, single active emphasis and clean teardown', () => {
  it('starts visible eligible effect once, settles outgoing before next emphasis, and stops on hide/preference/route/unmount', () => {
    const trace: string[] = []; const motionEvents: boolean[] = []; const visEvents: boolean[] = []
    const testClock = createTestClock()
    const prefSig = createManualSignal(false); const visSig = createManualSignal(false)
    const pref: MotionPreferenceAdapter = { isReduced: prefSig.get, subscribe: prefSig.subscribe, dispose: prefSig.dispose }
    const vis: VisibilityAdapter = { isHidden: visSig.get, subscribe: visSig.subscribe, dispose: visSig.dispose }
    const events = createVoyageEvents()
    let activeBusUnsubs = 0
    const trackedEvents = {
      on<K extends Parameters<typeof events.on>[0]>(type: K, listener: Parameters<typeof events.on<K>>[1]) {
        activeBusUnsubs += 1
        const off = events.on(type, listener)
        let called = false
        return () => { if (!called) { called = true; activeBusUnsubs -= 1; off() } }
      },
      emit: events.emit.bind(events),
      clear: events.clear.bind(events),
    }
    events.on('motion:change', ({ reduced }) => motionEvents.push(reduced))
    events.on('visibility:change', ({ hidden }) => visEvents.push(hidden))
    const attrs = new Map<string, string>()
    const root = { setAttribute: (k: string, v: string) => attrs.set(k, v) } as unknown as HTMLElement
    const runtime = createMotionRuntime({ events: trackedEvents, preferences: pref, visibility: vis, clock: testClock.clock, root })
    expect(attrs.get('data-motion')).toBe('full')

    const first = runtime.register({
      id: 'departure', islandId: 'intro',
      start(ctx) {
        expect(ctx.id).toBe('departure'); expect(ctx.islandId).toBe('intro'); expect(ctx.clock).toBe(testClock.clock)
        trace.push('start:departure')
        const offF = ctx.scheduleFrame(() => trace.push('x')); offF(); offF()
        const offT = ctx.scheduleTimeout(() => trace.push('x'), 10); offT(); offT()
        ctx.scheduleFrame((ts) => trace.push(`frame:${ts}`))
        ctx.scheduleTimeout(() => trace.push('timer:departure'), 50)
        return () => trace.push('stop:departure')
      },
    }, { visible: true })
    expect(testClock.cancelledFrames()).toBe(1); expect(testClock.cancelledTimers()).toBe(1)
    expect(first.activate()).toBe(true); first.setVisible(true)
    testClock.tickFrame(16); testClock.advanceTimers(50)
    expect(trace).toEqual(['start:departure', 'frame:16', 'timer:departure'])
    const idle = runtime.register({ id: 'idle', start: () => {} })
    idle.cancel('skip'); expect(runtime.getActiveEffectId()).toBe('departure')
    first.cancel('skip')
    expect(testClock.cancelledFrames()).toBe(1); expect(testClock.cancelledTimers()).toBe(1)
    first.setVisible(true)
    first.setVisible(false)
    expect(trace.at(-1)).toBe('stop:departure')
    expect(runtime.getActiveEffectId()).toBeNull()
    first.setVisible(true)
    expect(first.activate()).toBe(true)

    const second = runtime.register({
      id: 'ocean', islandId: 'about',
      start(ctx) { trace.push('start:ocean'); ctx.scheduleFrame(() => {}); return () => trace.push('stop:ocean') },
    }, { visible: true })
    expect(trace.slice(-2)).toEqual(['stop:departure', 'start:ocean'])
    expect(runtime.getActiveEffectId()).toBe('ocean')

    second.cancel('skip'); expect(runtime.getActiveEffectId()).toBeNull(); expect(testClock.pendingFrames()).toBe(0)
    expect(second.activate()).toBe(true)
    events.emit('route:select', { islandId: 'projects', source: 'map' }); expect(runtime.getActiveEffectId()).toBeNull()
    expect(second.activate()).toBe(true)
    events.emit('effect:cancel', { cause: 'skip' }); expect(runtime.getActiveEffectId()).toBeNull()
    expect(second.activate()).toBe(true)
    visSig.set(true); expect(visEvents).toEqual([true]); expect(runtime.isPageHidden()).toBe(true); expect(runtime.getActiveEffectId()).toBeNull()
    visSig.set(false)
    visSig.set(true); visSig.set(false) // hidden change with no active effect
    prefSig.set(true); prefSig.set(false) // reduced change with no active effect

    const fallbacks: string[] = []
    runtime.register({ id: 'posters', start: (ctx) => { ctx.scheduleFrame(() => {}) }, fallback: (r) => fallbacks.push(r) }, { visible: true })
    prefSig.set(true)
    expect(attrs.get('data-motion')).toBe('reduced'); expect(runtime.isReducedMotion()).toBe(true)
    expect(runtime.getActiveEffectId()).toBeNull(); expect(fallbacks).toEqual(['reduced-motion'])

    const staticHandle = runtime.register({ id: 'instant', allowReducedMotion: true, start: () => () => trace.push('stop:instant') }, { visible: true })
    expect(runtime.getActiveEffectId()).toBe('instant')
    prefSig.set(false); prefSig.set(true); expect(motionEvents).toEqual([true, false, true, false, true])
    expect(runtime.getActiveEffectId()).toBe('instant')

    staticHandle.dispose(); expect(runtime.getActiveEffectId()).toBeNull()
    staticHandle.setVisible(true); expect(staticHandle.activate()).toBe(false)
    prefSig.set(false); expect(second.activate()).toBe(true)
    runtime.dispose()
    expect(runtime.getActiveEffectId()).toBeNull()
    expect(activeBusUnsubs).toBe(0)
    expect(prefSig.isDisposed()).toBe(false); expect(visSig.isDisposed()).toBe(false)
    const prefCountBefore = motionEvents.length; const visCountBefore = visEvents.length
    prefSig.set(true); visSig.set(true)
    expect(motionEvents.length).toBe(prefCountBefore); expect(visEvents.length).toBe(visCountBefore)
    prefSig.set(false); visSig.set(false)
    const late = vi.fn(); runtime.register({ id: 'late', start: late }, { visible: true }); expect(late).not.toHaveBeenCalled()
    second.setVisible(true); expect(second.activate()).toBe(false)
  })

  it('settles the outgoing effect before accepting the next activation', () => {
    const runtime = createMotionRuntime()
    const trace: string[] = []
    const third = runtime.register({ id: 'third', start() { trace.push('third') } })
    runtime.register({ id: 'first', start: () => () => {
      third.setVisible(true)
      trace.push('settled')
    } }, { visible: true })
    runtime.register({ id: 'second', start() { trace.push('second') } }, { visible: true })
    expect(trace).toEqual(['settled', 'second'])
    expect(runtime.getActiveEffectId()).toBe('second')
    runtime.dispose()
  })

  it('keeps the replacement active during late cleanup from the interrupted initializer', () => {
    const runtime = createMotionRuntime()
    const third = runtime.register({ id: 'third', start: vi.fn() })
    const second = runtime.register({ id: 'second', start: vi.fn() })
    runtime.register({ id: 'first', start() {
      second.setVisible(true)
      return () => third.setVisible(true)
    } }, { visible: true })
    expect(runtime.getActiveEffectId()).toBe('second')
    runtime.dispose()
  })

  it('rechecks eligibility when outgoing cleanup disposes the runtime', () => {
    const runtime = createMotionRuntime()
    const next = vi.fn()
    const second = runtime.register({ id: 'second', start: next }, { visible: true })
    runtime.register({ id: 'first', start: () => runtime.dispose }, { visible: true })
    expect(second.activate()).toBe(false)
    expect(next).toHaveBeenCalledTimes(1)
    expect(runtime.getActiveEffectId()).toBeNull()
  })

  it('adapts media query, document visibility, browser clock, and registry mount cleanly', async () => {
    expect(getReducedMotionQuery()).toBe('(prefers-reduced-motion: reduce)')
    let mqlListener: ((e: { matches: boolean }) => void) | undefined
    const addMql = vi.fn((_t: 'change', cb: (e: { matches: boolean }) => void) => { mqlListener = cb })
    const remMql = vi.fn((_t: 'change', cb: (e: { matches: boolean }) => void) => { if (mqlListener === cb) mqlListener = undefined })
    const mql: MediaQueryListLike = { matches: false, addEventListener: addMql, removeEventListener: remMql }
    vi.stubGlobal('matchMedia', vi.fn((q: string) => { expect(q).toBe('(prefers-reduced-motion: reduce)'); return mql }))

    const pref = createMediaQueryPreference()
    expect(addMql).toHaveBeenCalledTimes(1)
    expect(addMql).toHaveBeenCalledWith('change', expect.any(Function))
    const seenPref: boolean[] = []; const offPref = pref.subscribe((v) => seenPref.push(v))
    mqlListener?.({ matches: false }); mqlListener?.({ matches: true }); mqlListener?.({ matches: true })
    expect(seenPref).toEqual([true]); offPref(); mqlListener?.({ matches: false }); expect(seenPref).toEqual([true])
    pref.dispose(); expect(remMql).toHaveBeenCalledWith('change', expect.any(Function))

    let visListener: (() => void) | undefined
    const addVis = vi.fn((_t: 'visibilitychange', cb: () => void) => { visListener = cb })
    const remVis = vi.fn((_t: 'visibilitychange', cb: () => void) => { if (visListener === cb) visListener = undefined })
    const fakeDoc = { hidden: false, addEventListener: addVis, removeEventListener: remVis }
    const vis = createDocumentVisibility(fakeDoc)
    expect(addVis).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    const seenVis: boolean[] = []; const offVis = vis.subscribe((v) => seenVis.push(v))
    fakeDoc.hidden = true; visListener?.(); visListener?.(); expect(seenVis).toEqual([true])
    offVis(); fakeDoc.hidden = false; visListener?.(); expect(seenVis).toEqual([true])
    vis.dispose(); expect(remVis).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    expect(createDocumentVisibility().isHidden()).toBe(false)

    const setSpy = vi.fn(() => 77); const clearSpy = vi.fn(); const rafSpy = vi.fn(() => 42); const cafSpy = vi.fn()
    vi.stubGlobal('setTimeout', setSpy); vi.stubGlobal('clearTimeout', clearSpy)
    vi.stubGlobal('requestAnimationFrame', rafSpy); vi.stubGlobal('cancelAnimationFrame', cafSpy)
    const bc = createBrowserClock()
    expect(bc.now()).toBeGreaterThan(0); expect(bc.setTimeout(() => {}, 10)).toBe(77)
    bc.clearTimeout(77); expect(clearSpy).toHaveBeenCalledWith(77)
    expect(bc.requestAnimationFrame(() => {})).toBe(42); bc.cancelAnimationFrame(42); expect(cafSpy).toHaveBeenCalledWith(42)

    const remDocVis = vi.fn()
    vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn(), removeEventListener: remDocVis })
    const attrs = new Map<string, string>()
    const root = { querySelectorAll: () => [], documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } } as unknown as Document
    const session = await mountEnhancements(root, { runtime: async () => ({ mount }) }, { keys: ['runtime'] })
    expect(session.mounted).toEqual(['runtime']); expect(attrs.get('data-motion')).toBe('full')
    session.cancel('skip'); session.dispose()
    expect(remMql).toHaveBeenCalledTimes(2); expect(remDocVis).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })
})

describe('M01-1− · Cold reduced-motion, context loss, thrown init, rapid hide/show and silence', () => {
  it('ignores stale context loss and scheduled work after the same effect restarts', () => {
    const clock = createTestClock()
    const runtime = createMotionRuntime({ clock: clock.clock })
    const contexts: EffectContext[] = []
    const fallback = vi.fn()
    const handle = runtime.register({ id: 'canvas', fallback, start(ctx) { contexts.push(ctx) } }, { visible: true })
    const cancelFrame = contexts[0].scheduleFrame(vi.fn())
    const cancelTimer = contexts[0].scheduleTimeout(vi.fn(), 10)
    handle.setVisible(false)
    cancelFrame()
    cancelTimer()
    expect(clock.cancelledFrames()).toBe(1)
    expect(clock.cancelledTimers()).toBe(1)
    handle.setVisible(true)
    contexts[0].scheduleFrame(vi.fn())
    contexts[0].scheduleTimeout(vi.fn(), 10)
    contexts[0].reportContextLoss()
    expect(runtime.getActiveEffectId()).toBe('canvas')
    expect(fallback).not.toHaveBeenCalled()
    expect(clock.pendingFrames()).toBe(0)
    expect(clock.pendingTimers()).toBe(0)
    runtime.dispose()
  })

  it('reports only context loss when the interrupted initializer also throws', () => {
    const runtime = createMotionRuntime()
    const fallback = vi.fn()
    const effect = runtime.register({ id: 'canvas', fallback, start(ctx) {
      ctx.reportContextLoss()
      throw new Error('context lost during setup')
    } })
    effect.setVisible(true)
    expect(effect.activate()).toBe(false)
    expect(fallback.mock.calls).toEqual([['context-loss']])
    runtime.dispose()
  })

  it('creates no spatial loop on cold reduced-motion visit and recovers locally from init/context failures', () => {
    const testClock = createTestClock()
    const prefSig = createManualSignal(true); const visSig = createManualSignal(false)
    const pref: MotionPreferenceAdapter = { isReduced: prefSig.get, subscribe: prefSig.subscribe, dispose: prefSig.dispose }
    const vis: VisibilityAdapter = { isHidden: visSig.get, subscribe: visSig.subscribe, dispose: visSig.dispose }
    const runtime = createMotionRuntime({ preferences: pref, visibility: vis, clock: testClock.clock })

    const started = vi.fn(); const fallback = vi.fn()
    const cold = runtime.register({ id: 'tunnel', start: started, fallback }, { visible: true })
    expect(started).not.toHaveBeenCalled(); expect(fallback).toHaveBeenCalledWith('reduced-motion')
    expect(testClock.pendingFrames()).toBe(0); expect(cold.activate()).toBe(false)

    prefSig.set(false)
    visSig.set(true)
    const initFallbacks: string[] = []
    const broken = runtime.register({
      id: 'broken',
      start(ctx) { ctx.scheduleFrame(() => {}); ctx.scheduleTimeout(() => {}, 50); throw new Error('boom') },
      fallback(r) { initFallbacks.push(r); throw new Error('fallback-boom') },
    }, { visible: true })
    const syncCleanup = vi.fn()
    const syncLoss = runtime.register({ id: 'sync-loss', start(ctx) { ctx.reportContextLoss(); return syncCleanup } }, { visible: true })
    visSig.set(false)
    expect(broken.activate()).toBe(false)
    expect(broken.activate()).toBe(false)
    expect(initFallbacks).toEqual(['init-error'])
    expect(testClock.pendingFrames()).toBe(0); expect(testClock.pendingTimers()).toBe(0)

    expect(syncLoss.activate()).toBe(false)
    expect(syncCleanup).toHaveBeenCalledTimes(1)
    expect(runtime.getActiveEffectId()).toBeNull(); expect(syncLoss.activate()).toBe(false)

    let captured: EffectContext | undefined; const lossFallbacks: string[] = []
    const ctxHandle = runtime.register({
      id: 'canvas',
      start(ctx) { captured = ctx; ctx.scheduleFrame(() => {}); ctx.scheduleTimeout(() => {}, 50); return () => { throw new Error('stop-boom') } },
      fallback(r) { lossFallbacks.push(r); captured?.scheduleFrame(() => {}); captured?.scheduleTimeout(() => {}, 10) },
    }, { visible: true })
    captured?.reportContextLoss(); captured?.reportContextLoss()
    expect(lossFallbacks).toEqual(['context-loss']); expect(ctxHandle.activate()).toBe(false)
    expect(testClock.pendingFrames()).toBe(0); expect(testClock.pendingTimers()).toBe(0)

    let starts = 0; let stops = 0
    const rapid = runtime.register({
      id: 'rapid',
      start(ctx) { starts += 1; ctx.scheduleFrame(() => {}); ctx.scheduleTimeout(() => {}, 25); return () => { stops += 1 } },
    })
    const framesBefore = testClock.cancelledFrames(); const timersBefore = testClock.cancelledTimers()
    for (let i = 0; i < 5; i += 1) {
      rapid.setVisible(true); expect(runtime.getActiveEffectId()).toBe('rapid')
      rapid.setVisible(false); expect(runtime.getActiveEffectId()).toBeNull()
      rapid.cancel('route')
    }
    expect(starts).toBe(5); expect(stops).toBe(5)
    expect(testClock.cancelledFrames() - framesBefore).toBe(5)
    expect(testClock.cancelledTimers() - timersBefore).toBe(5)
    expect(testClock.pendingFrames()).toBe(0); expect(testClock.pendingTimers()).toBe(0)

    const safePref = createMediaQueryPreference(() => { throw new Error('blocked') })
    expect(safePref.isReduced()).toBe(false); safePref.dispose()
    runtime.dispose()
  })
})
