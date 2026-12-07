import { createChartCoordinates, bearingDegrees, validateRouteCoordinates, type ChartPoint } from '../navigation/coordinates'
import { ContractValidationError, requireText } from './schema'

export const ISLAND_IDS = Object.freeze(['intro', 'about', 'experience', 'projects', 'contact'] as const)
export type IslandId = (typeof ISLAND_IDS)[number]
export interface RouteStopInput { readonly id: IslandId; readonly loreLabel: string; readonly sectionLabel: string; readonly coordinates: ChartPoint }
export interface RouteStop {
  readonly id: IslandId; readonly index: number; readonly loreLabel: string; readonly sectionLabel: string; readonly label: string
  readonly fragment: `#${IslandId}`; readonly headingId: `${IslandId}-heading`; readonly coordinates: Readonly<ChartPoint>; readonly nextIslandId: IslandId | null
}
export interface IslandLink {
  readonly id: IslandId; readonly href: `#${IslandId}`; readonly label: string; readonly loreLabel: string; readonly sectionLabel: string; readonly headingId: `${IslandId}-heading`
}

export function isIslandId(value: string): value is IslandId { return (ISLAND_IDS as readonly string[]).includes(value) }
export function islandFragment(id: IslandId): `#${IslandId}` { return `#${id}` }
export function islandHeadingId(id: IslandId): `${IslandId}-heading` { return `${id}-heading` }
export function formatStopLabel(loreLabel: string, sectionLabel: string): string { return `${loreLabel} · ${sectionLabel}` }
export function parseIslandFragment(fragment: string): IslandId | null {
  if (!fragment.startsWith('#')) return null
  const candidate = fragment.slice(1)
  return isIslandId(candidate) ? candidate : null
}

export function defineRoute(stops: readonly RouteStopInput[]): readonly RouteStop[] {
  const seen = new Set<string>()
  stops.forEach((stop, index) => {
    const id = requireText(stop.id, `route[${index}].id`)
    if (seen.has(id)) throw new ContractValidationError(`route[${index}].id`, `duplicate island id "${id}"`)
    seen.add(id)
  })
  if (stops.length !== ISLAND_IDS.length) throw new ContractValidationError('route', `expected ${ISLAND_IDS.length} route stops`)
  const points = validateRouteCoordinates(stops.map((stop) => stop.coordinates), 'route')
  return Object.freeze(stops.map((stop, index) => {
    if (stop.id !== ISLAND_IDS[index]) throw new ContractValidationError(`route[${index}].id`, `expected "${ISLAND_IDS[index]}" at index ${index}`)
    const loreLabel = requireText(stop.loreLabel, `route[${index}].loreLabel`)
    const sectionLabel = requireText(stop.sectionLabel, `route[${index}].sectionLabel`)
    return Object.freeze({
      id: stop.id, index, loreLabel, sectionLabel, label: formatStopLabel(loreLabel, sectionLabel),
      fragment: islandFragment(stop.id), headingId: islandHeadingId(stop.id),
      coordinates: points[index], nextIslandId: index + 1 < stops.length ? stops[index + 1].id : null,
    })
  }))
}

export function createVoyageRoute(): readonly RouteStop[] {
  const chart = createChartCoordinates()
  return defineRoute([
    { id: 'intro', loreLabel: 'Departure', sectionLabel: 'Intro', coordinates: chart.intro },
    { id: 'about', loreLabel: 'East Blue', sectionLabel: 'About', coordinates: chart.about },
    { id: 'experience', loreLabel: 'Bounty Board', sectionLabel: 'Experience', coordinates: chart.experience },
    { id: 'projects', loreLabel: 'Grand Line', sectionLabel: 'Projects', coordinates: chart.projects },
    { id: 'contact', loreLabel: 'Raftel', sectionLabel: 'Contact', coordinates: chart.contact },
  ])
}
export const VOYAGE_ROUTE: readonly RouteStop[] = createVoyageRoute()

export function getRouteStop(id: IslandId): RouteStop {
  const stop = VOYAGE_ROUTE.find((entry) => entry.id === id)
  if (stop === undefined) throw new ContractValidationError('route.id', `unknown island id "${String(id)}"`)
  return stop
}
export function getNextRouteStop(id: IslandId): RouteStop | null {
  const nextId = getRouteStop(id).nextIslandId
  return nextId === null ? null : getRouteStop(nextId)
}
export function getIslandLink(id: IslandId): IslandLink {
  const stop = getRouteStop(id)
  return Object.freeze({ id: stop.id, href: stop.fragment, label: stop.label, loreLabel: stop.loreLabel, sectionLabel: stop.sectionLabel, headingId: stop.headingId })
}
export function getNextStopBearing(id: IslandId): number | null {
  const next = getNextRouteStop(id)
  return next === null ? null : bearingDegrees(getRouteStop(id).coordinates, next.coordinates)
}
