import { islandFragment, islandHeadingId, parseIslandFragment, type IslandId } from '../content/route'
import type { EnhancementContext, VoyageEventMap } from '../enhance/registry'
import { openingSkip } from './entry-policy'

type Source = VoyageEventMap['route:select']['source']

export function mount({ root, events }: EnhancementContext) {
  const doc = root instanceof Document ? root : (root as Element).ownerDocument
  const win = doc.defaultView!
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  let observedHash = win.location.hash
  let restoreTimer: number | undefined

  function closeMap() {
    doc.querySelector<HTMLButtonElement>('.voyage-map-backdrop:not([hidden]) .voyage-map-close')?.click()
  }

  function jump(islandId: IslandId, heading: HTMLElement, source: Source) {
    events.emit('route:select', { islandId, source })
    focusHeading(heading)
  }

  function focusHeading(heading: HTMLElement) {
    heading.tabIndex = -1
    heading.scrollIntoView({ block: 'start', behavior: 'instant' })
    heading.focus({ preventScroll: true })
  }

  function onHistory() {
    const hash = win.location.hash
    if (hash === observedHash) return
    observedHash = hash
    win.clearTimeout(restoreTimer)

    const id = parseIslandFragment(hash)
    if (!id) return
    // Apply the explicit destination after the browser restores its saved scroll position.
    restoreTimer = win.setTimeout(() => {
      closeMap()
      const heading = doc.getElementById(islandHeadingId(id))
      if (heading) jump(id, heading, 'history')
    }, 0)
  }

  function cancelOnMapOpen(target: EventTarget | null) {
    if (target instanceof Element && target.closest('.log-pose[aria-haspopup="dialog"][aria-expanded="false"]')) {
      events.emit('effect:cancel', { cause: 'route' })
    }
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') cancelOnMapOpen(event.target)
  }

  function onClick(event: MouseEvent) {
    if (!(event.target instanceof Element) || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return

    cancelOnMapOpen(event.target)
    const link = event.target.closest<HTMLAnchorElement>('a[href]')
    if (!link) return
    const isMap = link.classList.contains('voyage-map-stop')
    const isSkipSlot = link === openingSkip(doc)
    if (!isMap && !isSkipSlot && !link.closest('header nav[aria-label="Voyage route"]')) return
    const id = parseIslandFragment(link.getAttribute('href')!)
    if (!id) return
    // N02's current-stop action preserves the reading position and focus on the opener.
    if (isMap && link.getAttribute('aria-current') === 'location') return
    const heading = doc.getElementById(islandHeadingId(id))
    if (!heading) return

    const hash = islandFragment(id)
    const isSkip = id === 'intro' && isSkipSlot
    if (hash !== win.location.hash) {
      try { win.history.pushState(null, '', hash) } catch { return }
    } else if (isSkip) {
      event.preventDefault()
      focusHeading(heading)
      return
    }

    observedHash = hash
    win.clearTimeout(restoreTimer)
    event.preventDefault()
    if (isMap) {
      // Close with the existing dialog control and bypass N02's deferred heading focus.
      event.stopPropagation()
      closeMap()
    }
    jump(id, heading, isMap ? 'map' : isSkip ? 'skip' : 'hash')
  }

  doc.addEventListener('click', onClick, { ...options, capture: true })
  doc.addEventListener('keydown', onKey, { ...options, capture: true })
  win.addEventListener('popstate', onHistory, options)
  win.addEventListener('hashchange', onHistory, options)

  const initial = parseIslandFragment(observedHash)
  const section = initial && doc.getElementById(initial)
  const heading = initial && doc.getElementById(islandHeadingId(initial))
  if (initial && section && heading) {
    // WebKit may focus the native fragment again as late styles change its position.
    section.tabIndex = -1
    section.addEventListener('focus', () => {
      queueMicrotask(() => {
        if (doc.activeElement === section) heading.focus({ preventScroll: true })
      })
    }, options)
    jump(initial, heading, 'hash')
  }

  return { dispose() {
    listeners.abort()
    if (section && heading) section.removeAttribute('tabindex')
    win.clearTimeout(restoreTimer)
  } }
}
