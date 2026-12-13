// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { getProjectCylinder, mount as mountCylinder } from '../../src/enhance/project-cylinder'
import { getProjectFlip, mount } from '../../src/enhance/project-flip'

const names = ['TheOneRec', 'Rotation', 'JohnnyCheck']
const tick = async () => { await Promise.resolve(); await Promise.resolve() }
const click = (target: EventTarget) => target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
const key = (target: EventTarget, name: string, prevent = false) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  if (prevent) event.preventDefault()
  target.dispatchEvent(event)
  return event
}
test('M07 adapter mounts, flips, cancels and disposes', async () => {
  vi.stubGlobal('CSS', { supports: (condition: string) => condition === 'rotate: calc(sin(0deg) * 1deg)' })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const flipCtx = { key: 'project-flip' as const, root: document, events }
  const cylinderCtx = { key: 'project-cylinder' as const, root: document, events }
  const realHas = document.documentElement.hasAttribute.bind(document.documentElement)
  const mapReads = (open: boolean) => { document.documentElement.hasAttribute = name => name === 'data-map-open' ? open : realHas(name) }
  document.body.innerHTML = ''
  expect(mount(flipCtx)).toBeUndefined()
  document.body.innerHTML = '<ol data-project-list></ol>'
  expect(mount(flipCtx)).toBeUndefined()
  const markup = `<section><ol data-project-list>${names.map(name =>
    `<li><article class="project-front" data-project><h3>${name}</h3><a href="#${name}">Try</a><button type="button">Inner</button></article><div class="project-back"><p>${name} fruit</p></div></li>`).join('')}</ol></section>`
  document.body.innerHTML = markup
  const bareList = document.querySelector('ol')!
  const queued: Array<() => void> = []
  bareList.getAnimations = () => [{ transitionProperty: '--cylinder-angle', finished: new Promise<void>(resolve => queued.push(resolve)) }] as unknown as Animation[]
  const cylinder = mountCylinder(cylinderCtx)
  document.querySelector('[data-cylinder-controls]')!.remove()
  const bare = mount(flipCtx)
  expect(getProjectFlip(bareList)).toBeUndefined()
  bare?.dispose?.()
  cylinder?.dispose?.()
  document.body.innerHTML = markup
  const list = document.querySelector('ol')!
  list.getAnimations = bareList.getAnimations
  const panel = (index: number) => list.children[index] as HTMLElement
  const heading = (index: number) => panel(index).querySelector('h3')!
  const button = (text: string) => [...document.querySelectorAll('button')].find(item => item.textContent === text) as HTMLButtonElement
  const visible = () => [button('Flip to Devil Fruit card'), button('Show overview')].find(item => item && !item.hidden)!
  const settle = async () => { queued.splice(0).forEach(resolve => resolve()); await tick() }
  const faces = (index: number, active: boolean, shown: 'front' | 'back') => {
    for (const name of ['front', 'back'] as const) {
      const face = panel(index).querySelector<HTMLElement>(`.project-${name}`)!
      const hidden = !active || name !== shown
      expect([face.getAttribute('aria-hidden'), face.inert, panel(index).querySelector('[data-project-turn]')!.getAttribute('data-project-turn')]).toEqual([String(hidden), hidden, active ? shown : 'front'])
    }
  }
  const stage = mountCylinder(cylinderCtx)
  panel(0).dataset.cylinderRole = 'side'
  panel(2).dataset.cylinderRole = 'active'
  const subscribe = events.on
  const subscriptions = vi.spyOn(events, 'on').mockImplementation((type, listener) => vi.fn(subscribe(type, listener)))
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  const handle = mount(flipCtx)
  expect(subscriptions).toHaveBeenCalledTimes(4)
  expect(mount(flipCtx)).toBeUndefined()
  expect(document.querySelectorAll('[data-cylinder-controls] button')).toHaveLength(4)
  expect(list.getAttribute('data-project-flip')).toBe('')
  expect(button('Flip to Devil Fruit card').type).toBe('button')
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for JohnnyCheck')
  expect(button('Show overview').hidden).toBe(true)
  expect(button('Show overview').getAttribute('aria-label')).toBe('Show overview for JohnnyCheck')
  expect(panel(2).querySelector('[data-project-turn="front"] .project-front')).toBeTruthy()
  faces(0, false, 'front')
  faces(1, false, 'front')
  faces(2, true, 'front')
  focus.mockClear()
  click(heading(2))
  expect(focus).toHaveBeenCalledWith({ preventScroll: false })
  expect(visible().textContent).toBe('Show overview')
  const escaped = key(panel(2).querySelector('a')!, 'Escape')
  expect([escaped.defaultPrevented, visible().textContent]).toEqual([true, 'Flip to Devil Fruit card'])
  click(heading(2))
  key(document.body, 'Escape')
  key(panel(2), 'Enter')
  key(panel(2), 'Escape', true)
  expect(visible().textContent).toBe('Show overview')
  mapReads(true)
  key(panel(2), 'Escape')
  click(heading(2))
  expect(visible().textContent).toBe('Show overview')
  document.documentElement.hasAttribute = realHas
  click(button('Show overview'))
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for JohnnyCheck')
  click(heading(2))
  list.dispatchEvent(new CustomEvent('cylinder:selection-change', { bubbles: true, detail: { nextIndex: 2, trigger: 'next' } }))
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for JohnnyCheck')
  button('Flip to Devil Fruit card').focus()
  focus.mockClear()
  list.dispatchEvent(new CustomEvent('cylinder:selection-change', { bubbles: true, detail: { nextIndex: 0, trigger: 'next' } }))
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for TheOneRec')
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  const details: Array<{ trigger?: string, targetFace?: string }> = []
  list.addEventListener('cylinder:selection-change', event => details.push((event as CustomEvent).detail))
  focus.mockClear()
  click(heading(1))
  expect(details.at(-1)).toMatchObject({ trigger: 'side', targetFace: 'back' })
  expect(list.getAttribute('data-project-flip')).toBe('1')
  expect(focus).toHaveBeenCalledWith({ preventScroll: false })
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for Rotation')
  await settle()
  expect(visible().getAttribute('aria-label')).toBe('Show overview for Rotation')
  click(button('Show overview'))
  click(panel(1).querySelector('a')!)
  click(panel(1).querySelector('button')!)
  click(list)
  expect(visible().textContent).toBe('Flip to Devil Fruit card')
  getProjectFlip(list)!.suppressNextClick()
  click(heading(1))
  click(heading(1))
  expect(visible().textContent).toBe('Show overview')
  click(button('Show overview'))
  getProjectFlip(list)!.suppressNextClick()
  list.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  click(heading(1))
  expect(visible().textContent).toBe('Show overview')
  click(button('Show overview'))
  const captured: Array<(() => void) | undefined> = []
  getProjectCylinder(list)!.rotateTo = (_index, options) => { captured.push(options?.onSettled) }
  const arm = (index: number) => {
    click(heading(index))
    expect(visible().getAttribute('aria-label')).toBe(`Flip to Devil Fruit card for ${names[index]}`)
  }
  const released = async () => { captured.pop()?.(); await tick(); expect(visible().textContent).toBe('Flip to Devil Fruit card') }
  arm(0)
  list.setAttribute('data-cylinder', 'spin')
  await tick()
  captured.pop()?.()
  await tick()
  expect(visible().getAttribute('aria-label')).toBe('Show overview for TheOneRec')
  click(button('Show overview'))
  arm(1)
  click(heading(1))
  expect(visible().textContent).toBe('Flip to Devil Fruit card')
  captured.pop()?.()
  await tick()
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for Rotation')
  arm(0)
  button('Flip to Devil Fruit card').focus()
  focus.mockClear()
  key(panel(1), 'Escape')
  captured.pop()?.()
  await tick()
  expect(focus).not.toHaveBeenCalled()
  expect(visible().textContent).toBe('Flip to Devil Fruit card')
  arm(2)
  getProjectFlip(list)!.suppressNextClick()
  captured.pop()?.()
  await tick()
  expect(visible().getAttribute('aria-label')).toBe('Flip to Devil Fruit card for JohnnyCheck')
  list.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  arm(1)
  key(panel(1), 'Escape')
  await released()
  arm(2)
  list.style.setProperty('--project-flip-reduced', '1')
  await released()
  list.style.removeProperty('--project-flip-reduced')
  arm(0)
  mapReads(true)
  await released()
  document.documentElement.hasAttribute = realHas
  arm(1)
  events.emit('route:select', { islandId: 'projects', source: 'map' })
  await released()
  arm(2)
  events.emit('island:change', { islandId: 'about' })
  await released()
  arm(0)
  events.emit('visibility:change', { hidden: true })
  await released()
  arm(1)
  events.emit('motion:change', { reduced: true })
  await released()
  arm(2)
  events.emit('island:change', { islandId: 'projects' })
  events.emit('visibility:change', { hidden: false })
  captured.pop()?.()
  await tick()
  expect(visible().getAttribute('aria-label')).toBe('Show overview for JohnnyCheck')
  click(button('Show overview'))
  list.style.setProperty('--project-flip-reduced', '1')
  click(heading(0))
  expect(visible().getAttribute('aria-label')).toBe('Show overview for TheOneRec')
  list.style.removeProperty('--project-flip-reduced')
  click(button('Show overview'))
  arm(1)
  document.documentElement.setAttribute('data-map-open', '')
  mapReads(false)
  await tick()
  await released()
  document.documentElement.hasAttribute = realHas
  document.documentElement.removeAttribute('data-map-open')
  arm(0)
  button('Flip to Devil Fruit card').focus()
  focus.mockClear()
  handle?.dispose?.()
  captured.pop()?.()
  await tick()
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(document.activeElement?.textContent).toBe('Previous project')
  for (const call of subscriptions.mock.results) expect(call.value).toHaveBeenCalledTimes(1)
  await settle()
  expect(list.hasAttribute('data-project-flip')).toBe(false)
  expect(getProjectFlip(list)).toBeUndefined()
  expect(panel(0).querySelector('[data-project-turn]')).toBeNull()
  expect(panel(0).querySelector('.project-front')!.hasAttribute('aria-hidden')).toBe(false)
  expect(panel(0).querySelector<HTMLElement>('.project-front')!.inert).toBe(false)
  expect(button('Flip to Devil Fruit card')).toBeUndefined()
  click(heading(0))
  key(panel(0), 'Escape')
  document.documentElement.removeAttribute('data-map-open')
  document.documentElement.setAttribute('data-map-open', '')
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(list.hasAttribute('data-project-flip')).toBe(false)
  expect(panel(0).querySelector('.project-front')!.hasAttribute('aria-hidden')).toBe(false)
  const outside = document.createElement('button')
  document.body.append(outside)
  outside.focus()
  const again = mount(flipCtx)
  again?.dispose?.()
  expect(document.activeElement).toBe(outside)
  const quiet = mount(flipCtx)
  const marker = document.createElement('span')
  marker.tabIndex = 0
  document.querySelector('[data-cylinder-controls] div')!.append(marker)
  document.querySelectorAll('button').forEach(item => item.remove())
  marker.focus()
  expect(() => quiet?.dispose?.()).not.toThrow()
  stage?.dispose?.()
  const waiting = mount(flipCtx)
  expect(button('Flip to Devil Fruit card')).toBeUndefined()
  const revived = mountCylinder(cylinderCtx)
  await tick()
  expect(button('Flip to Devil Fruit card').hidden).toBe(false)
  waiting?.dispose?.()
  revived?.dispose?.()
  vi.unstubAllGlobals()
})
