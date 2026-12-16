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
  for (const selector of ['h3', 'article']) {
    list.querySelector(selector)!.remove()
    expect(mountFixture()).toBeUndefined()
  }
  vi.stubGlobal('CSS', undefined)
  expect(mountFixture()).toBeUndefined()
})

test('M05-2+ / M05-2− · 3D Devil Fruit carousel omits toolbar buttons, rotates cleanly and disposes', async () => {
  const { handle, list, settle } = fixture()
  const cylinder = getProjectCylinder(list)!
  const change = vi.fn()
  list.parentElement!.addEventListener('cylinder:selection-change', change)

  // No Previous / 1 of 3 / Next toolbar buttons exist
  expect(document.querySelector('[data-cylinder-controls]')).toBeNull()
  expect([...document.querySelectorAll('button')].every(btn => btn.hasAttribute('data-fruit-trigger'))).toBe(true)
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
      constructor(cb: IntersectionObserverCallback) { callback = cb }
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
    vi.advanceTimersByTime(4000)
    expect(cylinder.getSelectedIndex()).toBe(0)

    callback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(stage.dataset.cylinderOffscreen).toBeUndefined()
    vi.advanceTimersByTime(3500)
    expect(cylinder.getSelectedIndex()).toBe(1)

    handle?.dispose?.()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(stage.dataset.cylinderOffscreen).toBeUndefined()
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
