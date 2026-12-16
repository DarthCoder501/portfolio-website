// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountPosters } from '../../src/enhance/posters'
import { createVoyageEvents } from '../../src/enhance/registry'
import {
  createInkHintTracker,
  INK_HINT_MOUSE_MIN_DISTANCE_PX,
  INK_HINT_MOUSE_MIN_DURATION_MS,
  INK_HINT_MOUSE_MIN_MOVES,
  INK_HINT_STORAGE_KEY,
  INK_HINT_TOUCH_HOLD_DURATION_MS,
  INK_HINT_TOUCH_MIN_DISTANCE_PX,
  INK_HINT_TOUCH_MIN_DURATION_MS,
  INK_HINT_TOUCH_MIN_MOVES,
  inkPosition,
} from '../../src/motion/ink'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  document.body.replaceChildren()
})

it('positions ink coordinates relative to the portrait frame', () => {
  expect(inkPosition({ clientX: 165, clientY: 102 }, { left: 120, top: 88 })).toEqual(['45px', '14px'])
})

it('mounts liquid cursor reveal on wanted posters with no Color portrait button', () => {
  document.body.innerHTML = `
    <article class="wanted-sheet">
      <h3>Guardian Life</h3>
      <div data-poster-portrait="guardian">
        <img src="/art/posters/guardian-sketch.svg" alt="">
        <img data-poster-reveal="guardian" src="/art/posters/guardian-color.svg" alt="">
      </div>
    </article>`
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const portrait = document.querySelector<HTMLElement>('[data-poster-portrait]')!
  const sheet = portrait.closest('.wanted-sheet')!
  vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 50, 200, 100))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const dispose = mountPosters(document, events)

  // Zero "Color portrait" button injected
  expect(document.querySelectorAll('button')).toHaveLength(0)

  sheet.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 60, clientY: 30 }))
  expect(portrait.dataset.inkPointer).toBe('')
  expect(portrait.style.getPropertyValue('--ink-x')).toBe('30%')
  expect(portrait.style.getPropertyValue('--ink-y')).toBe('10%')

  sheet.dispatchEvent(new Event('pointerleave'))
  expect(portrait.dataset.inkPointer).toBeUndefined()

  dispose()
  expect(portrait.dataset.ink).toBeUndefined()
})

