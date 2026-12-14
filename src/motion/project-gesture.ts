export const DEAD_ZONE = 10
export const SWIPE_THRESHOLD = 48
export const HORIZONTAL_RATIO = 1.5
export type GestureStep = 'prev' | 'next'
export interface GestureState {
  readonly phase: 'idle' | 'pending' | 'horizontal' | 'vertical-scroll' | 'cancelled'
  readonly pointerId: number | null
  readonly activeIds: readonly number[]
  readonly startX: number
  readonly startY: number
}
export function idleGesture(): GestureState { return { phase: 'idle', pointerId: null, activeIds: [], startX: 0, startY: 0 } }
function cancelled(activeIds: readonly number[]): GestureState { return { phase: 'cancelled', pointerId: null, activeIds, startX: 0, startY: 0 } }

/** A blocked start (link, button, open map) still tracks its pointer so a second finger aborts instead of swiping. */
export function gestureStart(state: GestureState, id: number, x: number, y: number, blocked = false): GestureState {
  if (state.activeIds.length > 0 && (state.activeIds.length > 1 || state.activeIds[0] !== id)) {
    return cancelled(state.activeIds.includes(id) ? state.activeIds : [...state.activeIds, id])
  }
  return { phase: blocked ? 'cancelled' : 'pending', pointerId: id, activeIds: [id], startX: x, startY: y }
}

export function gestureMove(state: GestureState, id: number, x: number, y: number): GestureState {
  if (state.phase !== 'pending' || state.pointerId !== id) return state
  const dx = x - state.startX
  const dy = y - state.startY
  if (Math.hypot(dx, dy) < DEAD_ZONE) return state
  return { ...state, phase: Math.abs(dx) > HORIZONTAL_RATIO * Math.abs(dy) ? 'horizontal' : 'vertical-scroll' }
}

export function gestureCancel(state: GestureState, id: number): GestureState {
  if (!state.activeIds.includes(id)) return state
  return cancelled(state.activeIds.filter(active => active !== id))
}

/** Release yields at most one step; left swipe is `next`, right swipe is `prev`. */
export function gestureEnd(state: GestureState, id: number, x: number, y: number): { state: GestureState; step?: GestureStep } {
  if (!state.activeIds.includes(id)) return { state }
  const activeIds = state.activeIds.filter(active => active !== id)
  if (activeIds.length > 0) return { state: cancelled(activeIds) }
  const dx = x - state.startX
  const dy = y - state.startY
  const valid = (state.phase === 'pending' || state.phase === 'horizontal') && Math.abs(dx) > HORIZONTAL_RATIO * Math.abs(dy)
  const step: GestureStep | undefined = !valid ? undefined : dx <= -SWIPE_THRESHOLD ? 'next' : dx >= SWIPE_THRESHOLD ? 'prev' : undefined
  return { state: idleGesture(), step }
}
