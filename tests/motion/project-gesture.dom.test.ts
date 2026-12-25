// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mount as mountCylinder } from '../../src/enhance/project-cylinder'
import { getProjectFlip, mount as mountFlip } from '../../src/enhance/project-flip'
import { mount } from '../../src/enhance/project-gesture'
import type { ProjectSelectionChange } from '../../src/motion/project-selection'

const names = ['TheOneRec', 'Rotation', 'JohnnyCheck']
const tick = async () => { await Promise.resolve(); await Promise.resolve() }
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.documentElement.removeAttribute('data-map-open') })

function setup(gestureFirst = false) {
  vi.stubGlobal('CSS', { supports: (condition: string) => condition === 'rotate: calc(sin(0deg) * 1deg)' })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  document.body.innerHTML = `<div id="outside"></div><section><ol data-project-list>${names.map(name =>
    `<li>
      <button type="button" data-fruit-trigger="${name.toLowerCase()}"><span class="devil-fruit-3d"></span>${name}</button>
      <article data-project="${name.toLowerCase()}"><div class="project-front"><h3>${name}</h3><a href="#${name}">Try</a></div><div class="project-back"><p>${name} fruit</p></div></article>
    </li>`).join('')}</ol></section>`
  const list = document.querySelector('ol')!
  const events = createVoyageEvents()
  list.getAnimations = () => []
  const ctx = (key: 'project-cylinder' | 'project-flip' | 'project-gesture') => ({ key, root: document, events })
  const early = gestureFirst ? mount(ctx('project-gesture')) : undefined
  const cylinder = mountCylinder(ctx('project-cylinder'))
  const flip = mountFlip(ctx('project-flip'))
  const handle = gestureFirst ? early : mount(ctx('project-gesture'))
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  const trigger = (i: number) => list.children[i].querySelector<HTMLButtonElement>('[data-fruit-trigger]')!
  const status = () => document.querySelector('output')!.textContent
  const details: ProjectSelectionChange[] = []
  list.addEventListener('cylinder:selection-change', e => details.push((e as CustomEvent<ProjectSelectionChange>).detail))
  const fire = (type: string, id: number, x: number, y: number, target: Element = trigger(0), pointerType = 'touch') => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: x, clientY: y })
    target.dispatchEvent(event)
  }
  const swipe = (dx: number, dy: number, target?: Element, pointerType?: string, endTarget?: Element) => {
    fire('pointerdown', 1, 200, 200, target, pointerType)
    for (const part of [0.25, 0.5, 0.75, 1]) fire('pointermove', 1, 200 + dx * part, 200 + dy * part, endTarget ?? target, pointerType)
    fire('pointerup', 1, 200 + dx, 200 + dy, endTarget ?? target, pointerType)
  }
  return { list, stage, events, ctx, handle, cylinder, flip, trigger, status, fire, swipe, details, outside: document.getElementById('outside')! }
}

test('M08-1+ · swipes and mouse drags spin the Devil Fruit turntable infinitely left and right', async () => {
  const t = setup()
  expect(t.stage.style.touchAction).toBe('pan-y')
  t.swipe(-120, 4); await tick()
  expect([t.status(), t.list.style.getPropertyValue('--cylinder-angle'), t.details.at(-1)?.trigger]).toEqual(['Rotation', '120deg', 'swipe'])
  t.swipe(-120, 0, t.trigger(1), 'mouse')
  expect([t.status(), t.list.style.getPropertyValue('--cylinder-angle')]).toEqual(['JohnnyCheck', '240deg'])
  // Infinite wrap forward keeps angle climbing to 360deg instead of snapping backward
  t.swipe(-120, 0)
  expect([t.status(), t.list.style.getPropertyValue('--cylinder-angle')]).toEqual(['TheOneRec', '360deg'])
  // Infinite wrap backward steps cleanly to 240deg
  t.swipe(120, 0)
  expect([t.status(), t.list.style.getPropertyValue('--cylinder-angle')]).toEqual(['JohnnyCheck', '240deg'])
  t.handle?.dispose?.()
})

