import type { IslandId } from '../content/route'

export type ScrollDirection = 'right' | 'down' | 'left'

export type VoyageStageKind =
  | 'island'
  | 'poster'
  | 'reverse-mountain-ascent'
  | 'reverse-mountain-laboon'

export interface ShipDock {
  readonly x: number
  readonly yPct: number
}

export interface ShipPose {
  readonly xExpr: string
  readonly yPct: number
  readonly tiltDeg: number
  readonly scale: number
  readonly onMountain: boolean
}

export interface VoyageStageSpec {
  readonly slot: number
  readonly islandId: IslandId
  readonly islandLabel: string
  readonly nextIslandLabel: string | null
  readonly nextIslandId: IslandId | null
  readonly direction: ScrollDirection | null
  readonly bearing: number | null
  readonly enterX: number
  readonly stageKind?: VoyageStageKind
}

export interface VoyageProgressDetail {
  readonly depth: number
  readonly slot: number
  readonly totalStages: number
  readonly islandId: IslandId
  readonly islandLabel: string
  readonly nextIslandLabel: string | null
  readonly nextIslandId: IslandId | null
  readonly direction: ScrollDirection | null
  readonly bearing: number | null
  readonly isLast: boolean
}

export function directionBearing(direction: ScrollDirection | null): number | null {
  if (direction === 'right') return 0
  if (direction === 'down') return 90
  if (direction === 'left') return 180
  return null
}

/** Map scroll offset inside a runway of `span` pixels to [0, count - 1] continuous 3D depth. */
export function flythroughDepth(scrolled: number, span: number, count: number): number {
  if (!Number.isFinite(scrolled) || !Number.isFinite(span) || span <= 0) return 0
  const progress = Math.min(1, Math.max(0, scrolled / span))
  return progress * Math.max(0, count - 1)
}

/** Map a target stage slot index back to scroll offset pixels within `span`. */
export function slotScrollOffset(slot: number, span: number, count: number): number {
  if (count <= 1 || span <= 0) return 0
  const clamped = Math.min(count - 1, Math.max(0, slot))
  return (clamped / (count - 1)) * span
}

/** Resolve the nearest integer stage index from continuous depth. */
export function activeStageSlot(depth: number, count: number): number {
  if (count <= 1) return 0
  return Math.min(count - 1, Math.max(0, Math.round(depth)))
}

