// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mount as mountCylinder } from '../../src/enhance/project-cylinder'
import { mount as mountFlip } from '../../src/enhance/project-flip'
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