test('M08-1− · vertical scroll, open map, and outside gestures do not spin the carousel', () => {
  const t = setup()
  for (const [dx, dy, target] of [[8, 140], [-10, 120], [-6, 0], [-150, 0, t.outside]] as Array<[number, number, Element?]>) {
    t.swipe(dx, dy, target)
  }
  document.documentElement.setAttribute('data-map-open', '')
  t.swipe(-150, 0)
  document.documentElement.removeAttribute('data-map-open')
  expect(t.status()).toBe('TheOneRec')
  t.handle?.dispose?.()
})

test('M08 adapter · late mount and clean disposal restore touchAction', async () => {
  const t = setup(true); await tick()
  t.list.setAttribute('data-cylinder', '1'); await tick()
  t.swipe(-120, 0)
  expect(t.status()).toBe('Rotation')
  t.handle?.dispose?.()
  expect(t.stage.style.touchAction).toBe('')
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('small trackpad deltas accumulate into one step in either direction', () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  const t = setup()
  const scroll = (deltaX: number) => {
    vi.advanceTimersByTime(16)
    t.stage.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX }))
  }
  for (let i = 0; i < 6; i++) scroll(4)
  expect(t.status()).toBe('Rotation')
  for (let i = 0; i < 6; i++) scroll(-4)
  expect(t.status()).toBe('TheOneRec')
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('drag tracks the tray radius and uses only recent horizontal velocity on release', () => {
  const t = setup()
  const point = (type: string, x: number, timeStamp: number, y = 0) => {
    const event = new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y })
    Object.defineProperty(event, 'timeStamp', { value: timeStamp })
    t.stage.dispatchEvent(event)
  }
  const angle = () => parseFloat(t.list.style.getPropertyValue('--cylinder-angle'))
  for (const [width, radius] of [[400, 160], [1000, 304]]) {
    Object.defineProperty(t.stage, 'clientWidth', { configurable: true, value: width })
    point('pointerdown', 200, 100)
    point('pointermove', 200 - radius, 110)
    expect(angle()).toBeCloseTo(45)
    point('pointercancel', 0, 120)
    expect(angle()).toBe(0)
  }
  point('pointerdown', 200, 0)
  point('pointermove', 185, 100)
  point('pointerup', 185, 101)
  expect(angle()).toBe(0)
  // A quick 18px movement projects to exactly 36px after 45ms.
  for (const [delay, expected] of [[70, 0], [69, 120]]) {
    point('pointerdown', 200, 100)
    point('pointermove', 182, 145)
    point('pointerup', 182, 145 + delay)
    expect(angle()).toBe(expected)
  }
  point('pointerdown', 200, 400)
  point('pointermove', 180, 410)
  point('pointermove', 181, 420)
  point('pointerup', 181, 421)
  expect(angle()).toBe(120)
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('wheel momentum does not advance twice until a new flick, reversal or idle gap', () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  const t = setup()
  const wheel = (deltaX: number, ms: number, init: WheelEventInit = {}) => {
    vi.advanceTimersByTime(ms)
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX, ...init })
    t.stage.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(wheel(24, 0, { ctrlKey: true })).toBe(false)
  expect(wheel(24, 0, { deltaY: 24 })).toBe(false)
  document.documentElement.setAttribute('data-map-open', '')
  expect(wheel(24, 0)).toBe(false)
  document.documentElement.removeAttribute('data-map-open')
  expect(wheel(24, 0)).toBe(true)
  expect(t.status()).toBe('Rotation')
  expect(t.details[0].trigger).toBe('swipe')
  for (const ms of [140, 140, 140]) wheel(10, ms)
  wheel(34, 40)
  expect(t.status()).toBe('Rotation')
  wheel(5, 0)
  wheel(24, 0)
  expect(t.status()).toBe('JohnnyCheck')
  wheel(5, 10)
  wheel(80, 5)
  expect(t.status()).toBe('JohnnyCheck')
  wheel(24, 141)
  expect(t.status()).toBe('TheOneRec')
  wheel(-1, 1, { deltaMode: 1 })
  expect(t.status()).toBe('TheOneRec')
  wheel(-4, 1)
  expect(t.status()).toBe('JohnnyCheck')
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('preview, links, other pointers and vertical scrolling leave the selected project alone', () => {
  const t = setup()
  const dialog = t.stage.appendChild(document.createElement('dialog'))
  dialog.open = true
  for (const tag of ['button', 'a', 'dialog']) {
    const target = tag === 'dialog' ? dialog : t.stage.appendChild(document.createElement(tag))
    t.swipe(-120, 0, target)
  }
  const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 80 })
  dialog.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(false)
  t.fire('pointerdown', 1, 200, 0)
  t.fire('pointermove', 2, 100, 0)
  t.fire('pointerup', 2, 100, 0)
  t.fire('pointermove', 1, 199, 15)
  t.fire('pointermove', 1, 100, 15)
  t.fire('pointerup', 1, 100, 15)
  t.fire('pointerdown', 1, 200, 0)
  t.fire('pointermove', 1, 100, 0)
  t.fire('pointerdown', 2, 180, 0)
  t.fire('pointerup', 1, 100, 0)
  t.fire('pointermove', 2, 60, 0)
  t.fire('pointerup', 2, 60, 0)
  expect(t.details).toEqual([])
  expect(t.status()).toBe('TheOneRec')
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('swipes suppress only the trailing click, and navigation clears that suppression', () => {
  vi.useFakeTimers({ toFake: ['performance'] })
  const t = setup()
  const click = () => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    t.trigger(1).dispatchEvent(event)
    return event.defaultPrevented
  }
  t.swipe(-100, 0)
  vi.advanceTimersByTime(89)
  expect(click()).toBe(true)
  expect(click()).toBe(false)
  const suppress = () => getProjectFlip(t.list)!.suppressNextClick()
  suppress()
  vi.advanceTimersByTime(90)
  expect(click()).toBe(false)
  suppress()
  t.events.emit('visibility:change', { hidden: false })
  expect(click()).toBe(true)
  for (const reset of [
    () => t.events.emit('route:select', { islandId: 'intro', source: 'hash' }),
    () => t.events.emit('motion:change', { reduced: true }),
    () => t.events.emit('visibility:change', { hidden: true }),
    () => t.flip?.cancel?.('route'),
  ]) {
    suppress()
    reset()
    expect(click()).toBe(false)
  }
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('route, motion and visibility events cancel a drag preview and disposal releases listeners', async () => {
  document.body.replaceChildren()
  expect(mount({ key: 'project-gesture', root: document, events: createVoyageEvents() })).toBeUndefined()
  const t = setup()
  const drag = () => {
    t.fire('pointerdown', 1, 200, 0)
    t.fire('pointermove', 1, 100, 0)
  }
  const angle = () => t.list.style.getPropertyValue('--cylinder-angle')
  for (const reset of [
    () => t.events.emit('route:select', { islandId: 'about', source: 'hash' }),
    () => t.events.emit('island:change', { islandId: 'about' }),
    () => t.events.emit('visibility:change', { hidden: true }),
    () => t.events.emit('motion:change', { reduced: true }),
    () => t.handle?.cancel?.('route'),
  ]) {
    drag()
    expect(angle()).not.toBe('0deg')
    reset()
    expect(angle()).toBe('0deg')
    t.fire('pointercancel', 1, 100, 0)
  }
  t.list.removeAttribute('data-cylinder')
  await tick()
  expect(t.stage.style.touchAction).toBe('')
  t.swipe(-100, 0)
  expect(t.details).toEqual([])
  t.list.setAttribute('data-cylinder', '')
  await tick()
  expect(t.stage.style.touchAction).toBe('pan-y')
  t.handle?.dispose?.()
  t.swipe(-100, 0)
  expect(t.details).toEqual([])
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('only a horizontal drag wins, and the initial direction stays locked', () => {
  const t = setup()
  const preview = () => t.list.style.getPropertyValue('--cylinder-angle') !== '0deg'
  for (const [dx, dy, horizontal] of [[10, 0, false], [11, 11, false], [11, 13, false], [15, 15, false], [16, 15, true]] as const) {
    t.fire('pointerdown', 1, 0, 0)
    t.fire('pointermove', 1, dx, dy)
    expect(preview()).toBe(horizontal)
    t.fire('pointercancel', 1, dx, dy)
    expect(preview()).toBe(false)
  }
  for (const [dx, dy] of [[1, 14], [16, 16]]) {
    t.fire('pointerdown', 1, 0, 0)
    t.fire('pointermove', 1, dx, dy)
    t.fire('pointermove', 1, 50, dy)
    expect(preview()).toBe(true)
    t.fire('pointermove', 1, 60, 90)
    t.fire('pointermove', 1, -60, 90)
    expect(parseFloat(t.list.style.getPropertyValue('--cylinder-angle'))).toBeGreaterThan(0)
    t.fire('pointercancel', 1, -60, 90)
  }
  t.fire('pointerdown', 1, 0, 0)
  t.fire('pointermove', 2, 50, 0)
  expect(preview()).toBe(false)
  t.fire('pointermove', 1, 50, 0)
  t.fire('pointerup', 2, 50, 0)
  expect(preview()).toBe(true)
  t.fire('pointercancel', 1, 0, 0)
  t.stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 2 }))
  t.fire('pointermove', 1, 50, 0)
  expect(preview()).toBe(false)
  t.handle?.dispose?.()
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('the active voyage viewport accepts background swipes, but outside content does not', () => {
  const t = setup()
  t.stage.setAttribute('data-stage-active', '')
  t.swipe(-100, 0, t.outside)
  expect(t.details).toHaveLength(0)
  t.outside.setAttribute('data-voyage-viewport', '')
  t.swipe(-100, 0, t.outside)
  expect(t.details).toHaveLength(1)
  t.stage.removeAttribute('data-stage-active')
  t.swipe(-100, 0, t.outside)
  expect(t.details).toHaveLength(1)
  const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: -60 })
  t.outside.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(false)
  t.flip?.dispose?.()
  t.swipe(-100, 0)
  expect(t.status()).toBe('JohnnyCheck')
  t.handle?.dispose?.()
  t.cylinder?.dispose?.()
})

