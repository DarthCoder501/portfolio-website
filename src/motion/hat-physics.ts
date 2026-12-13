export type HatStatus = 'idle' | 'flying' | 'settled'
export interface Rect { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
export type ViewportBounds = Rect
export type ObstacleRect = Rect
export type ExclusionRect = Rect
export interface FlingImpulse { readonly vx: number; readonly vy: number; readonly angularVelocity: number }
export interface HatState {
  readonly status: HatStatus
  readonly x: number; readonly y: number; readonly vx: number; readonly vy: number
  readonly angle: number; readonly angularVelocity: number; readonly elapsedMs: number
}
export interface HatPhysicsConfig {
  readonly width?: number; readonly height?: number; readonly restitution?: number
  readonly drag?: number; readonly angularDrag?: number; readonly minSpeed?: number
  readonly maxFlightMs?: number; readonly maxDtMs?: number
}
type ResolvedConfig = Required<HatPhysicsConfig>
type Limits = { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }
type Point = { x: number; y: number }
type Hit = { time: number; x?: number; y?: number }

export interface HatPhysicsEngine {
  getState(): HatState
  fling(impulseOrSeed?: FlingImpulse | number): HatState
  step(dtMs: number, bounds: ViewportBounds, obstacles?: readonly ObstacleRect[], exclusions?: readonly ExclusionRect[]): HatState
  clampToBounds(newBounds: ViewportBounds, obstacles?: readonly ObstacleRect[], exclusions?: readonly ExclusionRect[]): HatState
}

function clamp(v: number, min: number, max: number): number { return Math.min(Math.max(v, min), max) }
function isFiniteRect(r: Rect): boolean {
  return Number.isFinite(r.left) && Number.isFinite(r.top) && Number.isFinite(r.right) && Number.isFinite(r.bottom)
}
function isValidRect(r: Rect): boolean { return isFiniteRect(r) && r.right > r.left && r.bottom > r.top }
function contains(x: number, y: number, r: Rect): boolean {
  return x > r.left && x < r.right && y > r.top && y < r.bottom
}
function* forbidden(rects: readonly Rect[] | undefined, { width, height }: ResolvedConfig): Generator<Rect> {
  if (!rects) return
  for (const r of rects) if (isValidRect(r)) yield { ...r, left: r.left - width, top: r.top - height }
}

function resolveConfig(config: HatPhysicsConfig = {}): ResolvedConfig {
  const c: ResolvedConfig = {
    width: 48, height: 48, restitution: 0.72, drag: 1.6, angularDrag: 2.2, minSpeed: 24, maxFlightMs: 4500, maxDtMs: 32,
    ...config,
  }
  if ([c.width, c.height, c.maxFlightMs, c.maxDtMs].some(v => !Number.isFinite(v) || v <= 0)) {
    throw new RangeError('Dimensions and timing caps must be finite and > 0')
  }
  if (!Number.isFinite(c.restitution) || c.restitution <= 0 || c.restitution >= 1) {
    throw new RangeError('Restitution must be strictly in (0, 1)')
  }
  if ([c.drag, c.angularDrag, c.minSpeed].some(v => !Number.isFinite(v) || v < 0)) {
    throw new RangeError('Drag and minSpeed must be finite and >= 0')
  }
  return c
}

function normalizeBounds(bounds: ViewportBounds, w: number, h: number): Limits {
  if (!isFiniteRect(bounds)) throw new RangeError('Viewport bounds must be finite')
  const left = Math.min(bounds.left, bounds.right), right = Math.max(bounds.left, bounds.right)
  const top = Math.min(bounds.top, bounds.bottom), bottom = Math.max(bounds.top, bounds.bottom)
  return { minX: left, maxX: Math.max(left, right - w), minY: top, maxY: Math.max(top, bottom - h) }
}

function clear(point: Point, { minX, maxX, minY, maxY }: Limits, rects: readonly Rect[]): Point {
  const x = clamp(point.x, minX, maxX), y = clamp(point.y, minY, maxY)
  if (!rects.some(r => contains(x, y, r))) return { x, y }
  // Every free cell is bounded by these edges, including gaps between overlapping rectangles.
  const xs = rects.flatMap(r => [clamp(r.left, minX, maxX), clamp(r.right, minX, maxX)])
  const ys = rects.flatMap(r => [clamp(r.top, minY, maxY), clamp(r.bottom, minY, maxY)])
  let best = { x, y }, distance = Infinity
  const consider = (cx: number, cy: number) => {
    const d = Math.hypot(cx - x, cy - y)
    if (d < distance && !rects.some(r => contains(cx, cy, r))) {
      best = { x: cx, y: cy }; distance = d
    }
  }
  for (const cx of xs) consider(cx, y)
  for (const cy of ys) { consider(x, cy); for (const cx of xs) consider(cx, cy) }
  return best
}

function sweep({ x, y }: Point, dx: number, dy: number, b: Limits, rects: readonly Rect[]): Hit | undefined {
  let hit: Hit | undefined
  const left = (b.minX - x) / dx, top = (b.minY - y) / dy
  const tx = Math.max(left, (b.maxX - x) / dx), ty = Math.max(top, (b.maxY - y) / dy)
  if (tx < 1) hit = { time: tx, x: tx === left ? b.minX : b.maxX }
  if (ty < (hit?.time ?? 1)) hit = { time: ty, y: ty === top ? b.minY : b.maxY }
  for (const r of rects) {
    // A stationary axis spans all times only strictly inside its slab; touching gives NaN.
    const l = (r.left - x) / dx, rgt = (r.right - x) / dx, t = (r.top - y) / dy, btm = (r.bottom - y) / dy
    const nearX = Math.min(l, rgt), nearY = Math.min(t, btm), enter = Math.max(nearX, nearY)
    if (enter >= 0 && enter < Math.min(Math.max(l, rgt), Math.max(t, btm), hit?.time ?? 1)) {
      hit = nearX >= nearY ? { time: enter, x: nearX === l ? r.left : r.right } : { time: enter, y: nearY === t ? r.top : r.bottom }
    }
  }
  return hit
}

export function createFlingImpulse(seed: number): FlingImpulse {
  let s = (Number.isFinite(seed) ? Math.trunc(seed) : 1) >>> 0
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
  const angle = next() * Math.PI * 2, speed = 420 + next() * 200
  const spin = ((next(), s & 1) ? -1 : 1) * (180 + next() * 180)
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angularVelocity: spin }
}

