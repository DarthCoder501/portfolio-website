// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { getProjectCylinder, mount } from '../../src/enhance/project-cylinder'
import { selectProject } from '../../src/motion/project-selection'

const names = ['TheOneRec', 'Rotation', 'JohnnyCheck']
const events = createVoyageEvents()
const mountFixture = () => mount({ key: 'project-cylinder', root: document, events })

const fixture = (count = 3, supported = true, reduced = false) => {
  vi.stubGlobal('CSS', { supports: (condition: string) => supported && condition === 'rotate: calc(sin(0deg) * 1deg)' })
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query === '(prefers-reduced-motion: reduce)' }))
  document.body.innerHTML = `<ol data-project-list>${names.slice(0, count).map(name =>
    `<li><button type="button" data-fruit-trigger="${name.toLowerCase()}">${name}</button><article data-project><h3>${name}</h3><a href="#link">Link</a></article></li>`).join('')}</ol>`
  const list = document.querySelector('ol')!
  const finish: Array<() => void> = []
  list.getAnimations = () => [
    { transitionProperty: 'opacity', finished: new Promise(() => {}) },
    { transitionProperty: '--cylinder-angle', finished: new Promise<void>(resolve => finish.push(resolve)) },
  ] as unknown as Animation[]
  const settle = async () => { finish.splice(0).forEach(resolve => resolve()); await Promise.resolve() }
  return { handle: mountFixture(), list, finish, settle }
}

test('M05-1+ · every pair of stops uses the expected signed 120-degree step', () => {
  const deltas = [[0, 120, -120], [-120, 0, 120], [120, -120, 0]]
  deltas.forEach((row, index) => row.forEach((delta, to) => {
    expect(selectProject({ index, angle: 360 }, to)).toEqual({ index: to, angle: 360 + delta })
  }))
})

test('M05-1− · empty, single-project and unsupported stages retain static content', () => {
  for (const [count, supported] of [[0, true], [1, true], [3, false]] as const) {
    const { handle, list } = fixture(count, supported)
    expect([handle, list.children.length]).toEqual([undefined, count])
    expect(document.querySelector('[inert], [data-cylinder]')).toBeNull()
  }
  document.body.innerHTML = ''
  expect(mountFixture()).toBeUndefined()
  const { handle, list } = fixture()
  handle?.dispose?.()
  const animations = list.getAnimations
  Reflect.deleteProperty(list, 'getAnimations')
  expect(mountFixture()).toBeUndefined()
  list.getAnimations = animations
  for (const selector of ['h3', 'article']) {
    list.querySelector(selector)!.remove()
    expect(mountFixture()).toBeUndefined()
  }
  vi.stubGlobal('CSS', undefined)
  expect(mountFixture()).toBeUndefined()
})

test('M05-2+ / M05-2− · 3D Devil Fruit carousel provides directional controls, rotates cleanly and disposes', async () => {
  const { handle, list, settle } = fixture()
  const cylinder = getProjectCylinder(list)!
  const change = vi.fn()
  list.parentElement!.addEventListener('cylinder:selection-change', change)

  // Zero toolbar or flanking arrow buttons — fruits rotate via clicks, swipe, and keyboard arrows.
  expect(document.querySelector('[data-cylinder-controls]')).toBeNull()
  expect(document.querySelectorAll('.tray-arrow').length).toBe(0)
  expect(Array.from(list.children, el => (el as HTMLElement).style.getPropertyValue('--panel-angle'))).toEqual(['0deg', '120deg', '240deg'])

  const roles = () => Array.from(list.children, el => [el.getAttribute('data-cylinder-role'), el.querySelector('[data-project]')?.hasAttribute('inert')])
  expect(roles()).toEqual([['active', false], ['side', true], ['side', true]])

  const settled = vi.fn()
  for (const invalid of [-1, 99, Number.NaN, 1.5, 3]) cylinder.rotateTo(invalid, { onSettled: settled })
  expect(change).not.toHaveBeenCalled()

  // Keyboard arrow advances carousel
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  expect(list.style.getPropertyValue('--cylinder-angle')).toBe('120deg')
  expect(roles()).toEqual([['side', true], ['active', false], ['side', true]])

  // ArrowLeft returns cleanly
  stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
  expect(cylinder.getSelectedIndex()).toBe(0)

  cylinder.rotateTo(2, { onSettled: settled })
  await settle()
  expect(settled).toHaveBeenCalledTimes(1)

  events.emit('visibility:change', { hidden: true })
  expect(list.dataset.cylinderMoving).toBeUndefined()

  handle?.dispose?.()
  expect(document.querySelector('[inert], [data-cylinder-role], [data-cylinder], [data-cylinder-stage]')).toBeNull()
  expect(getProjectCylinder(list)).toBeUndefined()
  vi.unstubAllGlobals()
})