it('does not dismiss hint on accidental quick hover, short travel, too few moves, or stationary duplicates', () => {
  // Fast graze across portrait (< 450ms) even with large travel and many moves
  const fastTracker = createInkHintTracker()
  fastTracker.record({ phase: 'enter', pointerType: 'mouse', x: 10, y: 10, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 7; i++) {
    fastTracker.record({
      phase: 'move',
      pointerType: 'mouse',
      x: 10 + i * 30,
      y: 10 + i * 10,
      timeMs: i * 40, // 280ms total
      insidePortrait: true,
      posterId: 'sju-swe',
    })
  }
  expect(fastTracker.isDismissed()).toBe(false)
  expect(fastTracker.getSnapshot().durationMs).toBeLessThan(INK_HINT_MOUSE_MIN_DURATION_MS)

  // Long duration & 6+ moves, but short travel (< 110px)
  const shortDistanceTracker = createInkHintTracker()
  shortDistanceTracker.record({ phase: 'enter', pointerType: 'mouse', x: 50, y: 50, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 7; i++) {
    shortDistanceTracker.record({
      phase: 'move',
      pointerType: 'mouse',
      x: 50 + i * 10,
      y: 50,
      timeMs: i * 100,
      insidePortrait: true,
      posterId: 'sju-swe',
    })
  }
  expect(shortDistanceTracker.isDismissed()).toBe(false)
  expect(shortDistanceTracker.getSnapshot().distancePx).toBeLessThan(INK_HINT_MOUSE_MIN_DISTANCE_PX)

  // Large distance & duration, but only 5 distinct moves (< 6) plus duplicate stationary samples
  const fewMovesTracker = createInkHintTracker()
  fewMovesTracker.record({ phase: 'enter', pointerType: 'mouse', x: 10, y: 10, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 5; i++) {
    fewMovesTracker.record({
      phase: 'move',
      pointerType: 'mouse',
      x: 10 + i * 30,
      y: 10,
      timeMs: i * 120,
      insidePortrait: true,
      posterId: 'sju-swe',
    })
  }
  fewMovesTracker.record({ phase: 'move', pointerType: 'mouse', x: 160, y: 10, timeMs: 700, insidePortrait: true, posterId: 'sju-swe' })
  fewMovesTracker.record({ phase: 'move', pointerType: 'mouse', x: 160, y: 10, timeMs: 800, insidePortrait: true, posterId: 'sju-swe' })
  expect(fewMovesTracker.isDismissed()).toBe(false)
  expect(fewMovesTracker.getSnapshot().moveCount).toBe(5)
  expect(fewMovesTracker.getSnapshot().moveCount).toBeLessThan(INK_HINT_MOUSE_MIN_MOVES)
})

it('ignores scroll-synthesized reveals regardless of coordinates or duration', () => {
  const tracker = createInkHintTracker()
  for (let i = 0; i < 10; i++) {
    const snap = tracker.record({
      phase: i === 0 ? 'enter' : 'move',
      pointerType: 'mouse',
      x: 10 + i * 35,
      y: 20 + i * 15,
      timeMs: i * 150,
      insidePortrait: true,
      source: 'scroll',
      posterId: 'sju-swe',
    })
    expect(snap).toMatchObject({ dismissed: false, active: false, distancePx: 0, moveCount: 0 })
  }
})

it('resets in-flight counters when leaving portrait bounds, cancelling, or switching posters', () => {
  const tracker = createInkHintTracker()
  tracker.record({ phase: 'enter', pointerType: 'mouse', x: 10, y: 10, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 5; i++) {
    tracker.record({ phase: 'move', pointerType: 'mouse', x: 10 + i * 20, y: 10, timeMs: i * 85, insidePortrait: true, posterId: 'sju-swe' })
  }
  expect(tracker.getSnapshot()).toMatchObject({ dismissed: false, active: true, moveCount: 5 })

  // Leaving portrait bounds resets attempt so repeated short grazes never accumulate
  const outSnap = tracker.record({ phase: 'move', pointerType: 'mouse', x: 250, y: 10, timeMs: 500, insidePortrait: false, posterId: 'sju-swe' })
  expect(outSnap).toMatchObject({ dismissed: false, active: false, distancePx: 0, durationMs: 0, moveCount: 0 })

  // Second short graze also resets on leave and cancel
  tracker.record({ phase: 'move', pointerType: 'mouse', x: 20, y: 20, timeMs: 600, insidePortrait: true, posterId: 'sju-swe' })
  tracker.record({ phase: 'move', pointerType: 'mouse', x: 90, y: 20, timeMs: 750, insidePortrait: true, posterId: 'sju-swe' })
  expect(tracker.record({ phase: 'leave', pointerType: 'mouse', x: 90, y: 20, timeMs: 800, insidePortrait: false, posterId: 'sju-swe' }).active).toBe(false)

  // Switching poster resets counters for the new poster
  tracker.record({ phase: 'move', pointerType: 'mouse', x: 30, y: 30, timeMs: 900, insidePortrait: true, posterId: 'sju-swe' })
  const switched = tracker.record({ phase: 'move', pointerType: 'mouse', x: 40, y: 40, timeMs: 1000, insidePortrait: true, posterId: 'sju-ml' })
  expect(switched).toMatchObject({ dismissed: false, active: true, activePosterId: 'sju-ml', distancePx: 0, moveCount: 1 })
})

it.each(['mouse', 'pen'] as const)('dismisses permanently on a single deliberate %s brush inside portrait', (pointerType) => {
  const tracker = createInkHintTracker()
  tracker.record({ phase: 'enter', pointerType, x: 20, y: 40, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 6; i++) {
    tracker.record({
      phase: 'move',
      pointerType,
      x: 20 + i * 22, // 132px >= 110px
      y: 40 + (i % 2 === 0 ? 12 : -12),
      timeMs: i * 90, // 540ms >= 450ms
      insidePortrait: true,
      posterId: 'sju-swe',
    })
  }
  expect(tracker.isDismissed()).toBe(true)
  expect(tracker.getSnapshot().dismissed).toBe(true)
  expect(tracker.resetAttempt().dismissed).toBe(true)
})

it('dismisses on deliberate touch drag or two distinct touch holds, while ignoring quick taps or cancelled drags', () => {
  // Brief touch drag (< 75px) or cancelled drag does not dismiss
  const cancelTracker = createInkHintTracker()
  cancelTracker.record({ phase: 'down', pointerType: 'touch', x: 30, y: 30, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= 3; i++) {
    cancelTracker.record({ phase: 'move', pointerType: 'touch', x: 30 + i * 18, y: 30, timeMs: i * 90, insidePortrait: true, posterId: 'sju-swe' })
  }
  expect(cancelTracker.record({ phase: 'cancel', pointerType: 'touch', x: 84, y: 30, timeMs: 320, insidePortrait: false, posterId: 'sju-swe' })).toMatchObject({ dismissed: false, active: false })

  // Intentional touch drag (>= 75px, >= 350ms, >= 4 moves) dismisses
  const dragTracker = createInkHintTracker()
  dragTracker.record({ phase: 'down', pointerType: 'touch', x: 20, y: 30, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  for (let i = 1; i <= INK_HINT_TOUCH_MIN_MOVES; i++) {
    dragTracker.record({
      phase: 'move',
      pointerType: 'touch',
      x: 20 + i * 22, // 88px >= INK_HINT_TOUCH_MIN_DISTANCE_PX
      y: 30,
      timeMs: i * 100, // 400ms >= INK_HINT_TOUCH_MIN_DURATION_MS
      insidePortrait: true,
      posterId: 'sju-swe',
    })
  }
  expect(INK_HINT_TOUCH_MIN_DISTANCE_PX).toBe(75)
  expect(INK_HINT_TOUCH_MIN_DURATION_MS).toBe(350)
  expect(dragTracker.isDismissed()).toBe(true)

  // Rapid taps (< 300ms) do not increment touchHoldCount; 2 holds (>= 300ms each) dismiss
  const holdTracker = createInkHintTracker()
  holdTracker.record({ phase: 'down', pointerType: 'touch', x: 50, y: 50, timeMs: 0, insidePortrait: true, posterId: 'sju-swe' })
  expect(holdTracker.record({ phase: 'up', pointerType: 'touch', x: 50, y: 50, timeMs: 120, insidePortrait: true, posterId: 'sju-swe' })).toMatchObject({ dismissed: false, touchHoldCount: 0 })

  holdTracker.record({ phase: 'down', pointerType: 'touch', x: 50, y: 50, timeMs: 200, insidePortrait: true, posterId: 'sju-swe' })
  expect(holdTracker.record({ phase: 'up', pointerType: 'touch', x: 50, y: 50, timeMs: 200 + INK_HINT_TOUCH_HOLD_DURATION_MS + 10, insidePortrait: true, posterId: 'sju-swe' })).toMatchObject({ dismissed: false, touchHoldCount: 1 })

  holdTracker.record({ phase: 'down', pointerType: 'touch', x: 60, y: 60, timeMs: 700, insidePortrait: true, posterId: 'sju-swe' })
  expect(holdTracker.record({ phase: 'up', pointerType: 'touch', x: 60, y: 60, timeMs: 700 + INK_HINT_TOUCH_HOLD_DURATION_MS + 20, insidePortrait: true, posterId: 'sju-swe' })).toMatchObject({ dismissed: true, touchHoldCount: 2 })
})

it('injects hint popups, resists accidental grazes, dismisses all posters on intentional try-out, persists session state, and cleans up', () => {
  document.body.innerHTML = `
    <article class="wanted-sheet" data-poster="sju-swe">
      <div data-poster-portrait="sju-swe">
        <img src="/art/posters/sju-swe-sketch.svg" alt="">
        <img data-poster-reveal="sju-swe" src="/art/posters/sju-swe-color.svg" alt="">
      </div>
    </article>
    <article class="wanted-sheet" data-poster="sju-ml">
      <div data-poster-portrait="sju-ml">
        <img src="/art/posters/sju-ml-sketch.svg" alt="">
        <img data-poster-reveal="sju-ml" src="/art/posters/sju-ml-color.svg" alt="">
      </div>
    </article>`

  let nowMs = 100
  vi.spyOn(performance, 'now').mockImplementation(() => nowMs)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

  const p1 = document.querySelector<HTMLElement>('[data-poster-portrait="sju-swe"]')!
  const p2 = document.querySelector<HTMLElement>('[data-poster-portrait="sju-ml"]')!
  const s1 = p1.closest('.wanted-sheet')!
  vi.spyOn(p1, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 50, 200, 146))
  vi.spyOn(p2, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 260, 200, 146))

  const events = createVoyageEvents()
  const dispose = mountPosters(document, events)

  const hints = () => [...document.querySelectorAll<HTMLElement>('.poster-ink-hint')]
  expect(hints()).toHaveLength(2)
  expect(document.querySelectorAll('button')).toHaveLength(0)
  expect(document.querySelectorAll('img')).toHaveLength(4)
  expect(hints().every(el => el.dataset.posterInkHint === 'visible')).toBe(true)

  // Moving outside portrait bounds keeps hint visible and inactive
  s1.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 60, clientY: 10 }))
  expect(hints()[0].dataset.posterInkHint).toBe('visible')
  expect(hints()[0].dataset.posterInkHintActive).toBeUndefined()

  // Brief accidental graze inside portrait leaves hint visible after leaving
  s1.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', clientX: 40, clientY: 70 }))
  nowMs += 40
  s1.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 80, clientY: 85 }))
  expect(hints()[0].dataset.posterInkHintActive).toBe('')
  nowMs += 40
  s1.dispatchEvent(new Event('pointerleave'))
  expect(hints()[0].dataset.posterInkHint).toBe('visible')
  expect(hints()[0].dataset.posterInkHintActive).toBeUndefined()

  // Intentional brush inside portrait dismisses ALL posters' hints and stores session state
  s1.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse', clientX: 40, clientY: 70 }))
  for (let i = 1; i <= 7; i++) {
    nowMs += 90
    s1.dispatchEvent(new PointerEvent('pointermove', {
      pointerType: 'mouse',
      clientX: 40 + i * 22,
      clientY: 70 + (i % 2 === 0 ? 15 : -5),
    }))
  }
  expect(hints().every(el => el.dataset.posterInkHint === 'dismissed')).toBe(true)
  expect(sessionStorage.getItem(INK_HINT_STORAGE_KEY)).toBe('1')

  dispose()
  expect(document.querySelectorAll('.poster-ink-hint')).toHaveLength(0)

  // Re-mounting in the same session starts dismissed
  const disposeAgain = mountPosters(document, events)
  expect(hints().every(el => el.dataset.posterInkHint === 'dismissed')).toBe(true)
  disposeAgain()
  expect(document.querySelectorAll('.poster-ink-hint')).toHaveLength(0)
})

