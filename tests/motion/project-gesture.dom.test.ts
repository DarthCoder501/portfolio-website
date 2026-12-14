// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mount as mountCylinder } from '../../src/enhance/project-cylinder'
import { mount as mountFlip } from '../../src/enhance/project-flip'
import { mount } from '../../src/enhance/project-gesture'
import type { ProjectSelectionChange } from '../../src/motion/project-selection'

const names = ['TheOneRec', 'Rotation', 'JohnnyCheck'], tick = async () => { await Promise.resolve(); await Promise.resolve() }
afterEach(() => { vi.unstubAllGlobals(); document.documentElement.removeAttribute('data-map-open') })

function setup(gestureFirst = false) {
  vi.stubGlobal('CSS', { supports: (condition: string) => condition === 'rotate: calc(sin(0deg) * 1deg)' })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  document.body.innerHTML = `<div id="outside"></div><section><ol data-project-list>${names.map(name =>
    `<li><article class="project-front" data-project><h3>${name}</h3><a href="#${name}">Try</a></article><div class="project-back"><p>${name} fruit</p></div></li>`).join('')}</ol></section>`
  const list = document.querySelector('ol')!, events = createVoyageEvents(), unsubs: Array<ReturnType<typeof vi.fn>> = []
  const origOn = events.on.bind(events)
  events.on = ((type, fn) => { const off = vi.fn(origOn(type, fn)); unsubs.push(off); return off }) as typeof events.on
  list.getAnimations = () => []
  const ctx = (key: 'project-cylinder' | 'project-flip' | 'project-gesture') => ({ key, root: document, events })
  const early = gestureFirst ? mount(ctx('project-gesture')) : undefined, gestureUnsubs = [...unsubs]
  const cylinder = mountCylinder(ctx('project-cylinder')), flip = mountFlip(ctx('project-flip'))
  const handle = gestureFirst ? early : mount(ctx('project-gesture')), stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  const heading = (i: number) => list.children[i].querySelector('h3')!, status = () => document.querySelector('output')!.textContent
  const label = () => [...document.querySelectorAll<HTMLButtonElement>('[data-cylinder-controls] button')].find(b => !b.hidden && b.getAttribute('aria-label'))!.getAttribute('aria-label')
  const prevented: boolean[] = [], details: ProjectSelectionChange[] = []
  list.addEventListener('cylinder:selection-change', e => details.push((e as CustomEvent<ProjectSelectionChange>).detail))
  const fire = (type: string, id: number, x: number, y: number, target: Element = heading(0), pointerType = 'touch') => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: x, clientY: y })
    target.dispatchEvent(event); prevented.push(event.defaultPrevented)
  }
  const swipe = (dx: number, dy: number, target?: Element, pointerType?: string, endTarget?: Element) => {
    fire('pointerdown', 1, 200, 200, target, pointerType)
    for (const part of [0.25, 0.5, 0.75, 1]) fire('pointermove', 1, 200 + dx * part, 200 + dy * part, endTarget ?? target, pointerType)
    fire('pointerup', 1, 200 + dx, 200 + dy, endTarget ?? target, pointerType)
  }
  return { list, stage, events, gestureUnsubs, ctx, handle, cylinder, flip, heading, status, label, fire, swipe, prevented, details, outside: document.getElementById('outside')! }
}

test('M08-1+ · swipes advance one face-up project with wrap, one announcement and suppressed trailing flip', async () => {
  const t = setup(), announcements: string[] = []
  expect(t.stage.style.touchAction).toBe('pan-y')
  new MutationObserver(records => records.forEach(() => announcements.push(t.status()!))).observe(t.stage.previousElementSibling!, { childList: true, characterData: true, subtree: true })
  t.heading(0).dispatchEvent(new MouseEvent('click', { bubbles: true }))
  t.swipe(-120, 6); await tick()
  expect([t.status(), announcements, t.label(), t.details.at(-1)?.trigger, t.details.at(-1)?.targetFace])
    .toEqual(['Rotation · 2 of 3', ['Rotation · 2 of 3'], 'Flip to Devil Fruit card for Rotation', 'swipe', 'front'])
  t.heading(1).dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(t.label()).toBe('Flip to Devil Fruit card for Rotation')
  t.heading(1).dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(t.label()).toBe('Show overview for Rotation')
  t.swipe(-120, 0, t.heading(1), 'touch', t.outside); expect([t.status(), t.label()]).toEqual(['JohnnyCheck · 3 of 3', 'Flip to Devil Fruit card for JohnnyCheck'])
  t.swipe(-120, 0); expect(t.status()).toBe('TheOneRec · 1 of 3')
  t.swipe(120, 0); expect(t.status()).toBe('JohnnyCheck · 3 of 3')
  expect(t.prevented.some(Boolean)).toBe(false); t.handle?.dispose?.()
})

