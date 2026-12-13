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
type Body = { x: number; y: number; vx: number; vy: number; angularVelocity: number }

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
function overlaps(x: number, y: number, w: number, h: number, r: Rect): boolean {
  return x < r.right && x + w > r.left && y < r.bottom && y + h > r.top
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

function resolveExclusions(
  startX: number, startY: number, w: number, h: number, limits: Limits, exclusions?: readonly ExclusionRect[],
): { x: number; y: number } {
  const x = clamp(startX, limits.minX, limits.maxX), y = clamp(startY, limits.minY, limits.maxY)
  if (!exclusions) return { x, y }
  const active = exclusions.filter(isValidRect)
  const hit = active.find(r => overlaps(x, y, w, h, r))
  if (!hit) return { x, y }
  const candidates = [
    { x: hit.left - w, y }, { x: hit.right, y }, { x, y: hit.top - h }, { x, y: hit.bottom },
    { x: limits.minX, y: limits.minY }, { x: limits.maxX, y: limits.minY },
    { x: limits.minX, y: limits.maxY }, { x: limits.maxX, y: limits.maxY },
  ].filter(p =>
    p.x >= limits.minX && p.x <= limits.maxX && p.y >= limits.minY && p.y <= limits.maxY &&
    !active.some(r => overlaps(p.x, p.y, w, h, r)),
  )
  if (candidates.length === 0) return { x, y }
  candidates.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
  return candidates[0]
}

function bounceAxis(body: Body, axis: 'x' | 'y', min: number, max: number, e: number): void {
  const vKey = axis === 'x' ? 'vx' : 'vy'
  if (body[axis] < min) {
    body[axis] = min
    if (body[vKey] < 0) { body[vKey] = -body[vKey] * e; body.angularVelocity *= e }
  } else if (body[axis] > max) {
    body[axis] = max
    if (body[vKey] > 0) { body[vKey] = -body[vKey] * e; body.angularVelocity *= e }
  }
}

function resolveObstacles(body: Body, cfg: ResolvedConfig, obstacles?: readonly ObstacleRect[]): void {
  if (!obstacles) return
  for (const obs of obstacles) {
    if (!isValidRect(obs) || !overlaps(body.x, body.y, cfg.width, cfg.height, obs)) continue
    const left = body.x + cfg.width - obs.left, right = obs.right - body.x
    const top = body.y + cfg.height - obs.top, bottom = obs.bottom - body.y
    if (Math.min(left, right) <= Math.min(top, bottom)) {
      if (left <= right) { body.x -= left; if (body.vx > 0) { body.vx = -body.vx * cfg.restitution; body.angularVelocity *= cfg.restitution } }
      else { body.x += right; if (body.vx < 0) { body.vx = -body.vx * cfg.restitution; body.angularVelocity *= cfg.restitution } }
    } else if (top <= bottom) {
      body.y -= top; if (body.vy > 0) { body.vy = -body.vy * cfg.restitution; body.angularVelocity *= cfg.restitution }
    } else {
      body.y += bottom; if (body.vy < 0) { body.vy = -body.vy * cfg.restitution; body.angularVelocity *= cfg.restitution }
    }
  }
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
      const vx = state.vx * decay, vy = state.vy * decay
      const angularVelocity = state.angularVelocity * Math.exp(-cfg.angularDrag * dtSec)
      const body: Body = { x: state.x + vx * dtSec, y: state.y + vy * dtSec, vx, vy, angularVelocity }
      const angle = state.angle + body.angularVelocity * dtSec
      bounceAxis(body, 'x', limits.minX, limits.maxX, cfg.restitution)
      bounceAxis(body, 'y', limits.minY, limits.maxY, cfg.restitution)
      resolveObstacles(body, cfg, obstacles)
      body.x = clamp(body.x, limits.minX, limits.maxX); body.y = clamp(body.y, limits.minY, limits.maxY)
      const elapsedMs = state.elapsedMs + dt
      if (Math.hypot(body.vx, body.vy) <= cfg.minSpeed || elapsedMs >= cfg.maxFlightMs) {
        const resting = resolveExclusions(body.x, body.y, cfg.width, cfg.height, limits, exclusions)
        state = { status: 'settled', x: resting.x, y: resting.y, vx: 0, vy: 0, angle, angularVelocity: 0, elapsedMs }
        return state
      }
      state = { status: 'flying', x: body.x, y: body.y, vx: body.vx, vy: body.vy, angle, angularVelocity: body.angularVelocity, elapsedMs }
      return state
    },
    clampToBounds(newBounds, obstacles, exclusions) {
      const limits = normalizeBounds(newBounds, cfg.width, cfg.height)
      const body: Body = { x: clamp(state.x, limits.minX, limits.maxX), y: clamp(state.y, limits.minY, limits.maxY), vx: 0, vy: 0, angularVelocity: 0 }
      resolveObstacles(body, cfg, obstacles)
      const resting = resolveExclusions(body.x, body.y, cfg.width, cfg.height, limits, exclusions)
      state = { ...state, x: resting.x, y: resting.y }
      return state
    },
  }
}