it('tracks monotonic mouse time and reanchors on down without counting a jump', () => {
  const tracker = createInkHintTracker()
  const sample = { pointerType: 'mouse', insidePortrait: true, posterId: 'a', x: 8, y: 12, timeMs: 100 }
  const up = { ...sample, phase: 'up' as const, timeMs: 400 }
  expect(tracker.record(up).active).toBe(false)
  expect(tracker.record({ ...sample, phase: 'move' }).moveCount).toBe(1)
  expect(tracker.record({ ...up, posterId: 'b' }).durationMs).toBe(0)
  expect(tracker.record(up).durationMs).toBe(300)
  expect(tracker.record({ ...sample, phase: 'enter', timeMs: 450 }).durationMs).toBe(350)
  expect(tracker.record({ ...sample, phase: 'down', x: 20, y: 25, timeMs: 500 }).durationMs).toBe(400)
  expect(tracker.record({ ...sample, phase: 'move', x: 23, y: 29 })).toMatchObject({
    durationMs: 400, distancePx: 5, moveCount: 2,
  })
  const before = tracker.getSnapshot()
  for (const key of ['x','y','timeMs']) {
    expect(tracker.record({ ...sample, phase: 'move', [key]: NaN })).toEqual(before)
  }
  expect(tracker.record({ ...sample, phase: 'cancel', posterId: 'b' })).toEqual(before)
  expect(tracker.record({ ...sample, phase: 'leave', posterId: undefined }).active).toBe(false)
})

