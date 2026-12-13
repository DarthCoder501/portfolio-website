import { isIslandId, type IslandId } from '../content/route'
import type { VoyageEventBus } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'
import { classifyBoundary, createSprayPool, SPRAY_DURATION_MS, sprayBudget, type SprayDirection } from '../motion/spray'
import '../styles/ocean.css'

export function mountBoundaries(root: Document, events: VoyageEventBus) {
  const canvas = root.createElement('canvas')
  canvas.className = 'ocean-spray'; canvas.dataset.oceanSpray = ''; canvas.setAttribute('aria-hidden', 'true'); canvas.hidden = true
  let ctx: CanvasRenderingContext2D | null = null
  try { ctx = canvas.getContext('2d') } catch { /* static ocean */ }
  if (!ctx) return () => {}

  const drawCtx = ctx; root.body.append(canvas)
  const pool = createSprayPool(); const listeners = new AbortController()
  let reduced = matchMedia(getReducedMotionQuery()).matches; let hidden = root.hidden
  const initial = root.querySelector<HTMLElement>('.log-pose')?.dataset.island
  let current: IslandId | null = initial && isIslandId(initial) ? initial : null
  let activeDirection: SprayDirection | 0 = 0; let rafId: number | null = null

  const settle = () => {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null }
    activeDirection = 0; drawCtx.clearRect(0, 0, canvas.width, canvas.height); canvas.hidden = true
    delete canvas.dataset.sprayState; delete canvas.dataset.sprayTo
  }

  const startSpray = (to: IslandId, direction: SprayDirection) => {
    settle()
    const budget = sprayBudget(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1)
    canvas.width = budget.width; canvas.height = budget.height; pool.reset(budget.count, direction)
    activeDirection = direction; canvas.hidden = false; canvas.dataset.sprayState = 'active'; canvas.dataset.sprayTo = to
    const startedAt = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / SPRAY_DURATION_MS))
      drawCtx.clearRect(0, 0, canvas.width, canvas.height); drawCtx.fillStyle = '#9ec5d6'
      for (const p of pool.step(progress, canvas.width, canvas.height)) {
        drawCtx.globalAlpha = p.alpha; drawCtx.beginPath(); drawCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2); drawCtx.fill()
      }
      if (progress >= 1) settle()
      else rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
  }

  window.addEventListener('resize', settle, { signal: listeners.signal })
  const release = [
    events.on('island:change', ({ islandId }) => {
      if (current === null) { current = islandId; return }
      const prev = current; current = islandId
      if (reduced || hidden) return
      const action = classifyBoundary(prev, islandId, activeDirection)
      if (action.kind === 'spray') startSpray(islandId, action.direction)
      else settle()
    }),
    events.on('route:select', ({ islandId }) => { current = islandId; settle() }),
    events.on('motion:change', ({ reduced: next }) => { reduced = next; settle() }),
    events.on('visibility:change', ({ hidden: next }) => { hidden = next; settle() }),
    events.on('effect:cancel', ({ cause }) => { if (cause === 'dispose') dispose(); else settle() }),
  ]

  function dispose() { settle(); listeners.abort(); for (const off of release) off(); canvas.remove() }
  return dispose
}
