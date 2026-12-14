import { createBrowserClock, getReducedMotionQuery } from '../motion/preferences'
import { openingSkip, prepareOpening } from '../navigation/entry-policy'
import type { VoyageEventBus } from './registry'

export function mountDeparture(doc: Document, events: VoyageEventBus) {
  const win = doc.defaultView
  const departure = doc.getElementById('intro')
  const skip = openingSkip(doc)
  if (!win || !departure || !skip || doc.hidden || win.matchMedia?.(getReducedMotionQuery()).matches) return

  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  let cancelDeadline: (() => void) | undefined
  const release = [
    events.on('effect:cancel', finish),
    events.on('route:select', finish),
    events.on('motion:change', ({ reduced }) => { if (reduced) finish() }),
    events.on('visibility:change', ({ hidden }) => { if (hidden) finish() }),
  ]
  for (const type of ['scroll', 'resize', 'pagehide', 'hashchange']) {
    win.addEventListener(type, finish, options)
  }
  skip.addEventListener('click', finish, options)

  // Map can open before the optional renderer finishes loading.
  return import('../motion/tunnel').then(({ scheduleTunnelEnd }) => {
    if (listeners.signal.aborted || !prepareOpening(doc)) {
      finish()
      return
    }
    cancelDeadline = scheduleTunnelEnd(createBrowserClock(), finish)
    departure.setAttribute('data-departure', 'opening')
  }, finish)

  function finish() {
    cancelDeadline?.()
    listeners.abort()
    for (const off of release) off()
    departure!.removeAttribute('data-departure')
  }
}