it('accepts exact drag thresholds including delayed touch release', () => {
  for (const pointerType of ['touch', 'mouse']) {
    const tracker = createInkHintTracker()
    const sample = { pointerType, insidePortrait: true, x: 0, y: 0, timeMs: 10 }
    tracker.record({ ...sample, phase: 'down' })
    const touch = pointerType === 'touch'
    const moves = touch ? 4 : 6
    for (let i = 1; i <= moves; i++) {
      tracker.record({ ...sample, phase: 'move', x: i * 20 - (touch ? 5 : 10), timeMs: touch ? 359 : 460 })
    }
    if (touch) {
      expect(tracker.isDismissed()).toBe(false)
      tracker.record({ ...sample, phase: 'up', timeMs: 360 })
    }
    expect(tracker.isDismissed()).toBe(true)
    expect(tracker.record({ ...sample, phase: 'down' }).active).toBe(false)
  }
})

it('isolates touch attempts across modes, posters and stale releases', () => {
  const tracker = createInkHintTracker()
  const sample = { pointerType: 'touch', insidePortrait: true, posterId: 'a', x: 5, y: 6, timeMs: 10 }
  const move = { ...sample, phase: 'move' as const }
  const up = { ...sample, phase: 'up' as const, timeMs: 310 }
  expect(tracker.record(up).touchHoldCount).toBe(0)
  tracker.record({ ...move, pointerType: 'mouse' })
  expect(tracker.record(up).active).toBe(true)
  expect(tracker.record({ ...move, x: 10 }).distancePx).toBe(0)
  expect(tracker.record({ ...move, posterId: 'b' })).toMatchObject({ activePosterId: 'b', moveCount: 1, distancePx: 0 })
  expect(tracker.record(up).active).toBe(true)
  tracker.record({ ...sample, phase: 'down' })
  tracker.record({ ...move, timeMs: 310 })
  expect(tracker.record({ ...up, pointerType: 'mouse', timeMs: 500 }).durationMs).toBe(300)
  expect(tracker.record({ ...up, timeMs: 100 }).touchHoldCount).toBe(1)
  expect(tracker.record(move).moveCount).toBe(1)
  expect(tracker.record({ ...move, pointerType: 'mouse', x: 80 }).distancePx).toBe(0)
  expect(tracker.record({ ...move, insidePortrait: false }).active).toBe(false)
})

