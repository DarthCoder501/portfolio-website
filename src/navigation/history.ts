import { islandFragment, islandHeadingId, parseIslandFragment, type IslandId } from '../content/route'
import { getVoyageFlythrough } from '../enhance/flythrough'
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
    focusHeading(islandId, heading, source)
  }
  function focusHeading(islandId: IslandId, heading: HTMLElement, source: Source) {
    heading.tabIndex = -1
    const flythrough = getVoyageFlythrough(doc)
    if (flythrough) {
      flythrough.scrollToIsland(islandId, source === 'history' || source === 'skip' ? 'auto' : 'smooth')
    } else {
      heading.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    heading.focus({ preventScroll: true })
  }
  function onHistory() {
    const hash = win.location.hash
    if (hash === observedHash) return
    observedHash = hash
    win.clearTimeout(restoreTimer)

    const id = parseIslandFragment(hash)
    if (!id) return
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
    const hash = islandFragment(id)
    if (isMap && link.getAttribute('aria-current') === 'location' && (win.location.hash || '#intro') === hash) return
    const heading = doc.getElementById(islandHeadingId(id))
    if (!heading) return
    if (isMap) {
      event.stopPropagation()
      closeMap()
    }
    const isSkip = id === 'intro' && isSkipSlot
    if (hash !== win.location.hash) {
      try { win.history.pushState(null, '', hash) } catch { return }
    } else if (isSkip) {
      event.preventDefault()
      focusHeading(id, heading, 'skip')
      return
    }

    observedHash = hash
    win.clearTimeout(restoreTimer)
    event.preventDefault()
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
    section.tabIndex = -1
    section.addEventListener('focus', () => {
      queueMicrotask(() => {
        if (doc.activeElement === section) heading.focus({ preventScroll: true })
      })
    }, options)
    const active = doc.activeElement
    if (!active || active === doc.body || active === section) {
      jump(initial, heading, 'hash')
    } else {
      events.emit('route:select', { islandId: initial, source: 'hash' })
    }
  }

  return { dispose() {
    listeners.abort()
    if (section && heading) section.removeAttribute('tabindex')
    win.clearTimeout(restoreTimer)
  } }
}
