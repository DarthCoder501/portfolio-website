import type { VoyageEventBus } from './registry'
import { inkPosition } from '../motion/ink'
import { getReducedMotionQuery } from '../motion/preferences'
import '../styles/ink.css'

function clearPointer(portrait: HTMLElement) {
  delete portrait.dataset.inkPointer
  portrait.style.removeProperty('--ink-x')
  portrait.style.removeProperty('--ink-y')
}

export function mountPosters(root: Document, events: VoyageEventBus) {
  const preference = matchMedia(getReducedMotionQuery())
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const portraits = new Map<HTMLElement, HTMLButtonElement>()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) clearPointer(entry.target as HTMLElement)
    }
  })
  for (const portrait of root.querySelectorAll<HTMLElement>('[data-poster-portrait]')) {
    const sketch = portrait.querySelector<HTMLImageElement>('img:not([data-poster-reveal])')
    const color = portrait.querySelector<HTMLImageElement>('img[data-poster-reveal]')
    const heading = portrait.closest('article')?.querySelector('h3')
    if (!sketch || !color || !heading) continue
    const toggle = root.createElement('button')
    toggle.type = 'button'
    toggle.className = 'ink-toggle'
    toggle.textContent = 'Color portrait'
    toggle.setAttribute('aria-label', `Color portrait · ${heading.textContent}`)
    portrait.after(toggle)
    portraits.set(portrait, toggle)
    const showColor = (pressed: boolean) => {
      toggle.ariaPressed = String(pressed)
      if (toggle.hidden) delete portrait.dataset.ink
      else portrait.dataset.ink = pressed ? 'color' : 'sketch'
    }
    const syncArt = () => {
      toggle.hidden = !sketch.naturalWidth || !color.naturalWidth
      clearPointer(portrait)
      showColor(!toggle.hidden && toggle.ariaPressed === 'true')
    }
    for (const layer of [sketch, color]) {
      layer.addEventListener('load', syncArt, options)
      layer.addEventListener('error', syncArt, options)
    }
    syncArt()
    toggle.addEventListener('click', () => showColor(toggle.ariaPressed !== 'true'), options)
    portrait.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || preference.matches || portrait.dataset.ink !== 'sketch') return
      const [x, y] = inkPosition(event, color.getBoundingClientRect())
      portrait.style.setProperty('--ink-x', x)
      portrait.style.setProperty('--ink-y', y)
      portrait.dataset.inkPointer = ''
    }, options)
    portrait.addEventListener('pointerleave', () => clearPointer(portrait), options)
    observer.observe(portrait)
  }

  const settle = () => { for (const portrait of portraits.keys()) clearPointer(portrait) }
  const release = [
    events.on('motion:change', settle),
    events.on('visibility:change', settle),
    events.on('route:select', settle),
    events.on('effect:cancel', ({ cause }) => { if (cause === 'dispose') dispose(); else settle() }),
  ]
  const onPose = (event: Event) => {
    if (event.type === 'keydown' && (event as KeyboardEvent).key !== 'Enter' && (event as KeyboardEvent).key !== ' ') return
    if ((event.target as Element).closest('.log-pose')) settle()
  }
  root.addEventListener('click', onPose, { ...options, capture: true })
  root.addEventListener('keydown', onPose, { ...options, capture: true })

  function dispose() {
    settle()
    observer.disconnect()
    listeners.abort()
    for (const off of release) off()
    for (const [portrait, toggle] of portraits) {
      delete portrait.dataset.ink
      toggle.remove()
    }
  }
  return dispose
}
