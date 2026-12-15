import type { IslandId } from '../content/route'

export type ScrollDirection = 'right' | 'down' | 'left'

export interface VoyageStageSpec {
  readonly slot: number
  readonly islandId: IslandId
  readonly islandLabel: string
  readonly nextIslandLabel: string | null
  readonly nextIslandId: IslandId | null
  readonly direction: ScrollDirection | null
  readonly bearing: number | null
  readonly enterX: number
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
  if (count <= 1 || !Number.isFinite(scrolled) || !Number.isFinite(span) || span <= 0) return 0
  const progress = Math.min(1, Math.max(0, scrolled / span))
  return progress * (count - 1)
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