test('gesture registration follows the tray lifetime and ignores unrelated wheel events', async () => {
  const t = setup()
  t.handle?.dispose?.()
  const stage = t.stage
  stage.removeAttribute('data-cylinder-stage')
  const unsubscribe = vi.fn()
  vi.spyOn(t.events, 'on').mockReturnValue(unsubscribe)
  const pending = mount(t.ctx('project-gesture'))!
  pending.cancel?.('route')
  expect(stage.style.touchAction).toBe('')
  stage.setAttribute('data-cylinder-stage', '')
  t.list.setAttribute('data-cylinder', 'ready')
  await tick()
  expect(stage.style.touchAction).toBe('pan-y')
  const wheel = new WheelEvent('wheel', { cancelable: true, deltaX: 50 })
  document.dispatchEvent(wheel)
  expect(wheel.defaultPrevented).toBe(false)
  pending.dispose?.()
  expect(unsubscribe).toHaveBeenCalledTimes(4)
  t.list.setAttribute('data-cylinder', 'again')
  await tick()
  expect(stage.style.touchAction).toBe('')
  t.flip?.dispose?.()
  t.cylinder?.dispose?.()
})

test('a tray without its cylinder controller keeps the static project list usable', () => {
  document.body.innerHTML = '<section><div data-cylinder-stage><ol data-project-list><li><button data-fruit-trigger>Project</button><article data-project>Details</article></li></ol></div></section>'
  const events = createVoyageEvents()
  const flip = mountFlip({ key: 'project-flip', root: document, events })
  const gesture = mount({ key: 'project-gesture', root: document, events })
  expect(document.querySelector<HTMLElement>('[data-cylinder-stage]')!.style.touchAction).toBeFalsy()
  expect(document.querySelector('[data-fruit-showcase]')).toBeNull()
  expect(document.querySelector('article')!.hidden).toBe(false)
  gesture?.dispose?.()
  flip?.dispose?.()
})
