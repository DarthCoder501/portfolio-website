import { ContractValidationError } from '../content/schema'

export interface ChartPoint { readonly x: number; readonly y: number }
export function createChartCoordinates() {
  return Object.freeze({
    intro: Object.freeze({ x: 12, y: 82 }), about: Object.freeze({ x: 30, y: 64 }),
    experience: Object.freeze({ x: 52, y: 72 }), projects: Object.freeze({ x: 74, y: 42 }), contact: Object.freeze({ x: 92, y: 28 }),
  } as const)
}
export const CHART_COORDINATES = createChartCoordinates()

export function validateChartPoint(point: ChartPoint, field: string): Readonly<ChartPoint> {
  if (!Number.isFinite(point.x)) throw new ContractValidationError(`${field}.x`, 'coordinate must be finite')
  if (!Number.isFinite(point.y)) throw new ContractValidationError(`${field}.y`, 'coordinate must be finite')
  return Object.freeze({ x: point.x, y: point.y })
}
export function arePointsCoincident(a: ChartPoint, b: ChartPoint): boolean { return a.x === b.x && a.y === b.y }

/** Bearing in degrees in (-180, 180] in SVG/chart coordinates (+x East, +y South). */
export function bearingDegrees(from: ChartPoint, to: ChartPoint, field = 'coordinates'): number {
  const start = validateChartPoint(from, `${field}.from`)
  const end = validateChartPoint(to, `${field}.to`)
  if (arePointsCoincident(start, end)) throw new ContractValidationError(field, 'adjacent points must not be coincident')
  return Math.atan2(end.y - start.y, end.x - start.x) * (180 / Math.PI)
}
export function validateRouteCoordinates(points: readonly ChartPoint[], field = 'route'): readonly Readonly<ChartPoint>[] {
  const validated = points.map((point, index) => validateChartPoint(point, `${field}[${index}].coordinates`))
  for (let index = 1; index < validated.length; index += 1) {
    if (arePointsCoincident(validated[index - 1], validated[index])) throw new ContractValidationError(`${field}[${index}].coordinates`, 'coincident with previous route point')
  }
  return Object.freeze(validated)
}
