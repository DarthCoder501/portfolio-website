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
    `<li><article data-project><h3>${name}</h3><a href="#link">Link</a></article></li>`).join('')}</ol>`
  const list = document.querySelector('ol')!, finish: Array<() => void> = []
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
    expect(document.querySelector('button, [inert], [data-cylinder]')).toBeNull()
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
test('M05-2+ / M05-2− · rapid input, invalid targets, cancellation and disposal', async () => {
  const subscribe = events.on, subscriptions = vi.spyOn(events, 'on').mockImplementation((type, listener) => vi.fn(subscribe(type, listener)))
  const { handle, list, finish, settle } = fixture(), { rotateTo } = getProjectCylinder(list)!
  const [change, stale, latest] = [vi.fn(), vi.fn(), vi.fn()]
  list.parentElement!.addEventListener('cylinder:selection-change', change)
  const status = document.querySelector('[data-cylinder-controls=""] output[aria-live="polite"]')!
  const [previous, next] = document.querySelectorAll<HTMLButtonElement>('button[type=button]')
  expect([previous.textContent, next.textContent]).toEqual(['Previous project', 'Next project'])
  expect([list.closest('[data-cylinder-stage=""] > div > [data-cylinder=""]'), mountFixture()]).toEqual([list, undefined])
  expect(Array.from(list.children, el => (el as HTMLElement).style.getPropertyValue('--panel-angle'))).toEqual(['0deg', '120deg', '240deg'])
  const roles = () => Array.from(list.children, el => [el.getAttribute('data-cylinder-role'), el.firstElementChild?.hasAttribute('inert')])
  expect(roles()).toEqual([['active', false], ['side', true], ['side', true]])
  const focus = vi.spyOn(next, 'focus')
  list.querySelector('a')!.focus()
  for (const index of [-1, 99, NaN, 1.5, 3]) rotateTo(index, { onSettled: stale })
  expect([change.mock.calls.length, finish.length]).toEqual([0, 0])
  next.addEventListener('focus', () => rotateTo(2, { trigger: 'side', targetFace: 'back', onSettled: stale }), { once: true })
  rotateTo(1, { onSettled: stale })
  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
  for (let i = 0; i < 2; i++) next.click()
  expect(focus).toHaveBeenCalledTimes(1)
  expect([status.textContent, list.style.getPropertyValue('--cylinder-angle'), list.dataset.cylinderMoving, roles()])
    .toEqual(['Rotation · 2 of 3', '120deg', '', [['side', true], ['active', false], ['side', true]]])
  expect(change.mock.calls.map(([event]) => event.detail)).toEqual([
    { previousIndex: 0, nextIndex: 2, trigger: 'side', targetFace: 'back', transitionToken: 2 },
    { previousIndex: 2, nextIndex: 0, trigger: 'next', targetFace: 'front', transitionToken: 3 },
    { previousIndex: 0, nextIndex: 1, trigger: 'next', targetFace: 'front', transitionToken: 4 },
  ])
  rotateTo(1, { onSettled: latest })
  await settle()
  expect([stale.mock.calls.length, latest.mock.calls.length]).toEqual([0, 1])
  list.children[1].querySelector('a')!.focus()
  previous.click()
  expect(change.mock.lastCall?.[0].detail).toMatchObject({ nextIndex: 0, trigger: 'previous', targetFace: 'front' })
  rotateTo(2, { onSettled: stale })
  expect(change.mock.lastCall?.[0].detail.trigger).toBe('api')
  events.emit('visibility:change', { hidden: false })
  events.emit('island:change', { islandId: 'projects' })
  expect(list.hasAttribute('data-cylinder-moving')).toBe(true)
  events.emit('island:change', { islandId: 'about' })
  expect(list.hasAttribute('data-cylinder-moving')).toBe(false)
  rotateTo(0, { onSettled: stale })
  events.emit('visibility:change', { hidden: true })
  expect(list.dataset.cylinderMoving).toBeUndefined()
  list.addEventListener('cylinder:selection-change', () => events.emit('route:select', { islandId: 'projects', source: 'map' }), { once: true })
  const beforeRoute = finish.length
  rotateTo(2, { onSettled: stale })
  expect([finish.length, list.dataset.cylinderMoving]).toEqual([beforeRoute, undefined])
  list.children[2].querySelector('a')!.focus()
  next.addEventListener('focus', () => handle?.dispose?.(), { once: true })
  rotateTo(0, { onSettled: stale })
  for (const { value: off } of subscriptions.mock.results) expect(off).toHaveBeenCalledTimes(1)
  subscriptions.mockRestore()
  next.click()
  rotateTo(2, { onSettled: stale })
  await settle()
  expect([stale.mock.calls.length, change.mock.calls.length]).toEqual([0, 7])
  expect(document.querySelector('button, [inert], [data-cylinder-role], [data-cylinder], [data-cylinder-stage]')).toBeNull()
  expect([list.parentElement, getProjectCylinder(list)]).toEqual([document.body, undefined])
  expect([list, ...list.children].map(el => el.getAttribute('style'))).toEqual(['', '', '', ''])
})
test('M05-1− · preference changes settle once, and cold reduced mode skips transitions', async () => {
  const { handle, list, settle } = fixture(), settled = vi.fn()
  getProjectCylinder(list)!.rotateTo(2, { onSettled: settled })
  events.emit('motion:change', { reduced: false })
  await Promise.resolve()
  expect(settled).not.toHaveBeenCalled()
  events.emit('motion:change', { reduced: true })
  await Promise.resolve()
  expect([settled.mock.calls.length, list.hasAttribute('data-cylinder-moving')]).toEqual([1, false])
  await settle()
  expect(settled).toHaveBeenCalledTimes(1)
  handle?.dispose?.()
  const cold = fixture(3, true, true), moving = vi.fn()
  cold.list.addEventListener('cylinder:selection-change', () => moving(cold.list.dataset.cylinderMoving))
  getProjectCylinder(cold.list)!.rotateTo(2, { onSettled: settled })
  expect([cold.finish.length, settled.mock.calls.length]).toEqual([0, 2])
  expect(() => getProjectCylinder(cold.list)!.rotateTo(1)).not.toThrow()
  expect(moving.mock.calls).toEqual([[undefined], [undefined]])
  cold.handle?.dispose?.()
  vi.unstubAllGlobals()
})