/** Find the first stage slot belonging to a given island. */
export function firstSlotForIsland(stages: readonly VoyageStageSpec[], islandId: IslandId): number {
  const match = stages.find(stage => stage.islandId === islandId)
  return match ? match.slot : 0
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function smoothstep(t: number): number {
  const c = clamp01(t)
  return c * c * (3 - 2 * c)
}

/** Ease progress [0, 1] for the automatic Reverse Mountain summit-to-splashdown descent. */
export function autoDescentEase(progress: number): number {
  return smoothstep(Number.isFinite(progress) ? progress : 0)
}

/**
 * Compute Thousand Sunny's screen coordinates, pitch tilt, scale, and layer priority
 * across Reverse Mountain ascent, summit crest/plunge, Laboon splashdown, and poster legs.
 */
export function computeShipPose(
  depth: number,
  stages: readonly VoyageStageSpec[],
  fromDock: ShipDock,
  toDock: ShipDock,
  viewportHeight: number,
): ShipPose {
  const count = stages.length
  if (count === 0) {
    return { xExpr: `${fromDock.x.toFixed(1)}px`, yPct: fromDock.yPct, tiltDeg: 0, scale: 1, onMountain: false }
  }

  const clampedDepth = Math.min(count - 1, Math.max(0, Number.isFinite(depth) ? depth : 0))
  const lowerIdx = Math.floor(clampedDepth)
  const upperIdx = Math.min(count - 1, lowerIdx + 1)
  const frac = clampedDepth - lowerIdx
  const from = stages[lowerIdx]
  const to = stages[upperIdx]
  const safeHeight = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 768
  const headerClearPct = Math.min(26, (92 / safeHeight) * 100)

  if (lowerIdx === upperIdx && from.stageKind === 'reverse-mountain-ascent') {
    return { xExpr: `${fromDock.x.toFixed(1)}px`, yPct: fromDock.yPct, tiltDeg: -26, scale: 1.04, onMountain: true }
  }

  // Case 1: Entering the base of Reverse Mountain and climbing from bottom to summit.
  if (to.stageKind === 'reverse-mountain-ascent') {
    const easedX = smoothstep(frac / 0.45)
    const climbY = smoothstep((frac - 0.12) / 0.88)
    const shipX = fromDock.x * (1 - easedX) + toDock.x * easedX
    const yPct = fromDock.yPct * (1 - climbY) + toDock.yPct * climbY
    const tiltDeg = -26 * smoothstep(frac / 0.65)
    const scale = 1 + 0.04 * smoothstep(frac)
    return {
      xExpr: `${shipX.toFixed(1)}px`,
      yPct,
      tiltDeg,
      scale,
      onMountain: frac > 0.25,
    }
  }

  // Case 2: Cresting the golden summit and plunging top-to-bottom down into Twin Capes / Laboon.
  if (from.stageKind === 'reverse-mountain-ascent' && to.stageKind === 'reverse-mountain-laboon') {
    const easedX = smoothstep(frac / 0.72)
    const shipX = fromDock.x * (1 - easedX) + toDock.x * easedX
    const crestY = Math.max(headerClearPct + 6, Math.min(fromDock.yPct, toDock.yPct) - 6)

    // Clamp each phase at its endpoints so adjacent curves meet at the crest and plunge.
    const climb = clamp01(frac / 0.24)
    const descentProgress = clamp01((frac - 0.24) / 0.66)
    const descent = descentProgress * descentProgress * (2.2 - 1.2 * descentProgress)
    const landingDip = Math.sin(clamp01((frac - 0.8) / 0.2) * Math.PI) * 2.4
    const yPct = fromDock.yPct + (crestY - fromDock.yPct) * Math.sin((climb * Math.PI) / 2)
      + (toDock.yPct - crestY) * descent + landingDip

    const plunge = clamp01((frac - 0.24) / 0.34)
    const recovery = smoothstep((frac - 0.7) / 0.3)
    const tiltDeg = -26 * (1 - smoothstep(climb))
      + 28 * Math.sin((plunge * Math.PI) / 2) * (1 - recovery)

    const arc = Math.sin(frac * Math.PI)
    const scale = 1.04 + 0.06 * arc
    return {
      xExpr: `calc(${shipX.toFixed(1)}px + min(${(arc * 1.5).toFixed(2)}vw, ${(arc * 24).toFixed(1)}px))`,
      yPct,
      tiltDeg,
      scale,
      onMountain: true,
    }
  }

  // Case 3: Sailing away from Laboon at Twin Capes into the first Wanted Poster channel.
  if (from.stageKind === 'reverse-mountain-laboon') {
    const eased = smoothstep(frac)
    const shipX = fromDock.x * (1 - eased) + toDock.x * eased
    const yPct = fromDock.yPct * (1 - eased) + toDock.yPct * eased + Math.sin(frac * Math.PI) * 3
    const scale = 1.04 * (1 - eased) + eased
    return {
      xExpr: `${shipX.toFixed(1)}px`,
      yPct,
      tiltDeg: 0,
      scale,
      onMountain: frac < 0.72,
    }
  }

  // Case 4: Standard ocean flythrough legs across islands and Wanted Posters.
  const travel = Math.sin(frac * Math.PI)
  const horizontal = from.direction === 'left' ? -1 : from.direction === 'right' ? 1 : 0
  const shipX = fromDock.x * (1 - frac) + toDock.x * frac
  const xExpr = horizontal === 0
    ? `${shipX.toFixed(1)}px`
    : `calc(${shipX.toFixed(1)}px + ${(horizontal * travel * 13).toFixed(2)}vw)`
  const yPct = fromDock.yPct * (1 - frac) + toDock.yPct * frac + (horizontal === 0 ? travel * 10 : 0)

  return {
    xExpr,
    yPct,
    tiltDeg: 0,
    scale: 1,
    onMountain: false,
  }
}
