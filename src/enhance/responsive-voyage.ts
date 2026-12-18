import { mountFlythrough as mountDesktop } from './flythrough'
import type { VoyageEventBus } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'

/** Own the desktop session only while the viewport and motion settings allow it. */
export function mountFlythrough(doc: Document, events: VoyageEventBus) {
  const compact = window.matchMedia('(max-width: 48rem)')
  let reduced = window.matchMedia(getReducedMotionQuery()).matches
  let desktop: (() => void) | undefined

  function sync() {
    const mobile = compact.matches || window.innerWidth <= 768
    if (mobile && !reduced) doc.documentElement.dataset.voyageMobile = 'true'
    else delete doc.documentElement.dataset.voyageMobile

    if (!mobile && !reduced) {
      if (desktop) return
      // Moving main into the desktop viewport detaches its focused descendant.
      const focused = doc.querySelector<HTMLElement>('main :focus')
      desktop = mountDesktop(doc, events)
      focused?.focus({ preventScroll: true })
    } else if (desktop) {
      desktop()
      desktop = undefined
      doc.querySelectorAll('header nav[aria-label="Voyage route"] [aria-current]').forEach(link => link.removeAttribute('aria-current'))
      doc.dispatchEvent(new CustomEvent('voyage:flythrough-stop'))
    }
  }

  const offMotion = events.on('motion:change', detail => {
    reduced = detail.reduced
    sync()
  })
  const offCancel = events.on('effect:cancel', ({ cause }) => {
    if (cause === 'dispose') dispose()
    if (cause === 'reduced-motion') {
      reduced = true
      sync()
    }
  })
  function dispose() {
    offCancel()
    offMotion()
    window.removeEventListener('resize', sync)
    compact.removeEventListener?.('change', sync)
    desktop?.()
    desktop = undefined
    delete doc.documentElement.dataset.voyageMobile
  }
  window.addEventListener('resize', sync)
  compact.addEventListener?.('change', sync)
  sync()
  return dispose
}
