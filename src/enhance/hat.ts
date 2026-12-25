import type { EnhancementContext, EnhancementHandle } from './registry'
import { createHatPhysics, type FlingImpulse, type HatState, type HatStatus, type Rect } from '../motion/hat-physics'
import { createMotionRuntime } from '../motion/runtime'
import '../styles/hat.css'

const HAT_SIZE = 48, MIN_INSET = 12, EXCLUSION_MARGIN = 4, SCROLL_SETTLE_PX = 40
const OBSTACLE_SELECTOR = 'main h1, main h2, .wanted-sheet, .poster-dossier, [data-strip="recognition"], [data-project], [data-art-slot="voyage"], [data-art-slot="island"], #contact > div, #contact > ul, #about > p, #intro > p'
const EXCLUSION_SELECTOR = 'a[href], button:not([data-hat-button]), #projects .island-stage-header, [data-cylinder-stage], .fruit-project-showcase, .wanted-sheet, .log-pose, #contact-address'
const mounted = new WeakSet<Document>()
export function overlapsHat(x: number, y: number, rects: readonly Rect[]): boolean { return rects.some(r => x < r.right && x + HAT_SIZE > r.left && y < r.bottom && y + HAT_SIZE > r.top) }
export function coversSafeBounds(r: Rect, b: Rect): boolean { return r.left - HAT_SIZE <= b.left && r.right >= b.right && r.top - HAT_SIZE <= b.top && r.bottom >= b.bottom }
export function readSafeBounds(overlay: HTMLElement, vw: number, vh: number): Rect {
  const s = getComputedStyle(overlay), inset = (v: string) => Math.max(MIN_INSET, Number.parseFloat(v) || 0)
  const left = inset(s.paddingLeft), top = inset(s.paddingTop)
  return { left, top, right: Math.max(left, vw - inset(s.paddingRight)), bottom: Math.max(top, vh - inset(s.paddingBottom)) }
}
export function collectVisibleRects(doc: Document, selector: string, vw: number, vh: number, margin: number, bounds?: Rect): Rect[] {
  const out: Rect[] = []
  for (const el of doc.querySelectorAll(selector)) {
    if (el.closest('[hidden], [inert], [data-hat-overlay]')) continue
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0 || r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh) continue
    const rect: Rect = { left: r.left - margin, top: r.top - margin, right: r.right + margin, bottom: r.bottom + margin }
    if (!bounds || !coversSafeBounds(rect, bounds)) out.push(rect)
  }
  return out
}

