import type { IslandId } from '../content/route'

export interface IslandHeading {
  id: IslandId
  heading: Element
}

/** Heading rectangles and the reading line are both viewport-relative. */
export function activeIsland(stops: readonly IslandHeading[], y: number, height: number, pageHeight: number): IslandId {
  if (y <= 0) return 'intro'
  // scrollHeight and innerHeight are integer pixels, scrollY may be fractional.
  if (pageHeight - height - y < 1) return 'contact'
  let active: IslandId = 'intro'
  for (const stop of stops) {
    if (stop.heading.getBoundingClientRect().top <= height / 3) active = stop.id
  }
  return active
}
