// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountPosters } from '../../src/enhance/posters'
import { createVoyageEvents } from '../../src/enhance/registry'
import { inkPosition } from '../../src/motion/ink'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.replaceChildren() })

it('positions ink coordinates relative to the portrait frame', () => {
  expect(inkPosition({ clientX: 165, clientY: 102 }, { left: 120, top: 88 })).toEqual(['45px', '14px'])
})

it('mounts liquid cursor reveal on wanted posters with no Color portrait button', () => {
  document.body.innerHTML = `
    <article class="wanted-sheet">
      <h3>Guardian Life</h3>
      <div data-poster-portrait="guardian">
        <img src="/art/posters/guardian-sketch.svg" alt="">
        <img data-poster-reveal="guardian" src="/art/posters/guardian-color.svg" alt="">
      </div>
    </article>`
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const events = createVoyageEvents()
  const portrait = document.querySelector<HTMLElement>('[data-poster-portrait]')!
  const sheet = portrait.closest('.wanted-sheet')!
  vi.spyOn(portrait, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 50, 200, 100))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const dispose = mountPosters(document, events)

  // Zero "Color portrait" button injected
  expect(document.querySelectorAll('button')).toHaveLength(0)

  sheet.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 60, clientY: 30 }))
  expect(portrait.dataset.inkPointer).toBe('')
  expect(portrait.style.getPropertyValue('--ink-x')).toBe('30%')
  expect(portrait.style.getPropertyValue('--ink-y')).toBe('10%')

  sheet.dispatchEvent(new Event('pointerleave'))
  expect(portrait.dataset.inkPointer).toBeUndefined()

  dispose()
  expect(portrait.dataset.ink).toBeUndefined()
})
