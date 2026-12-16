import { ISLAND_IDS, type IslandId } from '../content/route'

export const MAX_SPRAY_PARTICLES = 48
export const SPRAY_DURATION_MS = 520
export const MAX_SEA_MIST_PARTICLES = 64
export const MOBILE_SEA_MIST_PARTICLES = 28
export const MIST_PALETTE = Object.freeze(['#faf1da', '#d8eff3', '#c2e5eb'] as const)

export type SprayDirection = 1 | -1
export type BoundaryAction = { readonly kind: 'spray'; readonly direction: SprayDirection } | { readonly kind: 'settle' }
export interface SprayBudget { readonly width: number; readonly height: number; readonly count: number }
export interface SprayParticle { x: number; y: number; size: number; alpha: number }
export interface SprayPool {
  readonly capacity: number
  reset(count: number, direction: SprayDirection): void
  step(progress: number, width: number, height: number): readonly SprayParticle[]
}

export type MistColor = (typeof MIST_PALETTE)[number]
export type MistParticleKind = 'wisp' | 'droplet'
export type MistZone = 'bottom' | 'horizon' | 'left' | 'right' | 'center'

export interface SeaMistBudget {
  readonly width: number
  readonly height: number
  readonly dpr: number
  readonly count: number
}

export interface MistParticle {
  kind: MistParticleKind
  zone: MistZone
  color: MistColor
  x: number
  y: number
  radius: number
  stretchX: number
  stretchY: number
  alpha: number
  life: number
  disintegration: number
  nx: number
  ny: number
  vx: number
  vy: number
  baseRadius: number
  baseStretchX: number
  baseStretchY: number
  maxAlpha: number
  duration: number
  phase: number
  wobbleAmp: number
  wobbleFreq: number
  seed: number
}

export interface SeaMistFrame {
  readonly particles: readonly MistParticle[]
  readonly count: number
  readonly gustStrength: number
  readonly gustDirection: SprayDirection | 0
}