test('M05-1− · preference changes settle once, and cold reduced mode skips transitions', async () => {
  const { handle, list, settle } = fixture()
  const settled = vi.fn()
  getProjectCylinder(list)!.rotateTo(2, { onSettled: settled })
  events.emit('motion:change', { reduced: true })
  await Promise.resolve()
  expect([settled.mock.calls.length, list.hasAttribute('data-cylinder-moving')]).toEqual([1, false])
  await settle()
  expect(settled).toHaveBeenCalledTimes(1)
  handle?.dispose?.()

  const cold = fixture(3, true, true)
  getProjectCylinder(cold.list)!.rotateTo(2, { onSettled: settled })
  expect([cold.finish.length, settled.mock.calls.length]).toEqual([0, 2])
  cold.handle?.dispose?.()
  vi.unstubAllGlobals()
})

test('pauses auto-spin and marks stage offscreen via IntersectionObserver', () => {
  vi.useFakeTimers()
  try {
    let callback: IntersectionObserverCallback | undefined
    const observe = vi.fn()
    const disconnect = vi.fn()
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: IntersectionObserverCallback, options: IntersectionObserverInit) {
        expect(options.threshold).toBe(0.01)
        callback = cb
      }
      observe = observe
      disconnect = disconnect
    })

    const { handle, list } = fixture()
    const cylinder = getProjectCylinder(list)!
    const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
    expect(observe).toHaveBeenCalledWith(stage)
    expect(stage.dataset.cylinderOffscreen).toBeUndefined()

    callback?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(stage.dataset.cylinderOffscreen).toBe('true')
    expect(vi.getTimerCount()).toBe(0)
    cylinder.pauseAutoSpin(false)
    callback?.([], {} as IntersectionObserver)
    vi.advanceTimersByTime(4000)
    expect(cylinder.getSelectedIndex()).toBe(0)

    callback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(stage.dataset.cylinderOffscreen).toBeUndefined()
    vi.advanceTimersByTime(2000)
    callback?.([{ isIntersecting: false }, { isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver)
    vi.advanceTimersByTime(1500)
    expect(cylinder.getSelectedIndex()).toBe(1)

    callback?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    handle?.dispose?.()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(stage.dataset.cylinderOffscreen).toBeUndefined()
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})

