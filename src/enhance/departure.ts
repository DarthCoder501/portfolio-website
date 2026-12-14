import { createBrowserClock, getReducedMotionQuery } from '../motion/preferences'
import { openingSkip, prepareOpening } from '../navigation/entry-policy'
import type { VoyageEventBus } from './registry'

export function mountDeparture(doc: Document, events: VoyageEventBus) {
  const win = doc.defaultView
  const departure = doc.getElementById('intro')
  const skip = openingSkip(doc)
  const preference = win?.matchMedia?.(getReducedMotionQuery())
  if (!win || !departure || !skip || doc.hidden || preference?.matches) return

  const clock = createBrowserClock()
  const latestStart = clock.now() + 500

  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  let cancelDeadline: (() => void) | undefined
  const offCancel = events.on('effect:cancel', finish)
  const offRoute = events.on('route:select', finish)
  const map = new MutationObserver(finish)
  map.observe(doc.documentElement, { attributeFilter: ['data-map-open'] })
  preference?.addEventListener('change', finish, options)
  doc.addEventListener('visibilitychange', finish, options)
  for (const type of ['scroll', 'resize', 'pagehide', 'hashchange']) {
    win.addEventListener(type, finish, options)
  }
  skip.addEventListener('click', finish, options)

  // Map can open before the optional renderer finishes loading.
  return import('../motion/tunnel').then(({ scheduleTunnelEnd }) => {
    if (listeners.signal.aborted || clock.now() > latestStart || !prepareOpening(doc)) {
      finish()
      return
    }
    cancelDeadline = scheduleTunnelEnd(clock, finish)
    departure.setAttribute('data-departure', 'opening')
  }, finish)

  function finish() {
    cancelDeadline?.()
    listeners.abort()
    map.disconnect()
    offCancel()
    offRoute()
    departure!.removeAttribute('data-departure')
  }
}
