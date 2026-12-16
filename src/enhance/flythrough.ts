import { createVoyageRoute, getNextRouteStop, isIslandId, type IslandId } from '../content/route'
import {
  activeStageSlot,
  directionBearing,
  firstSlotForIsland,
  flythroughDepth,
  slotScrollOffset,
  type ScrollDirection,
  type VoyageProgressDetail,
  type VoyageStageSpec,
} from '../motion/flythrough'
import { getReducedMotionQuery } from '../motion/preferences'
import type { VoyageEventBus } from './registry'
import '../styles/flythrough.css'

const COMPACT_MOBILE_QUERY = '(max-width: 48rem)'
const COMPACT_MOBILE_MAX_PX = 768

export interface VoyageFlythroughController {
  readonly stages: readonly VoyageStageSpec[]
  scrollToIsland(islandId: IslandId, behavior?: ScrollBehavior): void
  scrollToSlot(slot: number, behavior?: ScrollBehavior): void
  getCurrentSlot(): number
}

const controllers = new WeakMap<Document, VoyageFlythroughController>()

export function getVoyageFlythrough(doc: Document): VoyageFlythroughController | undefined {
  return controllers.get(doc)
}

interface StageEntry extends VoyageStageSpec {
  readonly element: HTMLElement
  readonly shipChannel: HTMLElement | null
}

/**
 * Collect ordered 3D flythrough stations with multi-directional (right, down, left)
 * sailing bearings so the Log Pose needle guides each turn across the Grand Line.
 */
function collectStages(main: HTMLElement): StageEntry[] {
  const routeById = new Map(createVoyageRoute().map(stop => [stop.id, stop]))
  const raw: Array<{ islandId: IslandId; direction: ScrollDirection | null; element: HTMLElement }> = []

  const intro = main.querySelector<HTMLElement>('section#intro')
  if (intro) raw.push({ islandId: 'intro', direction: 'right', element: intro })

  const about = main.querySelector<HTMLElement>('section#about')
  if (about) raw.push({ islandId: 'about', direction: 'down', element: about })

  const experience = main.querySelector<HTMLElement>('section#experience')
  if (experience) {
    const posters = [...experience.querySelectorAll<HTMLElement>('[data-board="posters"] > [data-poster]')]
    // Weave smoothly down / left / right across the poster archipelago
    const posterDirs: readonly ScrollDirection[] = ['down', 'left', 'down', 'right', 'down', 'left', 'down']
    posters.forEach((poster, index) => {
      raw.push({
        islandId: 'experience',
        direction: posterDirs[index % posterDirs.length],
        element: poster,
      })
    })
    const recognition = experience.querySelector<HTMLElement>('[data-strip="recognition"]')
    if (recognition) {
      raw.push({ islandId: 'experience', direction: 'right', element: recognition })
    }
  }

  const projects = main.querySelector<HTMLElement>('section#projects')
  // Grand Line exits downward so horizontal swipe stays 100% free for the Devil Fruit carousel
  if (projects) raw.push({ islandId: 'projects', direction: 'down', element: projects })

  const contact = main.querySelector<HTMLElement>('section#contact')
  if (contact) raw.push({ islandId: 'contact', direction: null, element: contact })

  return raw.map((item, slot) => {
    const stop = routeById.get(item.islandId)!
    const nextStop = getNextRouteStop(item.islandId)
    const isLast = slot === raw.length - 1
    const dir = isLast ? null : item.direction
    // How this stage enters from the previous stage's direction
    const prevDir = slot > 0 ? raw[slot - 1].direction : null
    const enterX = prevDir === 'right' ? 38 : prevDir === 'left' ? -38 : 0

    return {
      slot,
      islandId: item.islandId,
      islandLabel: stop.label,
      nextIslandLabel: nextStop ? nextStop.loreLabel : null,
      nextIslandId: nextStop ? nextStop.id : null,
      direction: dir,
      bearing: directionBearing(dir),
      enterX,
      element: item.element,
      shipChannel: item.element.querySelector('.poster-sea-channel'),
    }
  })
}

