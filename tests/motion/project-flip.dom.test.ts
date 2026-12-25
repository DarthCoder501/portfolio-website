// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { getProjectCylinder, mount as mountCylinder } from '../../src/enhance/project-cylinder'
import { getProjectFlip, mount } from '../../src/enhance/project-flip'

const names = ['TheOneRec', 'Rotation', 'JohnnyCheck']
const tick = async () => { await Promise.resolve(); await Promise.resolve() }
const click = (target: EventTarget) => target.dispatchEvent(new MouseEvent('click', { bubbles: true }))

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-map-open')
})

test('M07 Devil Fruit carousel opens the first project and supports toggling and rotating', async () => {
  vi.stubGlobal('CSS', { supports: (condition: string) => condition === 'rotate: calc(sin(0deg) * 1deg)' })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const cylinderCtx = { key: 'project-cylinder' as const, root: document, events }
  const flipCtx = { key: 'project-flip' as const, root: document, events }

  document.body.innerHTML = `<section><ol data-project-list>${names.map(name =>
    `<li>
      <button type="button" data-fruit-trigger="${name.toLowerCase()}"><span class="devil-fruit-3d"></span>${name}</button>
      <article data-project="${name.toLowerCase()}"><div class="project-front"><h3>${name}</h3></div><div class="project-back"><p>${name} fruit</p></div><p data-project-links><a href="#${name}">Repo</a></p></article>
    </li>`).join('')}</ol></section>`

  const list = document.querySelector('ol')!
  const queued: Array<() => void> = []
  list.getAnimations = () => [{ transitionProperty: '--cylinder-angle', finished: new Promise<void>(resolve => queued.push(resolve)) }] as unknown as Animation[]
  const settle = async () => { queued.splice(0).forEach(resolve => resolve()); await tick() }

  const cylinder = mountCylinder(cylinderCtx)
  const controller = getProjectCylinder(list)!
  const pause = vi.spyOn(controller, 'pauseAutoSpin')
  const rotate = vi.spyOn(controller, 'rotateTo')
  const parked = vi.spyOn(list.children[2], 'append')
  const observe = vi.spyOn(MutationObserver.prototype, 'observe')
  const flip = mount(flipCtx)
  expect(observe).not.toHaveBeenCalled()
  observe.mockRestore()
  expect(parked).not.toHaveBeenCalled()
  expect(pause).toHaveBeenLastCalledWith(true)
  expect(getProjectFlip(list)).toBeDefined()

  expect(document.querySelector('[data-cylinder-controls]')).toBeNull()
  const showcase = document.querySelector<HTMLElement>('.fruit-project-showcase')!
  expect(showcase.hidden).toBe(false)
  const focus = vi.spyOn(list.querySelector('button')!, 'focus')
  click(showcase.querySelector('.fruit-showcase-close')!)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(pause).toHaveBeenLastCalledWith(false)
  expect(showcase.hidden).toBe(true)

  // Clicking the active Devil Fruit opens its project showcase
  const trigger = (index: number) => list.children[index].querySelector<HTMLButtonElement>('[data-fruit-trigger]')!
  click(trigger(0))
  expect(showcase.hidden).toBe(false)
  expect(showcase.querySelector('h3')?.textContent).toBe('TheOneRec')
  expect(trigger(0).getAttribute('aria-expanded')).toBe('true')
  expect(showcase.querySelector('article')?.hasAttribute('inert')).toBe(false)

  // Clicking a side Devil Fruit rotates to it and reveals that project after settle
  click(trigger(1))
  expect(rotate).toHaveBeenCalledWith(1, { trigger: 'side', targetFace: 'back' })
  expect(pause).toHaveBeenCalledTimes(4)
  expect(trigger(1).querySelector('[data-fruit-spinning=true]')).toBeTruthy()
  expect(trigger(1).parentElement?.dataset.fruitExpanded).toBe('true')
  await settle()
  expect(showcase.hidden).toBe(false)
  expect(showcase.querySelector('h3')?.textContent).toBe('Rotation')
  expect(trigger(1).getAttribute('aria-expanded')).toBe('true')

  // Escape closes the open showcase back to the pure fruit carousel
  showcase.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  expect(showcase.hidden).toBe(true)
  expect(trigger(1).getAttribute('aria-expanded')).toBe('false')

  // Dispose restores all articles back into their list items
  click(trigger(1))
  expect(showcase.hidden).toBe(false)
  const previewArticle = showcase.querySelector('article')!
  flip?.dispose?.()
  expect(previewArticle.parentElement).toBe(list.children[1])
  expect(pause).toHaveBeenLastCalledWith(false)
  click(trigger(0))
  expect(rotate).toHaveBeenCalledTimes(1)
  cylinder?.dispose?.()
  expect(document.querySelector('.fruit-project-showcase')).toBeNull()
  expect(list.querySelectorAll('article[data-project]')).toHaveLength(3)
})