test('M08-1− · vertical lock, diagonal, jitter, cancel, multi-touch, links, mouse, outside and open map do nothing', () => {
  const t = setup(), unchanged = () => expect([t.status(), t.label()]).toEqual(['TheOneRec · 1 of 3', 'Flip to Devil Fruit card for TheOneRec'])
  for (const [dx, dy, target, type] of [[8, 140], [-70, 120], [-6, 0], [-150, 0, undefined, 'mouse'], [-150, 0, t.list.children[0].querySelector('a')!], [-150, 0, t.outside]] as Array<[number, number, Element?, string?]>) t.swipe(dx, dy, target, type)
  document.documentElement.setAttribute('data-map-open', ''); t.swipe(-150, 0); document.documentElement.removeAttribute('data-map-open')
  t.fire('pointerdown', 1, 200, 200); t.fire('pointermove', 1, 200, 225); t.fire('pointermove', 1, 50, 225); t.fire('pointerup', 1, 50, 225); unchanged()
  t.swipe(5, 3); t.heading(0).dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(t.label()).toBe('Show overview for TheOneRec')
  t.heading(0).dispatchEvent(new MouseEvent('click', { bubbles: true })); unchanged()
  t.fire('pointerdown', 1, 200, 200); t.fire('pointermove', 1, 100, 200); t.fire('pointercancel', 1, 100, 200); t.fire('pointerup', 1, 20, 200); unchanged()
  t.fire('pointerdown', 1, 200, 200); t.fire('pointerdown', 2, 260, 200, t.outside); t.fire('pointermove', 1, 80, 200); t.fire('pointerup', 1, 40, 200); t.fire('pointerup', 2, 340, 200); unchanged()
  t.fire('pointerdown', 1, 200, 200, t.list.children[0].querySelector('a')!); t.fire('pointerdown', 2, 200, 200); t.fire('pointermove', 2, 50, 200); t.fire('pointerup', 2, 50, 200); t.fire('pointerup', 1, 50, 200); unchanged()
  expect(t.prevented.some(Boolean)).toBe(false); t.swipe(-150, 0); expect(t.status()).toBe('Rotation · 2 of 3'); t.handle?.dispose?.()
})

test('M08 adapter · missing/unattached stage, late mount, events, detach-reset and full disposal', async () => {
  document.body.innerHTML = ''; expect(mount({ key: 'project-gesture', root: document, events: createVoyageEvents() })).toBeUndefined()
  document.body.innerHTML = '<div data-cylinder-stage><ol data-project-list></ol></div>'
  const orphan = mount({ key: 'project-gesture', root: document, events: createVoyageEvents() })
  expect(document.querySelector<HTMLElement>('[data-cylinder-stage]')!.style.touchAction).toBe(''); orphan?.dispose?.()
  const t = setup(true); await tick(); t.list.setAttribute('data-cylinder', '1'); await tick()
  for (const [type, detail] of [['route:select', { islandId: 'projects', source: 'map' }], ['island:change', { islandId: 'about' }], ['visibility:change', { hidden: true }], ['motion:change', { reduced: true }]] as const) {
    t.fire('pointerdown', 1, 200, 200); t.events.emit(type, detail as never); t.fire('pointerup', 1, 80, 200); expect(t.status()).toBe('TheOneRec · 1 of 3')
  }
  t.fire('pointerdown', 1, 200, 200); t.handle?.cancel?.('route'); t.fire('pointerup', 1, 80, 200); expect(t.status()).toBe('TheOneRec · 1 of 3')
  t.flip?.dispose?.(); t.fire('pointerdown', 1, 200, 200); t.cylinder?.dispose?.(); await tick(); expect(t.stage.style.touchAction).toBe('')
  const cyl2 = mountCylinder(t.ctx('project-cylinder')); await tick()
  t.fire('pointerdown', 2, 200, 200); t.fire('pointerup', 2, 80, 200); expect(t.status()).toBe('Rotation · 2 of 3')
  t.list.querySelectorAll('[data-cylinder-role]').forEach(p => p.removeAttribute('data-cylinder-role')); t.swipe(-100, 0); expect(t.status()).toBe('Rotation · 2 of 3')
  const stage2 = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  t.handle?.dispose?.(); expect(stage2.style.touchAction).toBe(''); expect(t.gestureUnsubs.every(fn => fn.mock.calls.length === 1)).toBe(true)
  t.list.children[1].setAttribute('data-cylinder-role', 'active'); t.swipe(-100, 0); expect(t.status()).toBe('Rotation · 2 of 3')
  t.list.removeAttribute('data-cylinder'); t.list.setAttribute('data-cylinder', ''); await tick(); expect(stage2.style.touchAction).toBe('')
  cyl2?.dispose?.()
})