export interface SeaMistPool {
  readonly capacity: number
  configure(count: number): void
  triggerGust(direction: SprayDirection): void
  calmGust(): void
  getGustStrength(): number
  getGustDirection(): SprayDirection | 0
  step(dtMs: number, width: number, height: number): SeaMistFrame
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

export function seaMistBudget(width: number, height: number, dpr: number): SeaMistBudget {
  const phone = width <= 640
  const scale = Math.min(Math.max(dpr, 1), phone ? 1.5 : 2)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    dpr: scale,
    count: phone ? MOBILE_SEA_MIST_PARTICLES : MAX_SEA_MIST_PARTICLES,
  }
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

interface SlotSpec {
  readonly zone: MistZone
  readonly kind: MistParticleKind
}

// 20-slot layout: 14 framing (5 bottom, 3 horizon, 3 left, 3 right = 70%) + 6 center (30%).
// First 8 slots preserve ~71% framing / ~29% center at MOBILE_SEA_MIST_PARTICLES (28 = 20 + 8).
const SLOT_BLUEPRINT: readonly SlotSpec[] = [
  { zone: 'bottom', kind: 'wisp' },
  { zone: 'horizon', kind: 'wisp' },
  { zone: 'left', kind: 'wisp' },
  { zone: 'center', kind: 'droplet' },
  { zone: 'right', kind: 'wisp' },
  { zone: 'bottom', kind: 'droplet' },
  { zone: 'horizon', kind: 'droplet' },
  { zone: 'center', kind: 'droplet' },
  { zone: 'bottom', kind: 'wisp' },
  { zone: 'left', kind: 'droplet' },
  { zone: 'center', kind: 'droplet' },
  { zone: 'right', kind: 'droplet' },
  { zone: 'bottom', kind: 'droplet' },
  { zone: 'center', kind: 'droplet' },
  { zone: 'horizon', kind: 'wisp' },
  { zone: 'left', kind: 'wisp' },
  { zone: 'center', kind: 'droplet' },
  { zone: 'right', kind: 'wisp' },
  { zone: 'bottom', kind: 'droplet' },
  { zone: 'center', kind: 'droplet' },
]

const ZONE_BOUNDS: Record<MistZone, { minX: number; maxX: number; minY: number; maxY: number }> = {
  bottom: { minX: 0.03, maxX: 0.97, minY: 0.80, maxY: 0.99 },
  horizon: { minX: 0.02, maxX: 0.14, minY: 0.32, maxY: 0.48 },
  left: { minX: 0.01, maxX: 0.14, minY: 0.16, maxY: 0.88 },
  right: { minX: 0.86, maxX: 0.99, minY: 0.16, maxY: 0.88 },
  center: { minX: 0.24, maxX: 0.76, minY: 0.20, maxY: 0.60 },
}

const RIGHT_HORIZON = { ...ZONE_BOUNDS.horizon, minX: 0.86, maxX: 0.98 }
const MOBILE_BOTTOM = { ...ZONE_BOUNDS.bottom, minY: 0.86 }

function mistBounds(zone: MistZone, index: number, count: number) {
  if (zone === 'bottom' && count === MOBILE_SEA_MIST_PARTICLES) return MOBILE_BOTTOM
  if (zone === 'horizon' && index % 2 === 0) return RIGHT_HORIZON
  return ZONE_BOUNDS[zone]
}

function nextUnit(p: MistParticle): number {
  let x = p.seed | 0
  x = (x + 0x6d2b79f5) | 0
  p.seed = x
  let t = Math.imul(x ^ (x >>> 15), 1 | x)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function randRange(p: MistParticle, min: number, max: number): number {
  return min + (max - min) * nextUnit(p)
}

function wrapInRange(value: number, min: number, max: number): number {
  const span = max - min
  if (span <= 0) return min
  if (value < min) return max - ((min - value) % span)
  if (value > max) return min + ((value - min) % span)
  return value
}

function clampInRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function spawnParticle(
  p: MistParticle,
  index: number,
  items: readonly MistParticle[],
  activeCount: number,
  initialSeedLife: boolean,
): void {
  const bounds = mistBounds(p.zone, index, activeCount)
  p.color = MIST_PALETTE[(index + Math.floor(nextUnit(p) * MIST_PALETTE.length)) % MIST_PALETTE.length]
  p.phase = randRange(p, 0, Math.PI * 2)
  p.life = initialSeedLife ? ((index * 0.61803398875 + randRange(p, 0, 0.25)) % 1) : 0

  if (p.kind === 'wisp') {
    p.nx = randRange(p, bounds.minX, bounds.maxX)
    p.ny = randRange(p, bounds.minY, bounds.maxY)
    p.duration = randRange(p, 4.0, 7.2)
    p.wobbleAmp = randRange(p, 0.012, 0.024)
    p.wobbleFreq = randRange(p, 0.8, 1.5)
    p.vx = randRange(p, 0.022, 0.052) * (nextUnit(p) < 0.25 ? -1 : 1)
    p.vy = randRange(p, -0.020, -0.005)

    if (p.zone === 'bottom') {
      p.baseRadius = randRange(p, 48, 84)
      p.baseStretchX = randRange(p, 1.7, 2.5)
      p.baseStretchY = randRange(p, 0.48, 0.68)
      p.maxAlpha = randRange(p, 0.42, 0.60)
    } else if (p.zone === 'horizon') {
      p.baseRadius = randRange(p, 36, 64)
      p.baseStretchX = randRange(p, 1.9, 2.7)
      p.baseStretchY = randRange(p, 0.42, 0.62)
      p.maxAlpha = randRange(p, 0.34, 0.50)
    } else {
      p.baseRadius = randRange(p, 34, 62)
      p.baseStretchX = randRange(p, 1.6, 2.2)
      p.baseStretchY = randRange(p, 0.52, 0.72)
      p.maxAlpha = randRange(p, 0.34, 0.50)
    }
    return
  }

  // Droplet: framing droplets frequently break off from an active framing wisp
  let spawnedFromWisp = false
  if (p.zone !== 'center' && !initialSeedLife && nextUnit(p) < 0.6) {
    const limit = Math.min(activeCount, items.length)
    for (let offset = 0; offset < limit; offset += 1) {
      const candidate = items[(index + offset) % limit]
      if (candidate.kind === 'wisp' && candidate.zone === p.zone) {
        p.nx = clampInRange(candidate.nx + randRange(p, -0.04, 0.04), bounds.minX, bounds.maxX)
        p.ny = clampInRange(candidate.ny + randRange(p, -0.03, 0.02), bounds.minY, bounds.maxY)
        spawnedFromWisp = true
        break
      }
    }
  }
  if (!spawnedFromWisp) {
    p.nx = randRange(p, bounds.minX, bounds.maxX)
    p.ny = randRange(p, bounds.minY, bounds.maxY)
  }

  p.duration = randRange(p, 1.3, 2.6)
  p.wobbleAmp = randRange(p, 0.015, 0.036)
  p.wobbleFreq = randRange(p, 1.3, 2.8)
  p.baseStretchX = 1
  p.baseStretchY = 1
  p.vx = randRange(p, 0.032, 0.075) * (p.zone === 'right' ? -1 : p.zone === 'left' ? 1 : nextUnit(p) < 0.3 ? -1 : 1)
  p.vy = randRange(p, -0.065, -0.020)

  if (p.zone === 'center') {
    p.baseRadius = randRange(p, 1.4, 2.2)
    p.maxAlpha = randRange(p, 0.07, 0.14)
  } else {
    p.baseRadius = randRange(p, 1.8, 4.2)
    p.maxAlpha = randRange(p, 0.52, 0.84)
  }
}

export function createSeaMistPool(): SeaMistPool {
  const items: MistParticle[] = Array.from({ length: MAX_SEA_MIST_PARTICLES }, (_, index) => {
    const spec = SLOT_BLUEPRINT[index % SLOT_BLUEPRINT.length]
    return Object.seal<MistParticle>({
      kind: spec.kind,
      zone: spec.zone,
      color: MIST_PALETTE[index % MIST_PALETTE.length],
      x: 0,
      y: 0,
      radius: 0,
      stretchX: 1,
      stretchY: 1,
      alpha: 0,
      life: 0,
      disintegration: 0,
      nx: 0,
      ny: 0,
      vx: 0,
      vy: 0,
      baseRadius: 2,
      baseStretchX: 1,
      baseStretchY: 1,
      maxAlpha: 0.2,
      duration: 3,
      phase: 0,
      wobbleAmp: 0.01,
      wobbleFreq: 1,
      seed: ((index + 1) * 2654435761) | 0,
    })
  })

  let activeCount = MAX_SEA_MIST_PARTICLES
  let gustRemainingMs = 0
  let gustDirection: SprayDirection | 0 = 0

  for (let i = 0; i < items.length; i += 1) {
    spawnParticle(items[i], i, items, items.length, true)
  }

  const frame: {
    particles: readonly MistParticle[]
    count: number
    gustStrength: number
    gustDirection: SprayDirection | 0
  } = Object.seal({
    particles: items,
    count: activeCount,
    gustStrength: 0,
    gustDirection: 0,
  })

  return {
    capacity: MAX_SEA_MIST_PARTICLES,
    configure(count) {
      activeCount = Math.max(0, Math.min(MAX_SEA_MIST_PARTICLES, Math.floor(count)))
      frame.count = activeCount
    },
    triggerGust(direction) {
      gustDirection = direction
      gustRemainingMs = SPRAY_DURATION_MS
    },
    calmGust() {
      gustRemainingMs = 0
      gustDirection = 0
    },
    getGustStrength() {
      if (gustRemainingMs <= 0) return 0
      const ratio = gustRemainingMs / SPRAY_DURATION_MS
      return ratio * ratio
    },
    getGustDirection() {
      return gustRemainingMs > 0 ? gustDirection : 0
    },
    step(dtMs, width, height) {
      const safeDtMs = Math.max(0, dtMs)
      if (gustRemainingMs > 0) {
        gustRemainingMs = Math.max(0, gustRemainingMs - safeDtMs)
        if (gustRemainingMs <= 0) gustDirection = 0
      }

      const gustStrength = gustRemainingMs > 0 ? Math.pow(gustRemainingMs / SPRAY_DURATION_MS, 2) : 0
      const dir = gustRemainingMs > 0 ? gustDirection : 0
      const dt = Math.min(0.05, safeDtMs / 1000)

      for (let i = 0; i < activeCount; i += 1) {
        const p = items[i]
        const bounds = mistBounds(p.zone, i, activeCount)
        const speedMul = p.kind === 'wisp' ? 1 + gustStrength * 1.4 : 1 + gustStrength * 1.6

        if (dt > 0) {
          p.life += (dt / p.duration) * speedMul
          if (p.life >= 1) {
            spawnParticle(p, i, items, activeCount, false)
          } else {
            const gustPushX = dir !== 0 ? dir * gustStrength * (p.kind === 'wisp' ? 0.08 : 0.14) : 0
            const gustPushY = dir !== 0 ? dir * gustStrength * (p.kind === 'wisp' ? 0.035 : 0.06) : 0
            const sway = Math.sin(p.phase + p.life * Math.PI * 2 * p.wobbleFreq) * p.wobbleAmp

            if (p.kind === 'wisp') {
              p.nx += (p.vx * (1 + gustStrength * 2.4) + gustPushX) * dt
              p.ny += (p.vy + sway + gustPushY) * dt
              p.nx = wrapInRange(p.nx, bounds.minX, bounds.maxX)
              p.ny = clampInRange(p.ny, bounds.minY, bounds.maxY)
            } else {
              const gravityArc = 0.025 * p.life
              p.nx += (p.vx * (1 + gustStrength * 2.8) + gustPushX) * dt
              p.ny += (p.vy + sway + gravityArc + gustPushY) * dt
              p.nx = wrapInRange(p.nx, bounds.minX, bounds.maxX)
              p.ny = clampInRange(p.ny, bounds.minY, bounds.maxY)
            }
          }
        }

        if (p.kind === 'wisp') {
          let envelope = 1
          let scale = 1
          if (p.life < 0.22) {
            const u = p.life / 0.22
            envelope = 1 - (1 - u) * (1 - u)
            scale = 0.72 + 0.28 * u
            p.disintegration = 0
          } else if (p.life < 0.6) {
            const u = (p.life - 0.22) / 0.38
            envelope = 1
            scale = 1 + 0.24 * u
            p.disintegration = 0
          } else {
            const u = Math.min(1, (p.life - 0.6) / 0.4)
            p.disintegration = u
            envelope = Math.max(0, 1 - u * u)
            scale = 1.24 + 0.22 * u
          }

          p.stretchX = p.baseStretchX + 0.55 * p.disintegration + gustStrength * 0.45
          p.stretchY = p.baseStretchY * (1 - 0.12 * p.disintegration)
          p.radius = p.baseRadius * scale
          const gustBoost = p.zone === 'center' ? 1 + gustStrength * 0.12 : 1 + gustStrength * 0.25
          p.alpha = Math.min(p.zone === 'center' ? 0.16 : 0.68, p.maxAlpha * envelope * gustBoost)
        } else {
          const fadeIn = p.life < 0.14 ? p.life / 0.14 : 1
          const fadeOut = p.life > 0.52 ? Math.max(0, 1 - (p.life - 0.52) / 0.48) : 1
          const envelope = Math.max(0, fadeIn * fadeOut)
          p.radius = Math.max(0.6, p.baseRadius * (1 - 0.58 * p.life))
          p.stretchX = 1
          p.stretchY = 1
          p.disintegration = Math.max(0, (p.life - 0.35) / 0.65)
          const gustBoost = p.zone === 'center' ? 1 : 1 + gustStrength * 0.22
          const cap = p.zone === 'center' ? 0.14 : 0.90
          p.alpha = Math.min(cap, p.maxAlpha * envelope * gustBoost)
        }

        p.x = clampInRange(p.nx, bounds.minX, bounds.maxX) * width
        p.y = clampInRange(p.ny, bounds.minY, bounds.maxY) * height
      }

      frame.count = activeCount
      frame.gustStrength = gustStrength
      frame.gustDirection = dir
      return frame
    },
  }
}
