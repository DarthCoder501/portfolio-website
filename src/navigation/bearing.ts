import { getNextRouteStop, getNextStopBearing, type IslandId } from '../content/route'

export function poseState(id: IslandId) {
  const next = getNextRouteStop(id)
  const destination = next && `${next.loreLabel}, ${next.sectionLabel}`
  return {
    degrees: getNextStopBearing(id),
    description: destination ? `Next island: ${destination}.` : 'Voyage complete.',
    name: destination ? `Open voyage map. Next island: ${destination}.` : 'Voyage complete. Open map.',
  }
}