test('selection events, preview reset, focus transfer and teardown', async () => {
  const { list, handle, settle } = fixture()
  const c = getProjectCylinder(list)!
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  expect(stage.dataset.cylinderStage).toBe('')
  expect(list.dataset.cylinder).toBe('')
  expect(list.parentElement?.className).toBe('cylinder-perspective')
  expect(stage.querySelector('output.sr-only[aria-live="polite"]')?.textContent).toBe(names[0])
  const changes: unknown[] = []
  stage.addEventListener('cylinder:selection-change', e => changes.push((e as CustomEvent).detail))
  const buttons = list.querySelectorAll('button')
  const focus = Array.from(buttons, b => vi.spyOn(b, 'focus'))
  const angle = () => list.style.getPropertyValue('--cylinder-angle')
  c.stepBy(0); c.stepBy(1.5)
  c.setPreviewAngle(25)
  expect(angle()).toBe('25deg')
  c.rotateTo(0)
  expect(angle()).toBe('0deg')
  expect(changes).toEqual([])
  c.stepBy(3)
  expect(changes).toEqual([{ previousIndex: 0, nextIndex: 0, trigger: 'swipe', targetFace: 'front', transitionToken: 2 }])
  expect(list.dataset.cylinderMoving).toBe('')
  c.setPreviewAngle(null)
  expect(list.dataset.cylinderMoving).toBe('')
  c.setPreviewAngle(-14)
  expect([angle(), list.dataset.cylinderMoving]).toEqual(['346deg', undefined])
  c.setPreviewAngle(null)
  expect(angle()).toBe('360deg')
  c.rotateTo(1)
  expect(focus[1]).not.toHaveBeenCalled()
  expect(changes.at(-1)).toMatchObject({ trigger: 'api', targetFace: 'front' })
  list.querySelectorAll('a')[1].focus()
  c.rotateTo(2, { targetFace: 'back' })
  expect(focus[2]).toHaveBeenCalledWith({ preventScroll: true })
  expect(changes.at(-1)).toMatchObject({ targetFace: 'back' })
  list.querySelectorAll('a')[2].focus()
  buttons[0].addEventListener('focus', () => handle?.cancel?.('route'), { once: true })
  c.rotateTo(0)
  expect(c.getSelectedIndex()).toBe(2)
  const article = list.querySelectorAll('article')[2]
  document.body.append(article)
  for (const [key, index] of [['ArrowRight', 0], ['ArrowLeft', 2]] as const) {
    focus[index].mockClear()
    expect(stage.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))).toBe(false)
    expect(focus[index]).toHaveBeenCalledWith({ preventScroll: true })
    expect(changes.at(-1)).toMatchObject({ trigger: index ? 'previous' : 'next' })
    expect(article.hasAttribute('inert')).toBe(false)
  }
  expect(stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }))).toBe(true)
  await settle()
  const done = vi.fn()
  c.rotateTo(1, { onSettled: done })
  handle?.dispose?.()
  stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  c.rotateTo(0)
  await settle()
  expect(done).not.toHaveBeenCalled()
  expect([list.parentElement, angle(), list.dataset.cylinderMoving]).toEqual([document.body, '', undefined])
  expect(list.children[0].getAttribute('style')).toBe('')
  expect(c.getSelectedIndex()).toBe(1)
  vi.unstubAllGlobals()
})

test('navigation cancels only on departure or hiding, and reduced motion skips animation', async () => {
  const { list, handle, settle } = fixture()
  const c = getProjectCylinder(list)!
  const done = vi.fn()
  for (const action of [
    () => events.emit('island:change', { islandId: 'about' }),
    () => events.emit('visibility:change', { hidden: true }),
  ]) {
    c.rotateTo(1, { onSettled: done })
    action()
    await settle()
    expect(done).not.toHaveBeenCalled()
    c.rotateTo(0)
  }
  c.rotateTo(1, { onSettled: done })
  events.emit('island:change', { islandId: 'projects' })
  events.emit('visibility:change', { hidden: false })
  events.emit('motion:change', { reduced: false })
  await Promise.resolve()
  expect(done).not.toHaveBeenCalled()
  await settle()
  expect(done).toHaveBeenCalledOnce()
  events.emit('motion:change', { reduced: true })
  const moving: (string | undefined)[] = []
  list.addEventListener('cylinder:selection-change', () => moving.push(list.dataset.cylinderMoving))
  c.rotateTo(2)
  expect(moving).toEqual([undefined])
  handle?.dispose?.()
  vi.unstubAllGlobals()
})

