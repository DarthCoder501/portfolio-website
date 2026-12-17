import type { VoyageEventBus } from './registry'
import {
  createInkHintTracker,
  INK_HINT_STORAGE_KEY,
  type InkHintPhase,
  type InkHintSnapshot,
} from '../motion/ink'
import { getReducedMotionQuery } from '../motion/preferences'
import '../styles/ink.css'

interface FluidDrop {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  maxRadius: number
  lifeUnits: number
}

function getDrawingContext(canvas: HTMLCanvasElement) {
  try {
    return canvas.getContext('2d')
  } catch {
    // Leave the sketch in place when canvas is unavailable.
  }
  return null
}

function readHintDismissed(): boolean {
  try {
    return globalThis.sessionStorage.getItem(INK_HINT_STORAGE_KEY) === '1'
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return false
}

function persistHintDismissed(): void {
  try {
    globalThis.sessionStorage.setItem(INK_HINT_STORAGE_KEY, '1')
  } catch {
    /* ignore unavailable sessionStorage */
  }
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = doc.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
  return el
}

function createInkHintElement(doc: Document, dismissed: boolean): HTMLDivElement {
  const hint = doc.createElement('div')
  hint.className = 'poster-ink-hint'
  hint.dataset.posterInkHint = dismissed ? 'dismissed' : 'visible'
  hint.setAttribute('aria-hidden', 'true')

  const badge = doc.createElement('span')
  badge.className = 'poster-ink-hint-badge'

  const icon = createSvgElement(doc, 'svg', {
    class: 'poster-ink-hint-icon',
    viewBox: '0 0 24 24',
    width: '14',
    height: '14',
    fill: 'none',
    focusable: 'false',
    'aria-hidden': 'true',
  })
  icon.append(
    createSvgElement(doc, 'path', {
      d: 'M12 3.2 C12 3.2 7.2 9.1 7.2 13.1 A4.8 4.8 0 0 0 16.8 13.1 C16.8 9.1 12 3.2 12 3.2 Z',
      fill: '#251e1a',
      stroke: '#251e1a',
      'stroke-width': '1.6',
      'stroke-linejoin': 'round',
    }),
    createSvgElement(doc, 'path', {
      d: 'M10.4 13.4 C10.4 12.1 11.4 11.2 12.6 11.4 C13.7 11.6 14.1 12.8 13.4 13.8 C12.8 14.6 11.5 14.7 10.8 14',
      stroke: '#faf1da',
      'stroke-width': '1.4',
      'stroke-linecap': 'round',
    }),
    createSvgElement(doc, 'path', {
      d: 'M5.2 18.6 C7.4 20.5 16.6 20.5 18.8 18.6',
      stroke: '#251e1a',
      'stroke-width': '1.7',
      'stroke-linecap': 'round',
    }),
    createSvgElement(doc, 'circle', {
      cx: '18.2',
      cy: '7.2',
      r: '1.4',
      fill: '#251e1a',
    }),
  )
  badge.append(icon)

  const copy = doc.createElement('span')
  copy.className = 'poster-ink-hint-copy'

  const fine = doc.createElement('span')
  fine.className = 'poster-ink-hint-fine'
  fine.textContent = 'Swirl to ink'

  const coarse = doc.createElement('span')
  coarse.className = 'poster-ink-hint-coarse'
  coarse.textContent = 'Touch & drag to ink'

  copy.append(fine, coarse)
  hint.append(badge, copy)
  return hint
}

/**
 * Full-portrait liquid cursor ink reveal on every Wanted Poster — NO "Color portrait" button.
 * Pre-decodes the color artwork and activates immediately on pointerenter / pointermove /
 * pointerdown anywhere across the portrait frame.
 */
export function mountPosters(root: Document, events: VoyageEventBus) {
  // Include the closing point so the final segment meets the first one.
  const outlineAngles = Array.from({ length: 29 }, (_, step) => (step / 28) * Math.PI * 2)
  // Keep the live media query when available; older browsers get an empty fallback.
  const preference: Partial<MediaQueryList> = Object(globalThis.matchMedia?.(getReducedMotionQuery()))
  const isNarrowViewport = () => window.innerWidth <= 640
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const cleanups: Array<() => void> = []
  const resetReveals: Array<() => void> = []
  const reveals = new Map<Element, (x: number, y: number) => void>()
  const hintEntries: Array<{ readonly id: string; readonly el: HTMLElement }> = []
  let persistedDismissed = readHintDismissed()
  const hintTracker = createInkHintTracker({ initialDismissed: persistedDismissed })
  let hover: PointerEvent | null = null
  let hoveredSheet: Element | null = null
  let scrollFrame = 0

  const isReducedMotion = () =>
    preference.matches || root.documentElement.dataset.motion === 'reduced'

  const syncHintUi = (snapshot: InkHintSnapshot) => {
    if (snapshot.dismissed) {
      if (!persistedDismissed) {
        persistedDismissed = true
        persistHintDismissed()
      }
      for (const { el } of hintEntries) {
        el.dataset.posterInkHint = 'dismissed'
        delete el.dataset.posterInkHintActive
      }
      return
    }

    for (const { id, el } of hintEntries) {
      if (snapshot.activePosterId === id) {
        el.dataset.posterInkHintActive = ''
      } else {
        delete el.dataset.posterInkHintActive
      }
    }
  }

  const portraits = [...root.querySelectorAll<HTMLElement>('[data-poster-portrait]')]

  for (const portrait of portraits) {
    const sketch = portrait.querySelector<HTMLImageElement>('img:not([data-poster-reveal])')
    const color = portrait.querySelector<HTMLImageElement>('img[data-poster-reveal]')
    const sheet = portrait.closest<HTMLElement>('.wanted-sheet') ?? portrait
    if (!sketch || !color) continue

    const posterId = portrait.dataset.posterPortrait || String(hintEntries.length)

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

    const hint = createInkHintElement(root, hintTracker.isDismissed())
    portrait.append(hint)
    hintEntries.push({ id: posterId, el: hint })

    const drops: FluidDrop[] = []
    let pointerActive = false
    let cursorX = 0
    let cursorY = 0
    let smoothX = 0
    let smoothY = 0
    let rafId: number | null = null

    const isInsidePortrait = (clientX: number, clientY: number): boolean => {
      const rect = portrait.getBoundingClientRect()
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      )
    }

    const recordHintPointer = (event: PointerEvent) => {
      if (isReducedMotion()) return
      const { clientX: x, clientY: y } = event
      const insidePortrait = isInsidePortrait(x, y)
      const snapshot = hintTracker.record({
        phase: event.type.slice('pointer'.length) as InkHintPhase,
        pointerType: event.pointerType,
        x,
        y,
        timeMs: performance.now(),
        insidePortrait,
        posterId,
      })
      syncHintUi(snapshot)
    }

    const clear = () => {
      pointerActive = false
      drops.length = 0
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = null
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
        // Thousandths keep the fade cutoff exact across mixed hover and exit frames.
        d.lifeUnits -= pointerActive ? 14 : 36
        d.radius = d.maxRadius * Math.sin((d.lifeUnits / 1000) * Math.PI * 0.72)
        if (d.lifeUnits <= 20) drops.splice(i, 1)
      }

      ctx.clearRect(0, 0, w, h)
      if (!pointerActive && drops.length === 0) {
        rafId = null
        return
      }

      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      const now = performance.now() * 0.005

      if (pointerActive) {
        const cx = smoothX * scaleX
        const cy = smoothY * scaleY
        const baseR = Math.min(w, h) * 0.38
        ctx.beginPath()
        for (const [step, angle] of outlineAngles.entries()) {
          const wobble = 1 + 0.13 * Math.sin(angle * 3 + now) + 0.08 * Math.cos(angle * 5 - now * 1.3)
          const px = cx + Math.cos(angle) * baseR * wobble
          const py = cy + Math.sin(angle) * baseR * wobble
          if (step === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fillStyle = '#000'
        ctx.fill()
      }

      for (const d of drops) {
        const r = Math.max(1, d.radius * scaleX)
        ctx.beginPath()
        ctx.arc(d.x * scaleX, d.y * scaleY, r, 0, Math.PI * 2)
        ctx.fillStyle = '#000'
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
      if (preference.matches) return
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
      const spawned = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2
        const spread = burst ? 1.5 + Math.random() * 2.2 : 0.35 + Math.random() * 0.85
        return {
          x: localX + (Math.random() - 0.5) * 12,
          y: localY + (Math.random() - 0.5) * 12,
          vx: dx * 0.14 + Math.cos(angle) * spread,
          vy: dy * 0.14 + Math.sin(angle) * spread,
          radius: 14,
          maxRadius: burst ? 42 + Math.random() * 26 : 28 + Math.random() * 20,
          lifeUnits: 1000,
        }
      })
      drops.push(...spawned)
      const maxDrops = isNarrowViewport() ? 18 : 42
      drops.splice(0, drops.length - maxDrops)
      startFluid()
    }

    color.addEventListener('load', () => { if (pointerActive) startFluid() }, options)
    reveals.set(sheet, (x, y) => spawnAt(x, y, true))
    sheet.addEventListener('pointerenter', (event: PointerEvent) => {
      if (event.pointerType !== 'touch') {
        spawnAt(event.clientX, event.clientY, true)
        recordHintPointer(event)
      }
    }, options)
    sheet.addEventListener('pointermove', (event: PointerEvent) => {
      spawnAt(event.clientX, event.clientY)
      recordHintPointer(event)
    }, options)
    sheet.addEventListener('pointerdown', (event: PointerEvent) => {
      spawnAt(event.clientX, event.clientY, true)
      recordHintPointer(event)
    }, options)

    const leave = () => {
      pointerActive = false
      delete portrait.dataset.inkPointer
      startFluid()
    }
    sheet.addEventListener('pointerleave', (event: Event) => {
      recordHintPointer(event as PointerEvent)
      leave()
    }, options)
    sheet.addEventListener('pointercancel', (event: Event) => {
      recordHintPointer(event as PointerEvent)
      leave()
    }, options)
    sheet.addEventListener('pointerup', (event: PointerEvent) => {
      recordHintPointer(event)
      if (event.pointerType === 'touch') leave()
    }, options)
    root.addEventListener('voyage:progress', () => {
      if (sheet.closest('[inert]')) {
        clear()
        if (hintTracker.getSnapshot().activePosterId === posterId) {
          syncHintUi(hintTracker.resetAttempt())
        }
      }
    }, options)

    resetReveals.push(clear)
    cleanups.push(() => {
      clear()
      delete portrait.dataset.ink
      canvas.remove()
      hint.remove()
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
      if (sheet && sheet !== hoveredSheet) {
        syncHintUi(hintTracker.resetAttempt())
        reveals.get(sheet)?.(clientX, clientY)
      }
      hoveredSheet = sheet
    })
  }, { ...options, capture: true, passive: true })

  const settle = () => {
    hoveredSheet = null
    syncHintUi(hintTracker.resetAttempt())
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
    hintEntries.length = 0
  }

  return dispose
}
