// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { createVoyageEvents } from '../../src/enhance/registry'
import { mount as mountCylinder } from '../../src/enhance/project-cylinder'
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
  const flip = mount(flipCtx)
  expect(getProjectFlip(list)).toBeDefined()

  expect(document.querySelector('[data-cylinder-controls]')).toBeNull()
  const showcase = document.querySelector<HTMLElement>('.fruit-project-showcase')!
  expect(showcase.hidden).toBe(false)
  click(showcase.querySelector('.fruit-showcase-close')!)
  expect(showcase.hidden).toBe(true)

  // Clicking the active Devil Fruit opens its project showcase
  const trigger = (index: number) => list.children[index].querySelector<HTMLButtonElement>('[data-fruit-trigger]')!
  click(trigger(0))
  expect(showcase.hidden).toBe(false)
  expect(showcase.querySelector('h3')?.textContent).toBe('TheOneRec')
  expect(trigger(0).getAttribute('aria-expanded')).toBe('true')

  // Clicking a side Devil Fruit rotates to it and reveals that project after settle
  click(trigger(1))
  await settle()
  expect(showcase.hidden).toBe(false)
  expect(showcase.querySelector('h3')?.textContent).toBe('Rotation')
  expect(trigger(1).getAttribute('aria-expanded')).toBe('true')

  // Escape closes the open showcase back to the pure fruit carousel
  showcase.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  expect(showcase.hidden).toBe(true)
  expect(trigger(1).getAttribute('aria-expanded')).toBe('false')

  // Dispose restores all articles back into their list items
  flip?.dispose?.()
  cylinder?.dispose?.()
  expect(document.querySelector('.fruit-project-showcase')).toBeNull()
  expect(list.querySelectorAll('article[data-project]')).toHaveLength(3)
})
