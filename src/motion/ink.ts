export const INK_HINT_STORAGE_KEY = 'voyage-poster-ink-discovered'
export const INK_HINT_MOUSE_MIN_DISTANCE_PX = 110
export const INK_HINT_MOUSE_MIN_DURATION_MS = 450
export const INK_HINT_MOUSE_MIN_MOVES = 6
export const INK_HINT_TOUCH_MIN_DISTANCE_PX = 75
export const INK_HINT_TOUCH_MIN_DURATION_MS = 350
export const INK_HINT_TOUCH_MIN_MOVES = 4
export const INK_HINT_TOUCH_HOLD_DURATION_MS = 300
export const INK_HINT_TOUCH_REQUIRED_HOLDS = 2

export type InkHintPhase = 'enter' | 'move' | 'down' | 'up' | 'leave' | 'cancel'
export type InkHintSampleSource = 'pointer' | 'scroll'

export interface InkHintSample {
  readonly phase: InkHintPhase
  readonly pointerType: string
  readonly x: number
  readonly y: number
  readonly timeMs: number
  readonly insidePortrait: boolean
  readonly source?: InkHintSampleSource
  readonly posterId?: string
}

export interface InkHintTrackerOptions {
  readonly initialDismissed?: boolean
}

export interface InkHintSnapshot {
  readonly dismissed: boolean
  readonly active: boolean
  readonly activePosterId: string | null
  readonly distancePx: number
  readonly durationMs: number
  readonly moveCount: number
  readonly touchHoldCount: number
}

export interface InkHintTracker {
  record(sample: InkHintSample): InkHintSnapshot
  resetAttempt(): InkHintSnapshot
  isDismissed(): boolean
  getSnapshot(): InkHintSnapshot
}

interface ActiveAttempt {
  mode: 'mouse' | 'touch'
  posterId: string | null
  startedAtMs: number
  lastX: number
  lastY: number
  lastTimeMs: number
  distancePx: number
  moveCount: number
}

function createAttempt(
  mode: 'mouse' | 'touch',
  posterId: string | null,
  sample: InkHintSample,
  moveCount: number,
): ActiveAttempt {
  return {
    mode,
    posterId,
    startedAtMs: sample.timeMs,
    lastX: sample.x,
    lastY: sample.y,
    lastTimeMs: sample.timeMs,
    distancePx: 0,
    moveCount,
  }
}

function advanceAttemptMove(attempt: ActiveAttempt, sample: InkHintSample): void {
  attempt.lastTimeMs = Math.max(attempt.lastTimeMs, sample.timeMs)
  const step = Math.hypot(sample.x - attempt.lastX, sample.y - attempt.lastY)
  if (step > 0) {
    attempt.distancePx += step
    attempt.lastX = sample.x
    attempt.lastY = sample.y
    attempt.moveCount += 1
  }
}

function meetsDragThreshold(
  attempt: ActiveAttempt,
  elapsedMs: number,
  minDistancePx: number,
  minDurationMs: number,
  minMoves: number,
): boolean {
  return attempt.distancePx >= minDistancePx && elapsedMs >= minDurationMs && attempt.moveCount >= minMoves
}

/**
 * Tracks pointer samples inside poster portraits to dismiss the discovery hint
 * only after an intentional ink interaction, ignoring brief grazes and scroll reveals.
 */
