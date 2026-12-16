// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mountPage } from './flythrough.fixture'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  delete document.documentElement.dataset.mapOpen
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function wheel(deltaY: number, deltaX = 0, options: WheelEventInit = {}, target = document.body) {
  return !target.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, deltaX, ...options }))
}

function key(key: string, target = document.body, prevented = false) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  if (prevented) event.preventDefault()
  return !target.dispatchEvent(event)
}

function touch(type: string, points: number[][], changed: number[][] = [], target = document.body) {
  const list = (coords: number[][]) => coords.map(([clientX, clientY]) => ({ clientX, clientY }))
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), {
    touches: list(points), changedTouches: list(changed),
  }))
}

it('pages once per wheel gesture, resetting on reversal, idle or renewed acceleration', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  scroll(200)
  expect(wheel(-0.9)).toBe(false)
  expect(wheel(1)).toBe(true)
  wheel(20)
  expect(scrollTo).not.toHaveBeenCalled()
  wheel(1)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: 'smooth' })
  scroll(300)
  wheel(40)
  wheel(-1, 0, { deltaMode: 1 })
  expect(scrollTo).toHaveBeenCalledTimes(2)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 200, behavior: 'smooth' })
  vi.advanceTimersByTime(140)
  wheel(-25)
  expect(scrollTo).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(141)
  wheel(-22)
  expect(scrollTo).toHaveBeenCalledTimes(3)
  for (const gap of [120, 120, 120, 119]) {
    vi.advanceTimersByTime(gap)
    wheel(-5)
  }
  wheel(-24)
  expect(scrollTo).toHaveBeenCalledTimes(3)
  vi.advanceTimersByTime(1)
  wheel(-5)
  wheel(-23)
  expect(scrollTo).toHaveBeenCalledTimes(3)
  wheel(-5)
  wheel(-24)
  expect(scrollTo).toHaveBeenCalledTimes(4)
  dispose()
})

it('respects wheel axis, carousel, zoom, map and route boundaries', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  expect(wheel(-30)).toBe(true)
  expect(wheel(30, 0, { ctrlKey: true })).toBe(false)
  expect(wheel(0, 30, {}, document.getElementById('projects')!)).toBe(false)
  scroll(700)
  expect(wheel(0, 30)).toBe(false)
  scroll(800)
  wheel(30)
  document.documentElement.dataset.mapOpen = ''
  expect(wheel(-30)).toBe(false)
  delete document.documentElement.dataset.mapOpen
  expect(scrollTo).not.toHaveBeenCalled()
  scroll(500)
  wheel(10, 30)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 400, behavior: 'smooth' })
  wheel(30, 30)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 600, behavior: 'smooth' })
  scroll(200)
  wheel(0, -30)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 100, behavior: 'smooth' })
  dispose()
})

it('maps keyboard directions to the active leg and preserves native navigation', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  for (const [slot, forward, back] of [[2, 'ArrowRight', 'ArrowLeft'], [5, 'ArrowLeft', 'ArrowRight']] as const) {
    scroll(slot * 100)
    for (const button of [forward, 'PageDown', 'ArrowDown', back, 'PageUp', 'ArrowUp']) {
      expect(key(button)).toBe(true)
      const step = [forward, 'PageDown', 'ArrowDown'].includes(button) ? 1 : -1
      expect(scrollTo).toHaveBeenLastCalledWith({ top: (slot + step) * 100, behavior: 'smooth' })
    }
  }
  scrollTo.mockClear()
  scroll(0)
  for (const button of ['ArrowLeft', 'ArrowUp', 'Home']) expect(key(button)).toBe(false)
  scroll(800)
  for (const button of ['ArrowRight', 'ArrowDown']) expect(key(button)).toBe(false)
  key('ArrowUp', document.body, true)
  const input = document.createElement('input')
  document.body.append(input)
  expect(key('ArrowUp', input)).toBe(false)
  document.documentElement.dataset.mapOpen = ''
  expect(key('ArrowUp')).toBe(false)
  expect(scrollTo).not.toHaveBeenCalled()
  dispose()
})

it('tracks single horizontal swipes, reversing on port legs and rejecting interrupted gestures', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  function swipe(dx: number, dy = 0, target = document.body) {
    touch('touchstart', [[120, 90]], [], target)
    touch('touchend', [], [[120 + dx, 90 + dy]])
  }
  swipe(60)
  scroll(800)
  swipe(-60)
  scroll(700)
  swipe(-60)
  scroll(200)
  swipe(-60, 0, document.getElementById('projects')!)
  swipe(-51)
  swipe(52, 41)
  document.documentElement.dataset.mapOpen = ''
  swipe(-60)
  delete document.documentElement.dataset.mapOpen
  const pair = [[80, 20], [30, 40]]
  for (const [start, remaining, end] of [[pair, [], [[180, 20]]], [[[80, 20]], pair, [[180, 20]]], [[[80, 20]], [], pair]]) {
    touch('touchstart', start)
    touch('touchend', remaining, end)
  }
  touch('touchstart', [[80, 20]])
  touch('touchcancel', [])
  touch('touchend', [], [[180, 20]])
  expect(scrollTo).not.toHaveBeenCalled()
  swipe(-52, -40)
  swipe(52, 40)
  scroll(500)
  swipe(-60)
  swipe(60)
  touch('touchend', [], [[220, 90]])
  expect(scrollTo.mock.calls.map(([position]) => position.top)).toEqual([300, 100, 400, 600])
  dispose()
})

