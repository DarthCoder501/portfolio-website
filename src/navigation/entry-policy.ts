import { islandFragment } from '../content/route'

export function openingSkip(doc: Document) {
  return doc.querySelector<HTMLAnchorElement>('a[data-slot="skip-link"]')
}

/** Called by the opening effect before showing its first frame. */
export function prepareOpening(doc: Document): boolean {
  const win = doc.defaultView
  const skip = openingSkip(doc)
  if (!win || !skip || win.location.hash) return false

  const [navigation] = win.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (navigation?.type === 'back_forward') return false

  try {
    const storage = win.sessionStorage
    const openingKey = 'voyage-opening-seen'
    if (storage.getItem(openingKey) !== null) return false
    storage.setItem(openingKey, '1')
  } catch {
    return false
  }

  // Keep the same first tab stop. Without the opening, its static About link is useful.
  skip.href = islandFragment('intro')
  skip.textContent = 'Skip the voyage'
  return true
}