test('preview is modal, Escape respects the active layer, and selection survives a late mount', async () => {
  vi.stubGlobal('CSS', { supports: () => true })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const ctx = { key: 'project-flip' as const, root: document, events }
  expect(mount(ctx)).toBeUndefined()
  document.body.innerHTML = '<ol data-project-list></ol>'
  expect(mount(ctx)).toBeUndefined()
  document.body.innerHTML = `<section><ol data-project-list>${names.map(name =>
    `<li><button data-fruit-trigger><span class="devil-fruit-3d"></span></button>
      <article data-project><h3>${name}</h3><button data-preview><span>Preview</span></button><dialog></dialog></article></li>`).join('')}</ol></section>`
  const list = document.querySelector('ol')!
  list.getAnimations = () => []
  const flip = mount(ctx)!
  expect(getProjectFlip(list)).toBeUndefined()
  const cylinder = mountCylinder({ ...ctx, key: 'project-cylinder' })!
  const stage = document.querySelector<HTMLElement>('[data-cylinder-stage]')!
  const next = () => stage.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  next()
  await tick()
  expect(mount(ctx)).toBeUndefined()
  const showcase = document.querySelector<HTMLElement>('[data-fruit-showcase="open"]')!
  expect(showcase.querySelector('.fruit-showcase-body h3')?.textContent).toBe('Rotation')
  expect(list.getAttribute('data-project-flip')).toBe('')
  const close = showcase.querySelector<HTMLButtonElement>('.fruit-showcase-close')!
  expect([close.type, close.ariaLabel, close.querySelector('svg')?.getAttribute('aria-hidden')]).toEqual(['button', 'Close project card', 'true'])
  const dialog = showcase.querySelector('dialog')!
  dialog.showModal = vi.fn(() => { dialog.open = true })
  click(showcase.querySelector('h3')!)
  expect(dialog.showModal).not.toHaveBeenCalled()
  click(showcase.querySelector('[data-preview] span')!)
  expect(dialog.showModal).toHaveBeenCalledOnce()
  const escape = (target: Element, key = 'Escape', prevented = false) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    if (prevented) event.preventDefault()
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(escape(dialog)).toBe(false)
  dialog.open = false
  expect(escape(document.body)).toBe(false)
  expect(escape(close, 'Tab')).toBe(false)
  escape(close, 'Escape', true)
  document.documentElement.setAttribute('data-map-open', '')
  expect(escape(close)).toBe(false)
  const triggers = [...list.querySelectorAll<HTMLElement>('[data-fruit-trigger]')]
  click(triggers[2])
  expect(showcase.querySelector('h3')?.textContent).toBe('Rotation')
  document.documentElement.removeAttribute('data-map-open')
  next()
  expect(showcase.querySelector('h3')?.textContent).toBe('JohnnyCheck')
  const visibleArticle = showcase.querySelector('article')!
  expect(visibleArticle.hidden).toBe(false)
  expect(visibleArticle.hasAttribute('inert')).toBe(false)
  expect(visibleArticle.hasAttribute('aria-hidden')).toBe(false)
  expect(triggers[2].querySelector('[data-fruit-spinning=true]')).toBeTruthy()
  expect(escape(close)).toBe(true)
  expect(document.activeElement).toBe(triggers[2])
  expect(escape(triggers[2])).toBe(false)
  next()
  expect(showcase.dataset.fruitShowcase).toBe('closed')
  expect(triggers[0].querySelector('[data-fruit-spinning]')).toBeNull()
  list.style.setProperty('--project-flip-reduced', '1')
  click(triggers[0])
  expect(triggers[0].querySelector('[data-fruit-spinning]')).toBeNull()
  expect(showcase.querySelector('h3')?.textContent).toBe('TheOneRec')
  expect(list.querySelectorAll('[data-fruit-expanded=false]')).toHaveLength(2)
  expect(list.querySelectorAll('article[hidden][inert][aria-hidden=true]')).toHaveLength(2)
  flip.dispose?.()
  expect(list.querySelectorAll('[data-fruit-expanded], [hidden], [inert], [aria-hidden]')).toHaveLength(0)
  expect(list.hasAttribute('data-project-flip')).toBe(false)
  expect(getProjectFlip(list)).toBeUndefined()
  cylinder.dispose?.()
})

test('unmount before cylinder startup cancels observation and event subscriptions', async () => {
  vi.stubGlobal('CSS', { supports: () => true })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const unsubscribe = vi.fn()
  vi.spyOn(events, 'on').mockReturnValue(unsubscribe)
  document.body.innerHTML = `<section><ol data-project-list>${names.map(name =>
    `<li><button data-fruit-trigger></button><article data-project><h3>${name}</h3><dialog></dialog></article></li>`).join('')}</ol></section>`
  const list = document.querySelector('ol')!
  list.getAnimations = () => []
  const ctx = { key: 'project-flip' as const, root: document, events }
  mount(ctx)!.dispose?.()
  expect(unsubscribe).toHaveBeenCalledTimes(3)
  const cylinder = mountCylinder({ ...ctx, key: 'project-cylinder' })!
  await tick()
  expect(getProjectFlip(list)).toBeUndefined()
  const stage = document.querySelector('[data-cylinder-stage]')!
  stage.removeAttribute('data-cylinder-stage')
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
  const pending = mount(ctx)!
  expect(getProjectFlip(list)).toBeUndefined()
  stage.setAttribute('data-cylinder-stage', '')
  list.setAttribute('data-cylinder', 'ready')
  await tick()
  expect(getProjectFlip(list)).toBeDefined()
  expect(disconnect).toHaveBeenCalledOnce()
  disconnect.mockRestore()
  pending.dispose?.()
  cylinder.dispose?.()
})