it('waits for scroll to settle and docks in the direction of meaningful movement', () => {
  const { scroll, scrollTo, dispose, controller } = mountPage()
  scroll(12)
  vi.advanceTimersByTime(179)
  scroll(13)
  vi.advanceTimersByTime(179)
  expect(scrollTo).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 100, behavior: 'smooth' })
  scroll(80)
  vi.advanceTimersByTime(180)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' })
  scroll(12)
  vi.advanceTimersByTime(180)
  expect(scrollTo).toHaveBeenCalledTimes(3)
  scroll(301)
  vi.advanceTimersByTime(180)
  scroll(320)
  vi.advanceTimersByTime(180)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 400, behavior: 'smooth' })
  expect(controller.getCurrentSlot()).toBe(3)
  scrollTo.mockClear()
  scroll(580)
  touch('touchstart', [[5, 5]])
  vi.advanceTimersByTime(200)
  scroll(590)
  vi.advanceTimersByTime(200)
  touch('touchcancel', [])
  vi.advanceTimersByTime(180)
  expect(scrollTo).toHaveBeenCalledTimes(1)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 600, behavior: 'smooth' })
  scroll(740)
  document.documentElement.dataset.mapOpen = ''
  vi.advanceTimersByTime(200)
  expect(scrollTo).toHaveBeenCalledTimes(1)
  dispose()
})

it('defers docking during a touch, cancels pending docks on wheel, and stops listening on disposal', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  touch('touchstart', [[20, 50]])
  scroll(148)
  touch('touchend', [], [[20, 100]])
  vi.advanceTimersByTime(180)
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 100, behavior: 'smooth' })
  scrollTo.mockClear()
  scroll(350)
  wheel(5)
  vi.advanceTimersByTime(180)
  expect(scrollTo).not.toHaveBeenCalled()
  scroll(550)
  dispose()
  expect(wheel(50)).toBe(false)
  expect(key('ArrowUp')).toBe(false)
  vi.advanceTimersByTime(180)
  expect(scrollTo).not.toHaveBeenCalled()
})

it('resets partial wheel gestures on reversal or a long gap', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  scroll(300)
  wheel(18)
  wheel(-8)
  vi.advanceTimersByTime(141)
  wheel(-15)
  expect(scrollTo).not.toHaveBeenCalled()
  wheel(-7)
  expect(scrollTo).toHaveBeenCalledTimes(1)
  dispose()
})

it('keeps small deltas in the same unlatched gesture after a previous page', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  scroll(200)
  wheel(30)
  vi.advanceTimersByTime(500)
  wheel(4)
  wheel(21)
  expect(scrollTo).toHaveBeenCalledTimes(2)
  dispose()
})

it('allows a vertical wheel over the carousel and native keys outside a voyage', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  scroll(700)
  expect(wheel(30, 0, {}, document.getElementById('projects')!)).toBe(true)
  expect(scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'smooth' })
  scroll(500)
  expect(key('Enter')).toBe(false)
  dispose()
  scrollTo.mockClear()
  document.querySelector('button')!.focus()
  touch('touchstart', [[200, 40]])
  touch('touchend', [], [[100, 40]])
  const request = vi.spyOn(window, 'requestAnimationFrame')
  window.dispatchEvent(new Event('scroll'))
  window.dispatchEvent(new Event('resize'))
  expect(request).not.toHaveBeenCalled()
  request.mockRestore()
  expect(scrollTo).not.toHaveBeenCalled()
})

it('ignores orphan touch ends and swipes with multiple changed fingers', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  scroll(200)
  touch('touchend', [], [[160, 20]])
  touch('touchstart', [[200, 50]])
  touch('touchend', [], [[80, 50], [90, 30]])
  expect(scrollTo).not.toHaveBeenCalled()
  dispose()
})

it('corrects small scrolls without advancing and tolerates a one-pixel landing error', () => {
  const { scroll, scrollTo, dispose } = mountPage()
  for (const offset of [12, 301, 308]) {
    scroll(offset)
    vi.advanceTimersByTime(180)
  }
  expect(scrollTo.mock.calls.map(([position]) => position.top)).toEqual([0, 300])
  dispose()
})

it('keeps native scrolling passive for touch gestures and captures wheel paging', () => {
  const register = vi.spyOn(window, 'addEventListener')
  const { dispose } = mountPage()
  for (const type of ['touchstart', 'touchend', 'touchcancel', 'scroll']) {
    expect(register).toHaveBeenCalledWith(type, expect.any(Function), expect.objectContaining({ passive: true }))
  }
  register.mockRestore()
  dispose()
})