export function mount({ key, root, events }: EnhancementContext): EnhancementHandle | undefined {
  const doc = root instanceof Document ? root : root.ownerDocument!
  if (!doc.body || mounted.has(doc)) return
  mounted.add(doc)
  const overlay = doc.createElement('div'), button = doc.createElement('button'), img = doc.createElement('img')
  overlay.className = 'hat-overlay'; overlay.dataset.hatOverlay = ''; overlay.dataset.motionEffect = ''
  button.type = 'button'; button.className = 'hat-button'; button.dataset.hatButton = ''; button.setAttribute('aria-label', 'Fling straw hat')
  img.className = 'hat-art'; img.src = '/art/islands/straw-hat.svg'; img.alt = ''; img.width = HAT_SIZE; img.height = 32; img.draggable = false
  button.append(img); overlay.append(button); doc.body.append(overlay)

  const runtime = createMotionRuntime(), listeners = new AbortController()
  let busReduced = false, busHidden = false, disposed = false, seed = 0, anchorScrollY = window.scrollY, status: HatStatus = 'idle'
  let resized: boolean
  const measure = () => {
    resized = false
    const vw = window.innerWidth, vh = window.innerHeight, bounds = readSafeBounds(overlay, vw, vh)
    return { bounds, obstacles: collectVisibleRects(doc, OBSTACLE_SELECTOR, vw, vh, 0, bounds), exclusions: collectVisibleRects(doc, EXCLUSION_SELECTOR, vw, vh, EXCLUSION_MARGIN) }
  }
  let cachedLayout = measure()
  const refreshLayout = () => { cachedLayout = measure(); return cachedLayout }
  const isCompactOrTouch = () => window.innerWidth <= 768 || Boolean(globalThis.matchMedia?.('(pointer: coarse)')?.matches)
  let engine = createHatPhysics({ x: cachedLayout.bounds.left, y: cachedLayout.bounds.bottom })
  const render = (state: HatState) => {
    if (button.dataset.hatStatus !== status) button.dataset.hatStatus = status
    button.style.transform = `translate3d(${state.x}px, ${state.y}px, 0) rotate(${state.angle}deg)`
  }
  const clearExclusions = (state: HatState, bounds: Rect, exclusions: readonly Rect[]) =>
    overlapsHat(state.x, state.y, exclusions) ? engine.clampToBounds(bounds, undefined, exclusions) : state
  const clampSafe = () => { const { bounds, obstacles, exclusions } = refreshLayout(); render(clearExclusions(engine.clampToBounds(bounds, obstacles, exclusions), bounds, exclusions)) }
  const isMapOpen = () => doc.documentElement.hasAttribute('data-map-open')

  // Reuse the flight snapshot until content resizes or navigation moves it.
  const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => { resized = true })
  if (sizes) {
    for (const element of doc.querySelectorAll(OBSTACLE_SELECTOR + ', ' + EXCLUSION_SELECTOR)) sizes.observe(element)
  }

  const effect = runtime.register({
    id: key,
    start(effectCtx) {
      let lastTs: number | null = null
      const tick = (ts: number) => {
        const dt = lastTs === null ? 16 : ts - lastTs; lastTs = ts
        if (resized) refreshLayout()
        const { bounds, obstacles, exclusions } = cachedLayout
        const next = engine.step(dt, bounds, obstacles, exclusions)
        if (next.status === 'settled') {
          status = 'settled'
          const settledLayout = refreshLayout()
          render(clearExclusions(next, settledLayout.bounds, settledLayout.exclusions))
          effect.setVisible(false)
          return
        }
        render(next); effectCtx.scheduleFrame(tick)
      }
      effectCtx.scheduleFrame(tick)
      return () => { if (!disposed && engine.getState().status === 'flying') settle() }
    },
  })
  let ambientTimer = 0
  let sailingTimer = 0
  let scrollClampTimer = 0
  function settle() {
    window.clearTimeout(scrollClampTimer)
    const cur = engine.getState()
    if (cur.status === 'flying') { engine = createHatPhysics({ x: cur.x, y: cur.y, angle: cur.angle }); status = 'settled' }
    effect.setVisible(false); clampSafe()
  }
  function launch(impulse?: FlingImpulse) {
    if (engine.getState().status === 'flying' || busReduced || runtime.isReducedMotion() || busHidden || runtime.isPageHidden() || isMapOpen()) return
    refreshLayout()
    const raw = overlay.dataset.hatSeed, parsed = raw ? Number(raw) : Number.NaN
    anchorScrollY = window.scrollY; status = 'flying'
    render(engine.fling(Number.isFinite(parsed) ? parsed : impulse ?? ++seed)); effect.setVisible(true)
  }

  const checkScrollExclusion = () => {
    if (engine.getState().status === 'flying') return
    const { bounds, obstacles, exclusions } = refreshLayout()
    const cur = engine.getState()
    if (overlapsHat(cur.x, cur.y, exclusions)) {
      render(clearExclusions(engine.clampToBounds(bounds, obstacles, exclusions), bounds, exclusions))
    }
  }

  const launchWithWind = () => {
    const { x, y } = engine.getState()
    launch({
      vx: (x < window.innerWidth / 2 ? 1 : -1) * (480 + Math.random() * 440),
      vy: (y < window.innerHeight / 2 ? 1 : -1) * (280 + Math.random() * 380),
      angularVelocity: (Math.random() < 0.5 ? -1 : 1) * (650 + Math.random() * 480),
    })
  }
  const scheduleWind = () => {
    window.clearTimeout(ambientTimer)
    ambientTimer = 0
    if (isCompactOrTouch()) return
    ambientTimer = window.setTimeout(() => {
      launchWithWind()
      scheduleWind()
    }, 3700 + Math.random() * 2800)
  }
  const onViewportChange = () => {
    settle()
    scheduleWind()
  }

  img.addEventListener('error', () => { img.hidden = true; button.dataset.hatFallback = 'true' }, listeners)
  button.addEventListener('click', () => launch(), listeners)
  window.addEventListener('resize', onViewportChange, listeners)
  window.addEventListener('orientationchange', onViewportChange, listeners)
  window.addEventListener('scroll', () => {
    if (engine.getState().status === 'flying') {
      if (!doc.documentElement.hasAttribute('data-voyage-step') && Math.abs(window.scrollY - anchorScrollY) >= SCROLL_SETTLE_PX) settle()
    } else if (doc.documentElement.dataset.voyageMobile === 'true' || doc.documentElement.hasAttribute('data-voyage-step')) {
      window.clearTimeout(scrollClampTimer)
      scrollClampTimer = window.setTimeout(checkScrollExclusion, 120)
    } else {
      checkScrollExclusion()
    }
  }, { passive: true, signal: listeners.signal })
  const mapObserver = new MutationObserver(() => { if (isMapOpen()) settle() })
  mapObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-map-open'] })
  const off = [
    events.on('route:select', settle), events.on('effect:cancel', settle),
    events.on('island:change', () => {
      if (!doc.documentElement.hasAttribute('data-voyage-step')) settle()
      else if (engine.getState().status === 'flying') refreshLayout()
    }),
    events.on('motion:change', ({ reduced }) => { busReduced = reduced; if (reduced) settle() }),
    events.on('visibility:change', ({ hidden }) => { busHidden = hidden; if (hidden) settle() }),
  ]
  let previousSlot: number | null = null
  doc.addEventListener('voyage:progress', () => {
    // Only flight ticks consume cached geometry. Launch and scroll checks measure afresh.
    if (engine.getState().status === 'flying') refreshLayout()
    const slot = Number(doc.documentElement.dataset.voyageStep)
    const isTravel = previousSlot !== null && previousSlot !== slot
    previousSlot = slot
    if (!isTravel) return
    window.clearTimeout(sailingTimer)
    sailingTimer = window.setTimeout(launchWithWind, 120)
  }, listeners)
  scheduleWind()
  clampSafe()
  return {
    cancel: settle,
    dispose() {
      if (disposed) return
      disposed = true; window.clearTimeout(ambientTimer); window.clearTimeout(sailingTimer); window.clearTimeout(scrollClampTimer); listeners.abort(); mapObserver.disconnect(); sizes?.disconnect(); off.forEach(u => u()); runtime.dispose(); overlay.remove(); mounted.delete(doc)
    },
  }
}
