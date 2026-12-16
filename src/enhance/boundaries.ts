import { isIslandId, type IslandId } from '../content/route'
import type { VoyageEventBus } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'
import {
  classifyBoundary,
  createSeaMistPool,
  MIST_PALETTE,
  MOBILE_SEA_MIST_PARTICLES,
  seaMistBudget,
  type MistColor,
  type SprayDirection,
} from '../motion/spray'
import '../styles/ocean.css'

const MIST_SPRITE_SIZE = 96
const BRUSH_FADE_MS = 360
const GRAINS = Array.from({ length: 40 }, (_, index) => ({
  release: ((index * 13) % 41) / 41,
  spread: ((index * 17) % 41) / 41,
  lift: ((index * 19) % 41) / 41,
  size: 1.15 + ((index * 7) % 11) / 7,
}))
const MIST_RGB: Record<MistColor, string> = {
  '#faf1da': '250, 241, 218',
  '#d8eff3': '216, 239, 243',
  '#c2e5eb': '194, 229, 235',
}

function createMistSprites(root: Document): Record<MistColor, HTMLCanvasElement> | null {
  try {
    const sprites = {} as Record<MistColor, HTMLCanvasElement>
    for (const color of MIST_PALETTE) {
      const sprite = root.createElement('canvas')
      sprite.width = MIST_SPRITE_SIZE
      sprite.height = MIST_SPRITE_SIZE
      const sCtx = sprite.getContext('2d')
      if (!sCtx || typeof sCtx.createRadialGradient !== 'function') return null

      const rgb = MIST_RGB[color]
      const puffs: readonly [number, number, number, number, number, number][] = [
        [48, 48, 44, 0.84, 0.50, 0.18],
        [32, 46, 32, 0.56, 0.26, 0.08],
        [64, 50, 30, 0.52, 0.24, 0.08],
        [46, 34, 26, 0.40, 0.18, 0.05],
      ]
      for (const [cx, cy, r, s0, s1, s2] of puffs) {
        const grad = sCtx.createRadialGradient(cx, cy, 0, cx, cy, r)
        grad.addColorStop(0, `rgba(${rgb}, ${s0})`)
        grad.addColorStop(0.35, `rgba(${rgb}, ${s1})`)
        grad.addColorStop(0.7, `rgba(${rgb}, ${s2})`)
        grad.addColorStop(1, `rgba(${rgb}, 0)`)
        sCtx.fillStyle = grad
        sCtx.beginPath()
        sCtx.arc(cx, cy, r, 0, Math.PI * 2)
        sCtx.fill()
      }
      sprites[color] = sprite
    }
    return sprites
  } catch {
    return null
  }
}

