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
  const list = document.querySelector('ol')!
  const finish: Array<() => void> = []
  list.getAnimations = () => [{ transitionProperty: 'opacity', finished: new Promise(() => {}) } as unknown as Animation, { transitionProperty: '--cylinder-angle',
    finished: new Promise<void>(resolve => finish.push(resolve)) } as unknown as Animation]
  return { handle: mountFixture(), list, finish }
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
    expect(handle).toBeUndefined()
    expect(list.children).toHaveLength(count)
    expect(document.querySelector('button, [inert], [data-cylinder]')).toBeNull()
  }
  document.body.innerHTML = ''
  expect(mountFixture()).toBeUndefined()
  const { handle, list } = fixture()
  handle?.dispose?.()
  list.querySelector('h3')!.remove()
  expect(mountFixture()).toBeUndefined()
})
test('M05-2+ / M05-2− · rapid input, invalid targets, cancellation and disposal', async () => {
  const { handle, list, finish } = fixture()
  const { rotateTo } = getProjectCylinder(list)!
  const [change, stale, latest] = [vi.fn(), vi.fn(), vi.fn()]
  list.parentElement!.addEventListener('cylinder:selection-change', change)
  const status = document.querySelector('[data-cylinder-controls=""] output[aria-live="polite"]')!
  const previous = document.querySelector<HTMLButtonElement>('button[type="button"][aria-label="Previous project"]')!
  expect(list.closest('[data-cylinder-stage=""] > div > [data-cylinder=""]')).toBe(list)
  expect(mountFixture()).toBeUndefined()
  expect(Array.from(list.children, el => (el as HTMLElement).style.getPropertyValue('--panel-angle'))).toEqual(['0deg', '120deg', '240deg'])
  expect(status.textContent).toBe('TheOneRec · 1 of 3')
  expect(Array.from(list.children, el => [el.getAttribute('data-cylinder-role'), el.firstElementChild?.hasAttribute('inert')]))
    .toEqual([['active', false], ['side', true], ['side', true]])
  list.querySelector('a')!.focus()
  for (const index of [-1, 99, NaN, 1.5, 3]) rotateTo(index, { onSettled: stale })
  expect([change.mock.calls.length, finish.length]).toEqual([0, 0])
  rotateTo(2, { trigger: 'side', targetFace: 'back', onSettled: stale })
  const next = document.querySelector<HTMLButtonElement>('[aria-label="Next project"]')!
  for (let i = 0; i < 2; i++) next.click()
  expect(document.activeElement).toBe(next)
  expect(status.textContent).toBe('Rotation · 2 of 3')
  expect(list.style.getPropertyValue('--cylinder-angle')).toBe('120deg')
  expect(list.getAttribute('data-cylinder-moving')).toBe('')
  expect(change.mock.calls.map(([event]) => event.detail)).toEqual([
    { previousIndex: 0, nextIndex: 2, trigger: 'side', targetFace: 'back', transitionToken: 1 },
    { previousIndex: 2, nextIndex: 0, trigger: 'next', targetFace: 'front', transitionToken: 2 },
    { previousIndex: 0, nextIndex: 1, trigger: 'next', targetFace: 'front', transitionToken: 3 },
  ])
  rotateTo(1, { onSettled: latest })
  finish.forEach(resolve => resolve())
  await Promise.resolve()
  expect([stale.mock.calls.length, latest.mock.calls.length]).toEqual([0, 1])
  previous.click()
  expect(change.mock.lastCall?.[0].detail).toMatchObject({ nextIndex: 0, trigger: 'previous', targetFace: 'front' })
  rotateTo(2, { onSettled: stale })
  events.emit('visibility:change', { hidden: false })
  events.emit('island:change', { islandId: 'projects' })
  expect(list.hasAttribute('data-cylinder-moving')).toBe(true)
  events.emit('island:change', { islandId: 'about' })
  expect(list.hasAttribute('data-cylinder-moving')).toBe(false)
  rotateTo(0, { onSettled: stale })
  events.emit('visibility:change', { hidden: true })
  expect(list.hasAttribute('data-cylinder-moving')).toBe(false)
  handle?.dispose?.()
  next.click()
  rotateTo(2, { onSettled: stale })
  finish.forEach(resolve => resolve())
  await Promise.resolve()
  expect([stale.mock.calls.length, change.mock.calls.length]).toEqual([0, 6])
  expect(getProjectCylinder(list)).toBeUndefined()
  expect(document.querySelector('button, [inert], [data-cylinder-role], [data-cylinder], [data-cylinder-stage]')).toBeNull()
  expect(list.getAttribute('style')).toBe('')
  expect(list.parentElement).toBe(document.body)
  expect(Array.from(list.children, el => el.getAttribute('style'))).toEqual(['', '', ''])
})
test('M05-1− · preference changes settle once, and cold reduced mode skips transitions', async () => {
  const { handle, list, finish } = fixture()
  const settled = vi.fn()
  getProjectCylinder(list)!.rotateTo(2, { onSettled: settled })
  events.emit('motion:change', { reduced: false })
  expect(settled).not.toHaveBeenCalled()
  events.emit('motion:change', { reduced: true })
  await Promise.resolve()
  expect([settled.mock.calls.length, list.hasAttribute('data-cylinder-moving')]).toEqual([1, false])
  finish.forEach(resolve => resolve())
  await Promise.resolve()
  expect(settled).toHaveBeenCalledTimes(1)
  handle?.dispose?.()
  const cold = fixture(3, true, true)
  getProjectCylinder(cold.list)!.rotateTo(2, { onSettled: settled })
  expect([cold.finish.length, cold.list.hasAttribute('data-cylinder-moving'), settled.mock.calls.length]).toEqual([0, false, 2])
  cold.handle?.dispose?.()
  vi.unstubAllGlobals()
})
