import type { VoyageEventBus } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'
import '../styles/ink.css'

interface FluidDrop {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  maxRadius: number
  lifePermille: number
}

function getDrawingContext(canvas: HTMLCanvasElement) {
  try {
    return canvas.getContext('2d')
  } catch {
    // Canvas may be disabled by the browser. Keep the sketch visible.
  }
}

/**
 * Full-portrait liquid cursor ink reveal on every Wanted Poster — NO "Color portrait" button.
 * Pre-decodes the color artwork and activates immediately on pointerenter / pointermove /
 * pointerdown anywhere across the portrait frame.
 */
export function mountPosters(root: Document, events: VoyageEventBus) {
  const preference = globalThis.matchMedia?.(getReducedMotionQuery())
  const isNarrowViewport = () => window.innerWidth <= 640
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const cleanups: Array<() => void> = []
  const resetReveals: Array<() => void> = []
  const reveals = new Map<Element, (x: number, y: number) => void>()
  let hover: PointerEvent | null = null
  let hoveredSheet: Element | null = null
  let scrollFrame = 0

  const portraits = [...root.querySelectorAll<HTMLElement>('[data-poster-portrait]')]

  for (const portrait of portraits) {
    const sketch = portrait.querySelector<HTMLImageElement>('img:not([data-poster-reveal])')
    const color = portrait.querySelector<HTMLImageElement>('img[data-poster-reveal]')
    const sheet = portrait.closest<HTMLElement>('.wanted-sheet') ?? portrait
    if (!sketch || !color) continue

    // Pre-decode so the color portrait paints on the very first hover frame
    void color.decode?.().catch(() => {})

    const canvas = root.createElement('canvas')
    canvas.className = 'liquid-reveal-canvas'
    canvas.setAttribute('aria-hidden', 'true')

    const ctx = getDrawingContext(canvas)
    if (ctx) {
      portrait.append(canvas)
      portrait.dataset.ink = 'liquid'
    } else {
      portrait.dataset.ink = 'sketch'
    }

    const drops: FluidDrop[] = []
    let pointerActive = false
    let cursorX = 0
    let cursorY = 0
    let smoothX = 0
    let smoothY = 0
    let rafId: number | null = null

    const clear = () => {
      pointerActive = false
      drops.length = 0
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      delete portrait.dataset.inkPointer
      portrait.style.removeProperty('--ink-x')
      portrait.style.removeProperty('--ink-y')
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    const syncCanvasSize = () => {
      const dpr = Math.min(isNarrowViewport() ? 1.5 : 2, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round(portrait.clientWidth * dpr))
      const h = Math.max(1, Math.round(portrait.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
    }

    const drawFluid = (ctx: CanvasRenderingContext2D) => {
      if (!color.complete || !color.naturalWidth) {
        rafId = null
        return
      }
      syncCanvasSize()
      const w = canvas.width
      const h = canvas.height
      const scaleX = w / Math.max(1, portrait.clientWidth)
      const scaleY = h / Math.max(1, portrait.clientHeight)

      smoothX += (cursorX - smoothX) * 0.34
      smoothY += (cursorY - smoothY) * 0.34

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.x += d.vx
        d.y += d.vy
        d.vx *= 0.92
        d.vy *= 0.92
        d.lifePermille -= pointerActive ? 14 : 36
        d.radius = d.maxRadius * Math.sin((d.lifePermille / 1000) * Math.PI * 0.72)
        if (d.lifePermille <= 20) drops.splice(i, 1)
      }

      ctx.clearRect(0, 0, w, h)
      if (!pointerActive && drops.length === 0) {
        rafId = null
        return
      }

      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      const now = performance.now() * 0.005

      if (pointerActive) {
        const cx = smoothX * scaleX
        const cy = smoothY * scaleY
        const baseR = Math.min(w, h) * 0.38
        ctx.beginPath()
        for (const [step, angle] of Array.from({ length: 29 }, (_, index) => (index / 28) * Math.PI * 2).entries()) {
          const wobble = 1 + 0.13 * Math.sin(angle * 3 + now) + 0.08 * Math.cos(angle * 5 - now * 1.3)
          const px = cx + Math.cos(angle) * baseR * wobble
          const py = cy + Math.sin(angle) * baseR * wobble
          if (step === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fill()
      }

      for (const d of drops) {
        const r = Math.max(1, d.radius * scaleX)
        ctx.beginPath()
        ctx.arc(d.x * scaleX, d.y * scaleY, r, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalCompositeOperation = 'source-in'
      ctx.drawImage(color, 0, 0, w, h)
      ctx.restore()

      rafId = requestAnimationFrame(() => drawFluid(ctx))
    }

    const startFluid = () => {
      if (ctx && rafId === null) rafId = requestAnimationFrame(() => drawFluid(ctx))
    }

    const spawnAt = (clientX: number, clientY: number, burst = false) => {
      if (preference?.matches) return
      const rect = portrait.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const x = Math.min(0.9, Math.max(0.1, (clientX - rect.left) / rect.width))
      const y = Math.min(0.9, Math.max(0.1, (clientY - rect.top) / rect.height))
      portrait.style.setProperty('--ink-x', `${x * 100}%`)
      portrait.style.setProperty('--ink-y', `${y * 100}%`)
      portrait.dataset.inkPointer = ''

      const localX = x * portrait.clientWidth
      const localY = y * portrait.clientHeight
      const dx = pointerActive ? localX - cursorX : 0
      const dy = pointerActive ? localY - cursorY : 0
      cursorX = localX
      cursorY = localY
      if (!pointerActive) {
        smoothX = localX
        smoothY = localY
      }
      pointerActive = true

      const count = burst ? 6 : 2
      drops.push(...Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2
        const spread = burst ? 1.5 + Math.random() * 2.2 : 0.35 + Math.random() * 0.85
        return {
          x: localX + (Math.random() - 0.5) * 12,
          y: localY + (Math.random() - 0.5) * 12,
          vx: dx * 0.14 + Math.cos(angle) * spread,
          vy: dy * 0.14 + Math.sin(angle) * spread,
          radius: 14,
          maxRadius: burst ? 42 + Math.random() * 26 : 28 + Math.random() * 20,
          lifePermille: 1000,
        }
      }))
      const maxDrops = isNarrowViewport() ? 18 : 42
      drops.splice(0, drops.length - maxDrops)
      startFluid()
    }

    color.addEventListener('load', () => { if (pointerActive) startFluid() }, options)
    reveals.set(sheet, (x, y) => spawnAt(x, y, true))
    sheet.addEventListener('pointerenter', (event: PointerEvent) => {
      if (event.pointerType !== 'touch') spawnAt(event.clientX, event.clientY, true)
    }, options)
    sheet.addEventListener('pointermove', (event: PointerEvent) => {
      spawnAt(event.clientX, event.clientY)
    }, options)
    sheet.addEventListener('pointerdown', (event: PointerEvent) => {
      spawnAt(event.clientX, event.clientY, true)
    }, options)

    const leave = () => {
      pointerActive = false
      delete portrait.dataset.inkPointer
    }
    sheet.addEventListener('pointerleave', leave, options)
    sheet.addEventListener('pointercancel', leave, options)
    sheet.addEventListener('pointerup', (event: PointerEvent) => {
      if (event.pointerType === 'touch') leave()
    }, options)
    root.addEventListener('voyage:progress', () => {
      if (sheet.closest('[inert]')) clear()
    }, options)

    resetReveals.push(clear)
    cleanups.push(() => {
      clear()
      delete portrait.dataset.ink
      canvas.remove()
    })
  }

  root.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return
    hover = event
    hoveredSheet = event.target instanceof Element ? event.target.closest('.wanted-sheet') : null
  }, options)
  root.documentElement.addEventListener('pointerleave', () => {
    hover = null
    hoveredSheet = null
  }, options)
  window.addEventListener('scroll', () => {
    if (!hover || scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      if (!hover) return
      const { clientX, clientY } = hover
      const sheet = root.elementFromPoint(clientX, clientY)?.closest('.wanted-sheet') ?? null
      if (sheet && sheet !== hoveredSheet) reveals.get(sheet)?.(clientX, clientY)
      hoveredSheet = sheet
    })
  }, { ...options, capture: true, passive: true })

  const settle = () => {
    hoveredSheet = null
    for (const clear of resetReveals) clear()
  }

  const release = [
    events.on('motion:change', ({ reduced }) => { if (reduced) settle() }),
    events.on('visibility:change', settle),
    events.on('route:select', settle),
    events.on('effect:cancel', ({ cause }) => { if (cause === 'dispose') dispose(); else settle() }),
  ]

  function dispose() {
    listeners.abort()
    cancelAnimationFrame(scrollFrame)
    for (const off of release) off()
    for (const fn of cleanups) fn()
    cleanups.length = 0
  }

  return dispose
}