test('orbit respects hover, touch, preview, focus, map, visibility and manual timing', () => {
  vi.useFakeTimers()
  const { list, handle } = fixture()
  const c = getProjectCylinder(list)!
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  const pointer = (type: string, pointerType: string) => stage.dispatchEvent(Object.assign(new Event(type), { pointerType }))
  const tick = (index: number, ms = 3400) => {
    vi.advanceTimersByTime(ms)
    expect(c.getSelectedIndex()).toBe(index)
  }
  try {
    const change = vi.fn()
    list.addEventListener('cylinder:selection-change', change)
    pointer('pointerenter', 'touch')
    tick(1)
    expect(change.mock.calls[0][0].detail.trigger).toBe('api')
    pointer('pointerenter', 'mouse')
    tick(1)
    pointer('pointerleave', 'touch')
    c.pauseAutoSpin(false)
    tick(1)
    pointer('pointerleave', 'mouse')
    tick(2)
    c.pauseAutoSpin(true); tick(2)
    c.pauseAutoSpin(false)
    c.setPreviewAngle(0); tick(2)
    c.setPreviewAngle(null)
    document.documentElement.dataset.mapOpen = ''
    tick(2)
    delete document.documentElement.dataset.mapOpen
    vi.spyOn(document, 'hidden', 'get').mockReturnValueOnce(true)
    tick(2)
    list.querySelector('button')!.focus()
    tick(2)
    list.querySelector('button')!.blur()
    tick(2, 2000)
    c.stepBy(1)
    tick(0, 3399); tick(1, 1)
    events.emit('motion:change', { reduced: true }); tick(1)
    events.emit('motion:change', { reduced: false }); tick(2)
    expect(vi.getTimerCount()).toBe(1)
    handle?.dispose?.()
    expect(vi.getTimerCount()).toBe(0)
    c.pauseAutoSpin(false)
    events.emit('motion:change', { reduced: false })
    tick(2)
  } finally {
    delete document.documentElement.dataset.mapOpen
    vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals()
  }
})

test('project section handles hover and missing triggers without losing selection', async () => {
  vi.useFakeTimers()
  const { list, handle, settle } = fixture()
  handle?.dispose?.()
  const section = document.createElement('section')
  section.id = 'projects'
  document.body.append(section)
  section.append(list)
  list.querySelectorAll('button').forEach(button => button.remove())
  const active = mountFixture()
  const c = getProjectCylinder(list)!
  try {
    section.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'pen' }))
    vi.advanceTimersByTime(3400)
    expect(c.getSelectedIndex()).toBe(0)
    list.querySelector('a')!.focus()
    const errors: unknown[] = []
    const report = (event: ErrorEvent) => { errors.push(event.error); event.preventDefault() }
    window.addEventListener('error', report)
    try {
      for (const key of ['ArrowRight', 'ArrowLeft']) list.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    } finally {
      window.removeEventListener('error', report)
    }
    expect(errors).toEqual([])
    expect(c.getSelectedIndex()).toBe(0)
    const done = vi.fn()
    c.rotateTo(1, { onSettled: done })
    events.emit('route:select', { islandId: 'about', source: 'map' })
    await settle()
    expect(done).not.toHaveBeenCalled()
    const animations = vi.spyOn(list, 'getAnimations')
    list.addEventListener('cylinder:selection-change', () => active?.cancel?.('route'), { once: true })
    c.rotateTo(2)
    expect(animations).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3400)
    expect(c.getSelectedIndex()).toBe(2)
  } finally {
    active?.dispose?.()
    vi.useRealTimers(); vi.unstubAllGlobals()
  }
})

test('the orbit keeps its cadence for API steps and stops listening after disposal', () => {
  vi.useFakeTimers()
  const { list, handle } = fixture()
  const c = getProjectCylinder(list)!
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  try {
    vi.advanceTimersByTime(3000)
    c.stepBy(1, 'api')
    vi.advanceTimersByTime(400)
    expect(c.getSelectedIndex()).toBe(2)
    handle?.dispose?.()
    const clear = vi.spyOn(window, 'clearInterval')
    stage.dispatchEvent(new Event('pointerenter'))
    events.emit('motion:change', { reduced: false })
    expect(clear).not.toHaveBeenCalled()
  } finally {
    vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals()
  }
})

test('a detached document supports manual rotation without a window timer', () => {
  const { list, handle } = fixture()
  handle?.dispose?.()
  const root = document.implementation.createHTMLDocument()
  root.body.append(list)
  const detached = mount({ key: 'project-cylinder', root, events })
  getProjectCylinder(list)!.stepBy(1)
  expect(getProjectCylinder(list)!.getSelectedIndex()).toBe(1)
  detached?.dispose?.()
  vi.unstubAllGlobals()
})