export function createHatPhysics(
  initial: { readonly x: number; readonly y: number; readonly angle?: number },
  config?: HatPhysicsConfig,
): HatPhysicsEngine {
  const cfg = resolveConfig(config), initAngle = initial.angle ?? 0
  if (!Number.isFinite(initial.x) || !Number.isFinite(initial.y) || !Number.isFinite(initAngle)) {
    throw new RangeError('Initial position and angle must be finite')
  }
  let state: HatState = { status: 'idle', x: initial.x, y: initial.y, vx: 0, vy: 0, angle: initAngle, angularVelocity: 0, elapsedMs: 0 }

  return {
    getState: () => state,
    fling(impulseOrSeed = 1) {
      if (state.status === 'flying') return state
      const imp = typeof impulseOrSeed === 'number' ? createFlingImpulse(impulseOrSeed) : impulseOrSeed
      if (!Number.isFinite(imp.vx) || !Number.isFinite(imp.vy) || !Number.isFinite(imp.angularVelocity)) {
        throw new RangeError('Fling impulse must be finite')
      }
      state = { ...state, status: 'flying', vx: imp.vx, vy: imp.vy, angularVelocity: imp.angularVelocity, elapsedMs: 0 }
      return state
    },
    step(dtMs, bounds, obstacles, exclusions) {
      if (state.status !== 'flying' || !Number.isFinite(dtMs) || dtMs <= 0) return state
      const limits = normalizeBounds(bounds, cfg.width, cfg.height)
      const dt = Math.min(dtMs, cfg.maxDtMs), dtSec = dt / 1000, decay = Math.exp(-cfg.drag * dtSec)
      let vx = state.vx * decay, vy = state.vy * decay, angularVelocity = state.angularVelocity * Math.exp(-cfg.angularDrag * dtSec)
      const angle = state.angle + angularVelocity * dtSec, solids = [...forbidden(obstacles, cfg)]
      const start = clear(state, limits, solids), dx = vx * dtSec, dy = vy * dtSec
      const hit = sweep(start, dx, dy, limits, solids), time = hit?.time ?? 1
      const position = { x: clamp(hit?.x ?? start.x + dx * time, limits.minX, limits.maxX),
        y: clamp(hit?.y ?? start.y + dy * time, limits.minY, limits.maxY) }
      if (hit) {
        if (hit.x !== undefined) vx *= -cfg.restitution
        else vy *= -cfg.restitution
        angularVelocity *= cfg.restitution
      }
      const elapsedMs = state.elapsedMs + dt
      state = Math.hypot(vx, vy) <= cfg.minSpeed || elapsedMs >= cfg.maxFlightMs
        ? { status: 'settled', ...clear(position, limits, [...solids, ...forbidden(exclusions, cfg)]), vx: 0, vy: 0, angle, angularVelocity: 0, elapsedMs }
        : { status: 'flying', ...position, vx, vy, angle, angularVelocity, elapsedMs }
      return state
    },
    clampToBounds(newBounds, obstacles, exclusions) {
      const limits = normalizeBounds(newBounds, cfg.width, cfg.height)
      const solids = [...forbidden(obstacles, cfg)]
      state = { ...state, ...clear(clear(state, limits, solids), limits, [...solids, ...forbidden(exclusions, cfg)]) }
      return state
    },
  }
}