it('ignores invalid starting coordinates and preserves the anchor on repeated entry', () => {
  const tracker = createInkHintTracker()
  const sample = { pointerType: 'mouse', insidePortrait: true, x: 5, y: 10, timeMs: 500 }
  for (const key of ['x', 'y', 'timeMs']) {
    expect(tracker.record({ ...sample, phase: 'down', [key]: Infinity }).active).toBe(false)
  }
  tracker.record({ ...sample, phase: 'enter' })
  tracker.record({ ...sample, phase: 'enter', x: 99, y: 99 })
  for (let i = 1; i <= 6; i++) {
    expect(tracker.record({ ...sample, phase: 'move', x: 5 + i * 20 })).toMatchObject({
      distancePx: i * 20, dismissed: false,
    })
  }
})

it('ignores touch entry during a drag and measures holds relative to the first movement', () => {
  const tracker = createInkHintTracker()
  const sample = { pointerType: 'touch', insidePortrait: true, x: 5, y: 10, timeMs: 500 }
  const started = tracker.record({ ...sample, phase: 'move' })
  expect(tracker.record({ ...sample, phase: 'enter', timeMs: 900 })).toEqual(started)
  expect(tracker.record({ ...sample, phase: 'move', x: 10 }).moveCount).toBe(2)
  expect(tracker.record({ ...sample, phase: 'up', timeMs: 799 })).toMatchObject({
    active: false, touchHoldCount: 0,
  })
})