export function mountBoundaries(root: Document, events: VoyageEventBus) {
  const canvas = root.createElement('canvas')
  canvas.className = 'ocean-spray'
  canvas.dataset.oceanSpray = ''
  canvas.setAttribute('aria-hidden', 'true')
  canvas.hidden = true
  let ctx: CanvasRenderingContext2D | null = null
  try { ctx = canvas.getContext('2d') } catch { /* static ocean */ }
  if (!ctx) return () => {}

  const drawCtx = ctx
  const sprites = typeof drawCtx.drawImage === 'function' ? createMistSprites(root) : null
  root.body.append(canvas)

  const pool = createSeaMistPool()
  const listeners = new AbortController()
  let reduced = matchMedia(getReducedMotionQuery()).matches
  let hidden = root.hidden
  const initial = root.querySelector<HTMLElement>('.log-pose')?.dataset.island
  let current: IslandId | null = initial && isIslandId(initial) ? initial : null
  let activeDirection: SprayDirection | 0 = 0
  let rafId: number | null = null
  let lastTimestamp: number | null = null
  let currentDpr = 1
  let disposed = false
  let brushX = 0
  let brushY = 0
  let brushRemaining = 0

  const syncBudget = () => {
    const budget = seaMistBudget(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1)
    canvas.width = budget.width
    canvas.height = budget.height
    currentDpr = budget.dpr
    pool.configure(budget.count)
  }

  const renderFrame = (dtMs: number) => {
    const frame = pool.step(dtMs, canvas.width, canvas.height)
    drawCtx.clearRect(0, 0, canvas.width, canvas.height)
    brushRemaining = Math.max(0, brushRemaining - dtMs)
    const grainCount = frame.count === MOBILE_SEA_MIST_PARTICLES ? 16 : GRAINS.length

    for (let i = 0; i < frame.count; i += 1) {
      const p = frame.particles[i]
      if (p.alpha <= 0.004) continue

      if (p.kind === 'wisp') {
        const rx = p.radius * p.stretchX * currentDpr
        const ry = p.radius * p.stretchY * currentDpr
        const brush = brushRemaining > 0
          ? Math.max(0, 1 - Math.hypot((p.x - brushX) / (rx * 0.75), (p.y - brushY) / (ry + 24 * currentDpr)))
            * (brushRemaining / BRUSH_FADE_MS)
          : 0
        const breakup = Math.max(p.disintegration, brush * 0.86)
        // Side wisps shed out toward open water. Foreground wisps trail with the wind.
        const tail = p.zone === 'bottom'
          ? Math.sign(p.vx) * -1
          : p.x < canvas.width / 2 ? -1 : 1
        const coreRadius = rx * (1 - breakup * 0.37)
        const coreX = p.x - tail * rx * breakup * 0.20

        drawCtx.globalAlpha = p.alpha * (1 - breakup * 0.22)
        if (sprites) {
          drawCtx.drawImage(sprites[p.color], coreX - coreRadius, p.y - ry, coreRadius * 2, ry * 2)
        } else {
          drawCtx.fillStyle = p.color
          drawCtx.beginPath()
          drawCtx.arc(coreX, p.y, Math.max(1, p.radius * currentDpr * (1 - breakup * 0.37)), 0, Math.PI * 2)
          drawCtx.fill()
        }

        // Stagger release across the same edge so the grains thin out as they drift away.
        drawCtx.fillStyle = p.color
        const phase = Math.floor(p.phase * GRAINS.length / (Math.PI * 2))
        for (let j = 0; j < grainCount; j += 1) {
          const grain = GRAINS[(j + phase) % GRAINS.length]
          const drift = breakup * 1.4 - grain.release * 0.68
          if (drift <= 0 || drift >= 1) continue

          const x = p.x + tail * rx * (0.27 + grain.spread * 0.24 + drift * (0.20 + grain.spread * 0.64))
          const y = p.y + ry * ((grain.lift - 0.5) * (0.9 + drift * 1.3) - drift * 0.56)
          const size = grain.size * (1 - drift * 0.55) * currentDpr
          const grainAlpha = (0.85 + grain.lift * 0.65) * p.alpha
          drawCtx.globalAlpha = Math.min(0.58, grainAlpha) * Math.min(1, drift * 7) * (1 - drift)
          drawCtx.fillRect(x, y, size * (1 + grain.spread * 0.66), size)
        }
      } else {
        const r = p.radius * currentDpr
        drawCtx.fillStyle = p.color
        if (p.zone !== 'center' && p.radius >= 2) {
          drawCtx.globalAlpha = p.alpha * 0.26
          drawCtx.beginPath()
          drawCtx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2)
          drawCtx.fill()
        }
        drawCtx.globalAlpha = p.alpha
        drawCtx.beginPath()
        drawCtx.arc(p.x, p.y, r, 0, Math.PI * 2)
        drawCtx.fill()

        if (p.disintegration > 0.25 || frame.gustStrength > 0.15) {
          const trailShift = (4 + 6 * p.disintegration) * currentDpr
          const dirSign = p.vx >= 0 ? -1 : 1
          drawCtx.globalAlpha = p.alpha * 0.55
          drawCtx.beginPath()
          drawCtx.arc(
            p.x + dirSign * trailShift,
            p.y + trailShift * 0.45,
            Math.max(0.5, r * 0.55),
            0,
            Math.PI * 2,
          )
          drawCtx.fill()
        }
      }
    }

    drawCtx.globalAlpha = 1
    if (frame.gustStrength <= 0 && activeDirection !== 0) {
      activeDirection = 0
      canvas.dataset.sprayState = 'ambient'
      delete canvas.dataset.sprayTo
    }
  }

  const pause = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
    lastTimestamp = null
    brushRemaining = 0
    activeDirection = 0
    pool.calmGust()
    drawCtx.clearRect(0, 0, canvas.width, canvas.height)
    canvas.hidden = true
    delete canvas.dataset.sprayState
    delete canvas.dataset.sprayTo
  }

  const tick = (now: number) => {
    if (disposed || reduced || hidden) {
      pause()
      return
    }
    const dtMs = lastTimestamp === null ? 16 : Math.max(0, now - lastTimestamp)
    lastTimestamp = now
    renderFrame(dtMs)
    rafId = requestAnimationFrame(tick)
  }

  const startLoop = () => {
    if (disposed || reduced || hidden || rafId !== null) return
    syncBudget()
    canvas.hidden = false
    canvas.dataset.sprayState = activeDirection !== 0 ? 'gust' : 'ambient'
    renderFrame(0)
    lastTimestamp = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  const calmGust = () => {
    activeDirection = 0
    pool.calmGust()
    delete canvas.dataset.sprayTo
    if (!disposed && !reduced && !hidden) {
      startLoop()
      canvas.dataset.sprayState = 'ambient'
    }
  }

  const startGust = (to: IslandId, direction: SprayDirection) => {
    if (disposed || reduced || hidden) return
    activeDirection = direction
    pool.triggerGust(direction)
    canvas.dataset.sprayTo = to
    if (rafId === null) {
      startLoop()
    } else {
      canvas.hidden = false
      canvas.dataset.sprayState = 'gust'
    }
  }

  const onResize = () => {
    if (disposed || reduced || hidden) return
    syncBudget()
    renderFrame(0)
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || canvas.hidden || root.documentElement.hasAttribute('data-map-open')) return
    if (event.target instanceof Element && event.target.closest('header, .log-pose, [data-voyage-stage], a, button')) return
    brushX = event.clientX * currentDpr
    brushY = event.clientY * currentDpr
    brushRemaining = BRUSH_FADE_MS
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true, signal: listeners.signal })
  window.addEventListener('resize', onResize, { signal: listeners.signal })
  const release = [
    events.on('island:change', ({ islandId }) => {
      if (current === null) { current = islandId; return }
      const prev = current; current = islandId
      if (reduced || hidden) return
      const action = classifyBoundary(prev, islandId, activeDirection)
      if (action.kind === 'spray') startGust(islandId, action.direction)
      else calmGust()
    }),
    events.on('route:select', ({ islandId }) => {
      current = islandId
      calmGust()
    }),
    events.on('motion:change', ({ reduced: next }) => {
      reduced = next
      if (reduced) pause()
      else if (!hidden) startLoop()
    }),
    events.on('visibility:change', ({ hidden: next }) => {
      hidden = next
      if (hidden) pause()
      else if (!reduced) startLoop()
    }),
    events.on('effect:cancel', ({ cause }) => {
      if (cause === 'dispose') dispose()
      else if (cause === 'reduced-motion' || cause === 'hidden') pause()
      else calmGust()
    }),
  ]

  if (!reduced && !hidden) startLoop()

  function dispose() {
    if (disposed) return
    disposed = true
    pause()
    listeners.abort()
    for (const off of release) off()
    canvas.remove()
  }
  return dispose
}