export function createInkHintTracker(options?: InkHintTrackerOptions): InkHintTracker {
  let dismissed = Boolean(options?.initialDismissed)
  let touchHoldCount = 0
  let attempt: ActiveAttempt | null = null

  const getSnapshot = (): InkHintSnapshot => ({
    dismissed,
    active: !dismissed && attempt !== null,
    activePosterId: !dismissed && attempt ? attempt.posterId : null,
    distancePx: attempt ? attempt.distancePx : 0,
    durationMs: attempt ? Math.max(0, attempt.lastTimeMs - attempt.startedAtMs) : 0,
    moveCount: attempt ? attempt.moveCount : 0,
    touchHoldCount,
  })

  const clearMatchingAttempt = (samplePosterId: string | undefined, posterId: string | null): void => {
    if (attempt && (samplePosterId === undefined || attempt.posterId === posterId)) {
      attempt = null
    }
  }

  const recordMouse = (sample: InkHintSample, posterId: string | null): InkHintSnapshot => {
    if (sample.phase === 'up') {
      if (attempt && attempt.mode === 'mouse' && attempt.posterId === posterId) {
        attempt.lastTimeMs = Math.max(attempt.lastTimeMs, sample.timeMs)
      }
      return getSnapshot()
    }

    if (!attempt || attempt.mode !== 'mouse' || attempt.posterId !== posterId) {
      attempt = createAttempt('mouse', posterId, sample, sample.phase === 'move' ? 1 : 0)
      return getSnapshot()
    }

    if (sample.phase === 'move') {
      advanceAttemptMove(attempt, sample)
      const elapsed = Math.max(0, attempt.lastTimeMs - attempt.startedAtMs)
      if (
        meetsDragThreshold(
          attempt,
          elapsed,
          INK_HINT_MOUSE_MIN_DISTANCE_PX,
          INK_HINT_MOUSE_MIN_DURATION_MS,
          INK_HINT_MOUSE_MIN_MOVES,
        )
      ) {
        dismissed = true
        attempt = null
      }
      return getSnapshot()
    }

    if (sample.phase === 'down') {
      attempt.lastX = sample.x
      attempt.lastY = sample.y
      attempt.lastTimeMs = Math.max(attempt.lastTimeMs, sample.timeMs)
      return getSnapshot()
    }

    attempt.lastTimeMs = Math.max(attempt.lastTimeMs, sample.timeMs)
    return getSnapshot()
  }

  const recordTouch = (sample: InkHintSample, posterId: string | null): InkHintSnapshot => {
    if (sample.phase === 'enter') return getSnapshot()

    if (sample.phase === 'down') {
      attempt = createAttempt('touch', posterId, sample, 0)
      return getSnapshot()
    }

    if (sample.phase === 'move') {
      if (!attempt || attempt.mode !== 'touch' || attempt.posterId !== posterId) {
        attempt = createAttempt('touch', posterId, sample, 1)
        return getSnapshot()
      }
      advanceAttemptMove(attempt, sample)
      const elapsed = Math.max(0, attempt.lastTimeMs - attempt.startedAtMs)
      if (
        meetsDragThreshold(
          attempt,
          elapsed,
          INK_HINT_TOUCH_MIN_DISTANCE_PX,
          INK_HINT_TOUCH_MIN_DURATION_MS,
          INK_HINT_TOUCH_MIN_MOVES,
        )
      ) {
        dismissed = true
        attempt = null
      }
      return getSnapshot()
    }

    // phase === 'up'
    if (attempt && attempt.mode === 'touch' && attempt.posterId === posterId) {
      const elapsed = Math.max(0, Math.max(attempt.lastTimeMs, sample.timeMs) - attempt.startedAtMs)
      if (
        meetsDragThreshold(
          attempt,
          elapsed,
          INK_HINT_TOUCH_MIN_DISTANCE_PX,
          INK_HINT_TOUCH_MIN_DURATION_MS,
          INK_HINT_TOUCH_MIN_MOVES,
        )
      ) {
        dismissed = true
      } else if (elapsed >= INK_HINT_TOUCH_HOLD_DURATION_MS) {
        touchHoldCount += 1
        if (touchHoldCount >= INK_HINT_TOUCH_REQUIRED_HOLDS) dismissed = true
      }
      attempt = null
    }
    return getSnapshot()
  }

  return {
    record(sample: InkHintSample): InkHintSnapshot {
      if (dismissed || sample.source === 'scroll') return getSnapshot()

      const mode = sample.pointerType === 'touch' ? 'touch' : 'mouse'
      const posterId = sample.posterId ?? null

      if (sample.phase === 'leave' || sample.phase === 'cancel') {
        clearMatchingAttempt(sample.posterId, posterId)
        return getSnapshot()
      }

      if (!Number.isFinite(sample.x) || !Number.isFinite(sample.y) || !Number.isFinite(sample.timeMs)) {
        return getSnapshot()
      }

      if (!sample.insidePortrait) {
        clearMatchingAttempt(sample.posterId, posterId)
        return getSnapshot()
      }

      return mode === 'touch' ? recordTouch(sample, posterId) : recordMouse(sample, posterId)
    },
    resetAttempt(): InkHintSnapshot {
      attempt = null
      return getSnapshot()
    },
    isDismissed(): boolean {
      return dismissed
    },
    getSnapshot,
  }
}

export function inkPosition(
  pointer: Pick<PointerEvent, 'clientX' | 'clientY'>,
  layer: Pick<DOMRect, 'left' | 'top'>,
): [string, string] {
  return [`${pointer.clientX - layer.left}px`, `${pointer.clientY - layer.top}px`]
}