function buildSeaBackdrop(doc: Document): HTMLElement {
  const world = doc.createElement('div')
  world.className = 'voyage-sea-world'
  world.setAttribute('aria-hidden', 'true')
  world.innerHTML = `
    <div class="voyage-sky">
      <div class="voyage-sun"></div>
      <div class="voyage-clouds"></div>
      <div class="voyage-horizon-line"></div>
    </div>
    <div class="voyage-ocean-perspective">
      <div class="voyage-ocean-plane">
        <div class="voyage-ocean-waves"></div>
        <div class="voyage-sea-lane"></div>
      </div>
    </div>
    <div class="voyage-sunny-sail">
      <img src="/art/voyage/sunny-cutout.svg" alt="" width="240" height="154" />
      <span class="voyage-ship-wake"></span>
    </div>
  `
  return world
}

export function mountFlythrough(root: Document, events: VoyageEventBus) {
  const doc = root
  const view = doc.defaultView
  const main = doc.querySelector<HTMLElement>('main')
  const preference = view?.matchMedia?.(getReducedMotionQuery())
  if (!view || !main || !preference || preference.matches) return () => {}
  if (collectStages(main).length < 2) return () => {}

  const compactQuery = view.matchMedia?.(COMPACT_MOBILE_QUERY)
  const isCompactMobile = () => Boolean(compactQuery?.matches) || view.innerWidth <= COMPACT_MOBILE_MAX_PX

  let stopDesktop: (() => void) | null = null
  let disposed = false
  let reduced: boolean = preference.matches

  const startDesktop = () => {
    if (stopDesktop || disposed || reduced) return
    const stages = collectStages(main)
    const count = stages.length
    if (count < 2) return

    delete doc.documentElement.dataset.voyageMobile

    const runway = doc.createElement('div')
    runway.className = 'voyage-runway'
    runway.dataset.voyageRunway = ''
    runway.style.setProperty('--voyage-count', String(count))

    const viewport = doc.createElement('div')
    viewport.className = 'voyage-viewport'
    viewport.dataset.voyageViewport = ''

    const seaWorld = buildSeaBackdrop(doc)
    main.before(runway)
    viewport.append(seaWorld, main)
    runway.append(viewport)

    main.dataset.voyageFlythrough = ''
    stages.forEach(stage => {
      stage.element.dataset.voyageStage = stage.islandId
      stage.element.style.setProperty('--slot', String(stage.slot))
      stage.element.style.setProperty('--enter-x', `${stage.enterX}vw`)
      const exitX = stage.direction === 'right' ? -32 : stage.direction === 'left' ? 32 : 0
      stage.element.style.setProperty('--exit-x', `${exitX}vw`)
    })

    const posterCount = stages.filter(s => s.element.hasAttribute('data-poster')).length
    main.style.setProperty('--poster-count', String(posterCount))

    const navLinks = [...doc.querySelectorAll<HTMLAnchorElement>('header nav[aria-label="Voyage route"] a[href^="#"]')]
    const listeners = new AbortController()
    let currentDepth = 0
    let currentSlot = -1
    let dockedSlot = 0
    let currentIsland: IslandId | null = null
    let frame = 0
    let dockTimer = 0
    let trackingTouch = false
    let touching = false

    // Offset coordinates stay fixed while the stage itself moves in perspective.
    const shipDock = ({ shipChannel }: StageEntry) => shipChannel?.offsetWidth
      ? (view.innerWidth - shipChannel.parentElement!.offsetWidth) / 2 + shipChannel.offsetLeft + shipChannel.offsetWidth / 2
      : view.innerWidth / 2

    const getSpan = () => Math.max(1, runway.offsetHeight - view.innerHeight)
    const getRunwayTop = () => runway.getBoundingClientRect().top + view.scrollY

    const scrollToSlot = (slot: number, behavior: ScrollBehavior = 'smooth') => {
      dockedSlot = slot
      const targetTop = getRunwayTop() + slotScrollOffset(slot, getSpan(), count)
      view.scrollTo({ top: targetTop, behavior })
    }

    const scrollToIsland = (islandId: IslandId, behavior: ScrollBehavior = 'smooth') => {
      scrollToSlot(firstSlotForIsland(stages, islandId), behavior)
    }

    const updateNavCurrent = (islandId: IslandId) => {
      for (const link of navLinks) {
        const target = link.getAttribute('href')?.slice(1)
        if (target === islandId) link.setAttribute('aria-current', 'location')
        else link.removeAttribute('aria-current')
      }
    }

    const apply = () => {
      frame = 0
      const span = getSpan()
      const scrolled = -runway.getBoundingClientRect().top
      currentDepth = flythroughDepth(scrolled, span, count)

      const lowerIdx = Math.min(count - 1, Math.max(0, Math.floor(currentDepth)))
      const upperIdx = Math.min(count - 1, lowerIdx + 1)
      const frac = currentDepth - lowerIdx
      const from = stages[lowerIdx]
      const to = stages[upperIdx]
      const travel = Math.sin(frac * Math.PI)
      const horizontal = from.direction === 'left' ? -1 : from.direction === 'right' ? 1 : 0
      const shipX = shipDock(from) * (1 - frac) + shipDock(to) * frac
      const dockY = (stage: StageEntry) => stage.shipChannel?.offsetWidth ? 0.53 : 0.87
      const shipY = dockY(from) * (1 - frac) + dockY(to) * frac
      viewport.style.setProperty('--ship-x', `calc(${shipX}px + ${horizontal * travel * 13}vw)`)
      viewport.style.setProperty('--ship-y', `${(shipY + (horizontal === 0 ? travel * 0.1 : 0)) * 100}%`)
      viewport.toggleAttribute('data-ship-underway', currentDepth > 0.03)
      viewport.toggleAttribute('data-ship-port', horizontal === -1 && travel > 0.04)

      const driftX = (stages[lowerIdx].enterX * (1 - frac) + stages[upperIdx].enterX * frac) * 0.16

      viewport.style.setProperty('--voyage-depth', currentDepth.toFixed(4))
      viewport.style.setProperty('--voyage-progress', (count > 1 ? currentDepth / (count - 1) : 0).toFixed(4))
      viewport.style.setProperty('--voyage-drift-x', `${driftX.toFixed(2)}vw`)

      const slot = activeStageSlot(currentDepth, count)
      const active = stages[slot]

      if (slot !== currentSlot) {
        currentSlot = slot
        stages.forEach((stage, index) => {
          const isActive = index === slot
          if (isActive) {
            stage.element.dataset.stageActive = ''
            stage.element.removeAttribute('inert')
          } else {
            delete stage.element.dataset.stageActive
            stage.element.setAttribute('inert', '')
          }
        })

        main.dataset.voyageIsland = active.islandId
        doc.documentElement.dataset.voyageIsland = active.islandId
        doc.documentElement.dataset.voyageStep = String(slot)

        if (active.islandId !== currentIsland) {
          currentIsland = active.islandId
          updateNavCurrent(active.islandId)
          events.emit('island:change', { islandId: active.islandId })
        }

        const detail: VoyageProgressDetail = {
          depth: currentDepth,
          slot,
          totalStages: count,
          islandId: active.islandId,
          islandLabel: active.islandLabel,
          nextIslandLabel: active.nextIslandLabel,
          nextIslandId: active.nextIslandId,
          direction: active.direction,
          bearing: active.bearing,
          isLast: slot === count - 1,
        }
        doc.dispatchEvent(new CustomEvent<VoyageProgressDetail>('voyage:progress', { detail }))
      }
    }

    const scheduleApply = () => {
      if (!frame) frame = view.requestAnimationFrame(apply)
    }

    const scheduleDock = () => {
      view.clearTimeout(dockTimer)
      if (touching) return
      dockTimer = view.setTimeout(() => {
        if (doc.documentElement.hasAttribute('data-map-open')) return
        const span = getSpan()
        const offset = -runway.getBoundingClientRect().top
        const depth = flythroughDepth(offset, span, count)
        let slot = activeStageSlot(depth, count)
        if (slot === dockedSlot && Math.abs(depth - dockedSlot) > 0.12) {
          slot = activeStageSlot(dockedSlot + Math.sign(depth - dockedSlot), count)
        }
        if (Math.abs(offset - slotScrollOffset(slot, span, count)) > 1) scrollToSlot(slot)
        else dockedSlot = slot
      }, 180)
    }

    const onScroll = () => {
      scheduleApply()
      scheduleDock()
    }

    // Momentum-aware wheel paging: one gentle or brisk scroll advances/rewinds exactly one stop
    // without overshooting to the end or snapping back on soft scrolls.
    const WHEEL_TRIGGER_PX = 22
    const WHEEL_IDLE_RESET_MS = 140
    const WHEEL_MIN_REPEAT_MS = 480
    let wheelDirection = 0
    let wheelDistance = 0
    let wheelLastEventAt = -Infinity
    let wheelLastStepAt = -Infinity
    let wheelPrevAbs = 0
    let wheelLatched = false

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || doc.documentElement.hasAttribute('data-map-open')) return
      const target = event.target as Element | null
      const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)

      // Leave horizontal trackpad swipes inside Grand Line dedicated to the Devil Fruit carousel
      if (isHorizontal && (stages[currentSlot]?.islandId === 'projects' || target?.closest('#projects'))) return

      const rawDelta = isHorizontal ? event.deltaX : event.deltaY
      if (Math.abs(rawDelta) < 1) return

      event.preventDefault()
      view.clearTimeout(dockTimer)

      const active = stages[Math.max(0, currentSlot)]
      const sign = isHorizontal && active?.direction === 'left' ? -1 : 1
      const stepDir = Math.sign(rawDelta) * sign
      const absDelta = Math.abs(rawDelta) * (event.deltaMode === 0 ? 1 : 28)
      const now = performance.now()

      const idleGap = now - wheelLastEventAt > WHEEL_IDLE_RESET_MS
      const reversed = stepDir !== wheelDirection
      const freshFlick = wheelLatched && now - wheelLastStepAt >= WHEEL_MIN_REPEAT_MS && absDelta > wheelPrevAbs * 2.2 + 12

      if (idleGap || reversed || freshFlick) {
        wheelLatched = false
        wheelDistance = 0
      }

      wheelDirection = stepDir
      wheelLastEventAt = now
      wheelPrevAbs = absDelta

      if (wheelLatched) return

      wheelDistance += absDelta
      if (wheelDistance < WHEEL_TRIGGER_PX) return

      wheelLatched = true
      wheelDistance = 0
      wheelLastStepAt = now

      const baseSlot = Math.max(0, Math.min(count - 1, currentSlot >= 0 ? currentSlot : dockedSlot))
      const nextSlot = Math.max(0, Math.min(count - 1, baseSlot + stepDir))
      if (nextSlot !== baseSlot) {
        scrollToSlot(nextSlot, 'smooth')
      }
    }

    // Directional keyboard arrows (outside Devil Fruit carousel & form controls)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || doc.documentElement.hasAttribute('data-map-open')) return
      const target = event.target as Element | null
      if (target?.closest('[data-cylinder-stage], input, textarea, select')) return
      const active = stages[Math.max(0, currentSlot)]
      if (!active) return

      if (event.key === 'ArrowDown' || event.key === 'PageDown') {
        if (currentSlot < count - 1) {
          event.preventDefault(); scrollToSlot(currentSlot + 1)
        }
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
        if (currentSlot > 0) {
          event.preventDefault(); scrollToSlot(currentSlot - 1)
        }
      } else if (event.key === 'ArrowRight') {
        if (active.direction === 'left' && currentSlot > 0) {
          event.preventDefault(); scrollToSlot(currentSlot - 1)
        } else if (currentSlot < count - 1) {
          event.preventDefault(); scrollToSlot(currentSlot + 1)
        }
      } else if (event.key === 'ArrowLeft') {
        if (active.direction === 'left' && currentSlot < count - 1) {
          event.preventDefault(); scrollToSlot(currentSlot + 1)
        } else if (currentSlot > 0) {
          event.preventDefault(); scrollToSlot(currentSlot - 1)
        }
      }
    }

    // Touch horizontal swipe for right/left sailing legs (outside Devil Fruit carousel)
    let touchStartX = 0
    let touchStartY = 0
    const onTouchStart = (event: TouchEvent) => {
      touching = true
      view.clearTimeout(dockTimer)
      trackingTouch = false
      if (event.touches.length !== 1 || doc.documentElement.hasAttribute('data-map-open')) return
      const target = event.target as Element | null
      if (stages[currentSlot]?.islandId === 'projects' || target?.closest('#projects')) return
      touchStartX = event.touches[0].clientX
      touchStartY = event.touches[0].clientY
      trackingTouch = true
    }
    const onTouchEnd = (event: TouchEvent) => {
      touching = event.touches.length > 0
      scheduleDock()
      const wasTracking = trackingTouch
      trackingTouch = false
      if (!wasTracking || touching || event.changedTouches.length !== 1) return
      const dx = event.changedTouches[0].clientX - touchStartX
      const dy = event.changedTouches[0].clientY - touchStartY
      if (Math.abs(dx) < 52 || Math.abs(dx) < Math.abs(dy) * 1.3) return
      const active = stages[Math.max(0, currentSlot)]
      if (!active) return
      // Swiping finger left = scrolling right; swiping finger right = scrolling left
      const wantsForward = active.direction === 'left' ? dx > 0 : dx < 0
      if (wantsForward && currentSlot < count - 1) scrollToSlot(currentSlot + 1)
      else if (!wantsForward && currentSlot > 0) scrollToSlot(currentSlot - 1)
    }

    main.addEventListener('focusin', (event) => {
      const target = event.target as Element | null
      const stageEl = target?.closest<HTMLElement>('[data-voyage-stage]')
      if (!stageEl) return
      const match = stages.find(s => s.element === stageEl)
      if (!match || match.slot === currentSlot) return
      scrollToSlot(match.slot, 'instant')
    }, { signal: listeners.signal })

    view.addEventListener('wheel', onWheel, { passive: false, signal: listeners.signal })
    doc.addEventListener('keydown', onKeyDown, { signal: listeners.signal })
    view.addEventListener('touchstart', onTouchStart, { passive: true, signal: listeners.signal })
    view.addEventListener('touchend', onTouchEnd, { passive: true, signal: listeners.signal })
    view.addEventListener('touchcancel', () => {
      touching = false
      trackingTouch = false
      scheduleDock()
    }, { passive: true, signal: listeners.signal })
    view.addEventListener('scroll', onScroll, { passive: true, signal: listeners.signal })
    view.addEventListener('resize', scheduleApply, { signal: listeners.signal })

    const controller: VoyageFlythroughController = {
      stages,
      scrollToIsland,
      scrollToSlot,
      getCurrentSlot: () => Math.max(0, currentSlot),
    }
    controllers.set(doc, controller)

    const offRoute = events.on('route:select', ({ islandId, source }) => {
      if (isIslandId(islandId)) {
        scrollToIsland(islandId, source === 'history' || source === 'skip' ? 'instant' : 'smooth')
      }
    })

    const initialHash = view.location.hash.slice(1)
    if (initialHash && isIslandId(initialHash)) {
      scrollToIsland(initialHash, 'instant')
    }
    apply()

    stopDesktop = () => {
      listeners.abort()
      view.cancelAnimationFrame(frame)
      view.clearTimeout(dockTimer)
      offRoute()
      controllers.delete(doc)
      delete main.dataset.voyageFlythrough
      delete main.dataset.voyageIsland
      delete doc.documentElement.dataset.voyageIsland
      delete doc.documentElement.dataset.voyageStep
      main.style.removeProperty('--poster-count')
      navLinks.forEach(link => link.removeAttribute('aria-current'))
      stages.forEach(stage => {
        delete stage.element.dataset.voyageStage
        delete stage.element.dataset.stageActive
        stage.element.removeAttribute('inert')
        stage.element.style.removeProperty('--slot')
        stage.element.style.removeProperty('--enter-x')
        stage.element.style.removeProperty('--exit-x')
      })
      runway.before(main)
      runway.remove()
    }
  }

  const teardownDesktop = (dispatchStop = false) => {
    if (!stopDesktop) return
    stopDesktop()
    stopDesktop = null
    if (dispatchStop) doc.dispatchEvent(new CustomEvent('voyage:flythrough-stop'))
  }

  const syncViewportMode = () => {
    if (disposed || reduced) return
    if (isCompactMobile()) {
      const wasRunning = stopDesktop !== null
      teardownDesktop(wasRunning)
      doc.documentElement.dataset.voyageMobile = 'true'
    } else {
      delete doc.documentElement.dataset.voyageMobile
      startDesktop()
    }
  }

  compactQuery?.addEventListener?.('change', syncViewportMode)
  view.addEventListener('resize', syncViewportMode)

  const offMotion = events.on('motion:change', ({ reduced: nextReduced }) => {
    reduced = nextReduced
    if (nextReduced) {
      const wasRunning = stopDesktop !== null
      teardownDesktop(wasRunning)
      delete doc.documentElement.dataset.voyageMobile
    } else {
      syncViewportMode()
    }
  })
  const offCancel = events.on('effect:cancel', ({ cause }) => {
    if (cause === 'dispose' || cause === 'reduced-motion') {
      if (cause === 'reduced-motion') reduced = true
      const wasRunning = stopDesktop !== null
      teardownDesktop(cause === 'reduced-motion' && wasRunning)
      delete doc.documentElement.dataset.voyageMobile
    }
  })

  syncViewportMode()

  return () => {
    if (disposed) return
    disposed = true
    compactQuery?.removeEventListener?.('change', syncViewportMode)
    view.removeEventListener('resize', syncViewportMode)
    teardownDesktop(false)
    delete doc.documentElement.dataset.voyageMobile
    offMotion()
    offCancel()
  }
}
