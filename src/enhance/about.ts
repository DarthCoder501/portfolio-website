import type { VoyageEventBus } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'
import { parallaxOffset } from '../motion/spray'
import '../styles/ocean.css'

export function mountAbout(root: Document, events: VoyageEventBus) {
  const section = root.querySelector<HTMLElement>('section#about')
  if (!section) return () => {}
  const backdrop = root.createElement('div')
  backdrop.className = 'ocean-backdrop'; backdrop.dataset.oceanBackdrop = ''; backdrop.setAttribute('aria-hidden', 'true')
  for (const mod of ['far', 'near']) {
    const layer = root.createElement('span'); layer.className = `ocean-layer ocean-layer--${mod}`; backdrop.append(layer)
  }
  section.prepend(backdrop)

  const listeners = new AbortController()
  let reduced = matchMedia(getReducedMotionQuery()).matches; let hidden = root.hidden
  const settle = () => backdrop.style.setProperty('--ocean-shift', '0px')
  const update = () => {
    if (reduced || hidden) { settle(); return }
    const rect = section.getBoundingClientRect()
    backdrop.style.setProperty('--ocean-shift', `${parallaxOffset(rect.top, rect.height, window.innerHeight)}px`)
  }
  window.addEventListener('scroll', update, { passive: true, signal: listeners.signal })
  window.addEventListener('resize', update, { signal: listeners.signal })
  const release = [
    events.on('motion:change', ({ reduced: next }) => { reduced = next; update() }),
    events.on('visibility:change', ({ hidden: next }) => { hidden = next; update() }),
    events.on('route:select', settle),
    events.on('effect:cancel', ({ cause }) => { if (cause === 'dispose') dispose(); else settle() }),
  ]
  update()
  function dispose() { listeners.abort(); for (const off of release) off(); backdrop.remove() }
  return dispose
}
