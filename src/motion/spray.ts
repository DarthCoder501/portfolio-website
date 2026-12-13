import { ISLAND_IDS, type IslandId } from '../content/route'

export const MAX_SPRAY_PARTICLES = 48
export const SPRAY_DURATION_MS = 520
export type SprayDirection = 1 | -1
export type BoundaryAction = { readonly kind: 'spray'; readonly direction: SprayDirection } | { readonly kind: 'settle' }
export interface SprayBudget { readonly width: number; readonly height: number; readonly count: number }
export interface SprayParticle { x: number; y: number; size: number; alpha: number }
export interface SprayPool {
  readonly capacity: number
  reset(count: number, direction: SprayDirection): void
  step(progress: number, width: number, height: number): readonly SprayParticle[]
}

export function parallaxOffset(top: number, height: number, viewportHeight: number): number {
  if (height <= 0 || viewportHeight <= 0) return 0
  const raw = (viewportHeight * 0.5 - (top + height * 0.5)) / (viewportHeight + height)
  return Math.round(Math.max(-1, Math.min(1, raw)) * 18 * 100) / 100
}

export function classifyBoundary(from: IslandId, to: IslandId, activeDirection: SprayDirection | 0): BoundaryAction {
  const delta = ISLAND_IDS.indexOf(to) - ISLAND_IDS.indexOf(from)
  if (Math.abs(delta) !== 1) return { kind: 'settle' }
  const direction = delta as SprayDirection
  return activeDirection !== 0 && direction !== activeDirection ? { kind: 'settle' } : { kind: 'spray', direction }
}

export function sprayBudget(width: number, height: number, dpr: number): SprayBudget {
  const phone = width <= 640
  const scale = Math.min(Math.max(dpr, 1), phone ? 1.5 : 2)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), count: phone ? 24 : MAX_SPRAY_PARTICLES }
}

export function createSprayPool(): SprayPool {
  const items: SprayParticle[] = Array.from({ length: MAX_SPRAY_PARTICLES }, () => Object.seal({ x: 0, y: 0, size: 2, alpha: 0 }))
  let activeCount = 0; let dir: SprayDirection = 1
  return {
    capacity: MAX_SPRAY_PARTICLES,
    reset(count, direction) { activeCount = Math.max(0, Math.min(MAX_SPRAY_PARTICLES, count)); dir = direction },
    step(progress, width, height) {
      const t = Math.max(0, Math.min(1, progress))
      const scatter = 1 - Math.abs(2 * t - 1)
      const alpha = Math.round(scatter * 0.72 * 1000) / 1000
      for (let i = 0; i < activeCount; i += 1) {
        const lane = ((i * 37) % 100) / 100
        const p = items[i]
        p.x = ((i + 0.5) / activeCount + (lane - 0.5) * 0.24 * scatter) * width
        p.y = (0.5 + dir * (0.28 * (t - 0.5) + (lane - 0.5) * 0.36 * scatter)) * height
        p.size = 2 + (i % 3); p.alpha = alpha
      }
      return items.slice(0, activeCount)
    },
  }
}
