import { buildLaboonWelcomeStage, buildReverseMountainStage } from '../art/reverse-mountain'
import { createVoyageRoute, getNextRouteStop, isIslandId, type IslandId } from '../content/route'
import {
  activeStageSlot,
  autoDescentEase,
  computeShipPose,
  directionBearing,
  firstSlotForIsland,
  flythroughDepth,
  slotScrollOffset,
  type ScrollDirection,
  type ShipDock,
  type VoyageProgressDetail,
  type VoyageStageKind,
  type VoyageStageSpec,
} from '../motion/flythrough'
import { getReducedMotionQuery } from '../motion/preferences'
import type { VoyageEventBus } from './registry'
import '../styles/flythrough.css'
import '../styles/reverse-mountain.css'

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
  readonly shipAnchor: HTMLElement | null
}

/**
 * Collect ordered 3D flythrough stations with multi-directional (right, down, left)
 * sailing bearings so the Log Pose needle guides each turn across the Grand Line.
 */
function collectStages(main: HTMLElement): StageEntry[] {
  const routeById = new Map(createVoyageRoute().map(stop => [stop.id, stop]))
  const raw: Array<{
    islandId: IslandId
    direction: ScrollDirection | null
    element: HTMLElement
    stageKind: VoyageStageKind
    islandLabel?: string
    nextIslandLabel?: string
  }> = []

  const intro = main.querySelector<HTMLElement>('section#intro')
  if (intro) raw.push({ islandId: 'intro', direction: 'right', element: intro, stageKind: 'island' })

  const about = main.querySelector<HTMLElement>('section#about')
  const ascent = main.querySelector<HTMLElement>('[data-reverse-mountain="ascent"]')
  const laboon = main.querySelector<HTMLElement>('[data-reverse-mountain="laboon"]')

  if (about) {
    raw.push({
      islandId: 'about',
      direction: 'down',
      element: about,
      stageKind: 'island',
      nextIslandLabel: 'Reverse Mountain',
    })
  }
  if (ascent) {
    raw.push({
      islandId: 'about',
      direction: 'down',
      element: ascent,
      stageKind: 'reverse-mountain-ascent',
      islandLabel: 'Reverse Mountain · Ascent',
      nextIslandLabel: 'Twin Capes',
    })
  }
  if (laboon) {
    raw.push({
      islandId: 'about',
      direction: 'down',
      element: laboon,
      stageKind: 'reverse-mountain-laboon',
      islandLabel: 'Grand Line · Twin Capes',
      nextIslandLabel: 'Bounty Board',
    })
  }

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
        stageKind: 'poster',
      })
    })
    const recognition = experience.querySelector<HTMLElement>('[data-strip="recognition"]')
    if (recognition) {
      raw.push({ islandId: 'experience', direction: 'right', element: recognition, stageKind: 'island' })
    }
  }

  const projects = main.querySelector<HTMLElement>('section#projects')
  // Grand Line exits downward so horizontal swipe stays 100% free for the Devil Fruit carousel
  if (projects) raw.push({ islandId: 'projects', direction: 'down', element: projects, stageKind: 'island' })

  const contact = main.querySelector<HTMLElement>('section#contact')
  if (contact) raw.push({ islandId: 'contact', direction: null, element: contact, stageKind: 'island' })

  return raw.map((item, slot) => {
    const stop = routeById.get(item.islandId)!
    const nextStop = getNextRouteStop(item.islandId)
    const isLast = slot === raw.length - 1
    const dir = isLast ? null : item.direction
    // How this stage enters from the previous stage's direction
    const prevDir = raw[slot - 1]?.direction
    const enterX = prevDir === 'right' ? 38 : prevDir === 'left' ? -38 : 0

    return {
      slot,
      islandId: item.islandId,
      islandLabel: item.islandLabel ?? stop.label,
      nextIslandLabel: item.nextIslandLabel ?? nextStop?.loreLabel ?? null,
      nextIslandId: nextStop?.id ?? null,
      direction: dir,
      bearing: directionBearing(dir),
      enterX,
      stageKind: item.stageKind,
      element: item.element,
      shipChannel: item.element.querySelector('.poster-sea-channel'),
      shipAnchor: item.element.querySelector<HTMLElement>('[data-ship-anchor]'),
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
  `
  return world
}

function buildSunnyShip(doc: Document): HTMLElement {
  const ship = doc.createElement('div')
  ship.className = 'voyage-sunny-sail'
  ship.setAttribute('aria-hidden', 'true')
  ship.innerHTML = `
    <img src="/art/voyage/sunny-cutout.svg" alt="" width="240" height="154" />
    <span class="voyage-ship-wake"></span>
    <svg class="voyage-ship-splash" viewBox="0 0 240 130" width="240" height="130" aria-hidden="true">
      <ellipse class="rm-splash-ring" cx="120" cy="100" rx="68" ry="16" fill="none" stroke="#faf1da" stroke-width="4.5" />
      <g class="rm-splash-plume rm-splash-plume--left" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M104 98 C82 94 52 84 32 58 C46 56 58 62 66 70 C54 48 56 26 74 18 C78 36 86 54 96 72 C92 50 96 36 106 32 C108 54 110 76 112 96 Z" fill="#faf1da" />
        <path d="M98 96 C78 90 56 78 44 60 C62 66 78 76 92 92 Z" fill="#8ed5df" stroke="none" />
      </g>
      <g class="rm-splash-plume rm-splash-plume--right" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M136 98 C158 94 188 84 208 58 C194 56 182 62 174 70 C186 48 184 26 166 18 C162 36 154 54 144 72 C148 50 144 36 134 32 C132 54 130 76 128 96 Z" fill="#faf1da" />
        <path d="M142 96 C162 90 184 78 196 60 C178 66 162 76 148 92 Z" fill="#8ed5df" stroke="none" />
      </g>
      <g class="rm-splash-droplets" stroke="#231e22" stroke-width="2.4">
        <circle class="rm-splash-droplet rm-splash-droplet--1" cx="28" cy="40" r="5" fill="#faf1da" />
        <circle class="rm-splash-droplet rm-splash-droplet--2" cx="56" cy="14" r="4.5" fill="#c2e5eb" />
        <circle class="rm-splash-droplet rm-splash-droplet--3" cx="96" cy="18" r="3.8" fill="#faf1da" />
        <circle class="rm-splash-droplet rm-splash-droplet--4" cx="144" cy="18" r="3.8" fill="#faf1da" />
        <circle class="rm-splash-droplet rm-splash-droplet--5" cx="184" cy="14" r="4.5" fill="#c2e5eb" />
        <circle class="rm-splash-droplet rm-splash-droplet--6" cx="212" cy="40" r="5" fill="#faf1da" />
      </g>
    </svg>
  `
  return ship
}

export function mountFlythrough(root: Document, events: VoyageEventBus) {
  const doc = root
  const view = doc.defaultView
  const main = doc.querySelector<HTMLElement>('main')
  if (!view || !main) return () => {}
  const preference = view.matchMedia?.(getReducedMotionQuery())
  if (!preference || preference.matches) return () => {}

  const injectedStages: HTMLElement[] = []
  const aboutSection = main.querySelector<HTMLElement>('section#about')
  if (aboutSection) {
    const ascentStage = buildReverseMountainStage(doc)
    const laboonStage = buildLaboonWelcomeStage(doc)
    aboutSection.after(ascentStage, laboonStage)
    injectedStages.push(ascentStage, laboonStage)
  }

  const stages = collectStages(main)
  const count = stages.length
  // An injected mountain always brings the route to at least three stages.
  if (count < 2) return () => {}

  const runway = doc.createElement('div')
  runway.className = 'voyage-runway'
  runway.dataset.voyageRunway = ''
  runway.style.setProperty('--voyage-count', String(count))

  const viewport = doc.createElement('div')
  viewport.className = 'voyage-viewport'
  viewport.dataset.voyageViewport = ''

  const seaWorld = buildSeaBackdrop(doc)
  const sunnyShip = buildSunnyShip(doc)
  main.before(runway)
  viewport.append(seaWorld, main, sunnyShip)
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
  const ascentSlot = stages.findIndex(stage => stage.stageKind === 'reverse-mountain-ascent')
  const laboonSlot = ascentSlot + 1
  const ascentAnchor = stages[ascentSlot]?.shipAnchor
  // The 30-word plaque takes about eight seconds to read.
  const ASCENT_DURATION_MS = 8000
  viewport.style.setProperty('--rm-ascent-duration', `${ASCENT_DURATION_MS}ms`)
  viewport.style.setProperty('--rm-ascent-slot', String(ascentSlot))
  const AUTO_DESCENT_DURATION_MS = 950
  const SPLASH_LANDING_DURATION_MS = 820
  let currentDepth = 0
  let prevDepth = 0
  let currentSlot: number
  let dockedSlot = 0
  let currentIsland: IslandId | null = null
  let frame = 0
  let dockTimer = 0
  let autoDescentTimer = 0
  let autoDescentFrame = 0
  let autoDescentActive = false
  let splashTimer = 0
  let trackingTouch = false
  let touching = false

  // Offset coordinates stay fixed while the stage itself moves in perspective.
  const resolveShipDock = (stage: StageEntry): ShipDock => {
    if (stage.shipAnchor && stage.element.offsetWidth > 0 && stage.element.offsetHeight > 0) {
      let localX = stage.shipAnchor.offsetLeft + stage.shipAnchor.offsetWidth / 2
      let localY = stage.shipAnchor.offsetTop + stage.shipAnchor.offsetHeight / 2
      for (
        let parent = stage.shipAnchor.offsetParent as HTMLElement | null;
        parent && parent !== stage.element && stage.element.contains(parent);
        parent = parent.offsetParent as HTMLElement | null
      ) {
        localX += parent.offsetLeft
        localY += parent.offsetTop
      }
      const stageLeft = (view.innerWidth - stage.element.offsetWidth) / 2
      const stageTop = (view.innerHeight - stage.element.offsetHeight) / 2
      return {
        x: stageLeft + localX,
        yPct: ((stageTop + localY) / Math.max(1, view.innerHeight)) * 100,
      }
    }
    if (stage.shipChannel?.offsetWidth) {
      const x = (view.innerWidth - stage.shipChannel.parentElement!.offsetWidth) / 2
        + stage.shipChannel.offsetLeft
        + stage.shipChannel.offsetWidth / 2
      return { x, yPct: 53 }
    }
    if (stage.stageKind === 'reverse-mountain-ascent') {
      return { x: view.innerWidth * 0.34, yPct: 26 }
    }
    if (stage.stageKind === 'reverse-mountain-laboon') {
      return { x: view.innerWidth * 0.53, yPct: 68 }
    }
    return { x: view.innerWidth / 2, yPct: 87 }
  }

  const getSpan = () => Math.max(1, runway.offsetHeight - view.innerHeight)
  const getRunwayTop = () => runway.getBoundingClientRect().top + view.scrollY
  const canAutoDescend = () => !touching && !doc.documentElement.hasAttribute('data-map-open')

  const cancelAutoDescent = () => {
    view.clearTimeout(autoDescentTimer)
    autoDescentTimer = 0
    view.cancelAnimationFrame(autoDescentFrame)
    autoDescentFrame = 0
    autoDescentActive = false
    delete viewport.dataset.shipClimbing
  }

  const triggerLandingSplash = () => {
    if (splashTimer) return
    viewport.dataset.shipSplash = 'landing'
    splashTimer = view.setTimeout(() => {
      delete viewport.dataset.shipSplash
      splashTimer = 0
    }, SPLASH_LANDING_DURATION_MS)
  }

  const startAutoDescent = () => {
    autoDescentTimer = 0
    const span = getSpan()
    const startTop = getRunwayTop() - runway.getBoundingClientRect().top
    const targetTop = getRunwayTop() + slotScrollOffset(laboonSlot, span, count)
    const distance = targetTop - startTop
    autoDescentActive = true
    dockedSlot = laboonSlot
    let startedAt: number | null = null

    const step = (now: number) => {
      if (!canAutoDescend()) {
        cancelAutoDescent()
        return
      }
      if (startedAt === null) startedAt = now
      const progress = Math.min(1, Math.max(0, (now - startedAt) / AUTO_DESCENT_DURATION_MS))
      view.scrollTo({ top: startTop + distance * autoDescentEase(progress), behavior: 'instant' })
      if (progress < 1) {
        autoDescentFrame = view.requestAnimationFrame(step)
      } else {
        autoDescentFrame = 0
        autoDescentActive = false
        delete viewport.dataset.shipClimbing
        triggerLandingSplash()
      }
    }

    autoDescentFrame = view.requestAnimationFrame(step)
  }

  const scheduleAutoDescent = () => {
    if (!canAutoDescend()) return
    view.clearTimeout(dockTimer)
    viewport.dataset.shipClimbing = ''
    autoDescentTimer = view.setTimeout(startAutoDescent, ASCENT_DURATION_MS)
  }

  const scrollToSlot = (slot: number, behavior: ScrollBehavior = 'smooth') => {
    cancelAutoDescent()
    dockedSlot = slot
    const targetTop = getRunwayTop() + slotScrollOffset(slot, getSpan(), count)
    view.scrollTo({ top: targetTop, behavior })
  }

  const scrollToIsland = (islandId: IslandId, behavior: ScrollBehavior = 'smooth') => {
    scrollToSlot(firstSlotForIsland(stages, islandId), behavior)
  }

  const updateNavCurrent = (islandId: IslandId) => {
    for (const link of navLinks) {
      const target = link.hash.slice(1)
      if (target === islandId) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
  }

  const apply = () => {
    frame = 0
    const span = getSpan()
    const scrolled = -runway.getBoundingClientRect().top
    const previousDepth = prevDepth
    currentDepth = flythroughDepth(scrolled, span, count)
    prevDepth = currentDepth

    const lowerIdx = Math.floor(currentDepth)
    const upperIdx = Math.min(count - 1, lowerIdx + 1)
    const frac = currentDepth - lowerIdx
    const from = stages[lowerIdx]
    const to = stages[upperIdx]
    const travel = Math.sin(frac * Math.PI)
    const pose = computeShipPose(currentDepth, stages, resolveShipDock(from), resolveShipDock(to), view.innerHeight)
    // The summit anchor sits at 20% of the scene, and the ship starts near 80%.
    viewport.style.setProperty('--rm-canal-rise', `${(ascentAnchor?.offsetTop ?? 0) * 3}px`)
    viewport.style.setProperty('--ship-x', pose.xExpr)
    viewport.style.setProperty('--ship-y', `${pose.yPct.toFixed(2)}%`)
    viewport.style.setProperty('--ship-tilt', `${pose.tiltDeg.toFixed(2)}deg`)
    viewport.style.setProperty('--ship-scale', `${pose.scale.toFixed(3)}`)
    if (pose.onMountain) viewport.dataset.shipLayer = 'mountain'
    else delete viewport.dataset.shipLayer
    viewport.toggleAttribute('data-ship-underway', currentDepth > 0.03)
    viewport.toggleAttribute('data-ship-port', from.direction === 'left' && Math.sign(travel - 0.04) === 1)

    const driftX = (stages[lowerIdx].enterX * (1 - frac) + stages[upperIdx].enterX * frac) * 0.16

    viewport.style.setProperty('--voyage-depth', currentDepth.toFixed(4))
    viewport.style.setProperty('--voyage-progress', (currentDepth / (count - 1)).toFixed(4))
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

    if (autoDescentTimer && (currentDepth < ascentSlot - 0.05 || currentDepth > ascentSlot + 0.05)) {
      cancelAutoDescent()
      scheduleDock()
    }

    if (
      !autoDescentActive
      && previousDepth < ascentSlot - 0.05
      && currentDepth >= ascentSlot - 0.05
      && currentDepth <= ascentSlot + 0.05
    ) {
      scheduleAutoDescent()
    }

    if (
      previousDepth >= ascentSlot - 0.05
      && previousDepth < laboonSlot - 0.05
      && currentDepth >= laboonSlot - 0.05
      && currentDepth <= laboonSlot + 0.1
    ) {
      triggerLandingSplash()
    }
  }

  const scheduleApply = () => {
    if (!frame) frame = view.requestAnimationFrame(apply)
  }

  const scheduleDock = () => {
    view.clearTimeout(dockTimer)
    if (touching || autoDescentActive || autoDescentTimer) return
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
  let wheelLastEventAt = 0
  let wheelLastStepAt: number | null = null
  let wheelPrevAbs = 0

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || doc.documentElement.hasAttribute('data-map-open')) return
    const target = event.target as Element
    const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)

    // Leave horizontal trackpad swipes inside Grand Line dedicated to the Devil Fruit carousel
    if (isHorizontal && (stages[currentSlot].islandId === 'projects' || target.closest('#projects'))) return

    const rawDelta = isHorizontal ? event.deltaX : event.deltaY
    if (Math.abs(rawDelta) < 1) return

    event.preventDefault()
    view.clearTimeout(dockTimer)

    const active = stages[currentSlot]
    const reverse = isHorizontal && active.direction === 'left'
    const stepDir = Math.sign(reverse ? -rawDelta : rawDelta)
    const absDelta = Math.abs(rawDelta) * (event.deltaMode === 0 ? 1 : 28)
    const now = performance.now()

    const idleGap = now - wheelLastEventAt > WHEEL_IDLE_RESET_MS
    const reversed = stepDir !== wheelDirection
    const freshFlick = wheelLastStepAt !== null && now - wheelLastStepAt >= WHEEL_MIN_REPEAT_MS && absDelta > wheelPrevAbs * 2.2 + 12

    if (idleGap || reversed || freshFlick) {
      wheelLastStepAt = null
      wheelDistance = 0
    }

    wheelDirection = stepDir
    wheelLastEventAt = now
    wheelPrevAbs = absDelta

    if (wheelLastStepAt !== null) return

    wheelDistance += absDelta
    if (wheelDistance < WHEEL_TRIGGER_PX) return

    wheelDistance = 0
    wheelLastStepAt = now

    const nextSlot = currentSlot + stepDir
    if (stages[nextSlot]) scrollToSlot(nextSlot)
  }

  // Directional keyboard arrows (outside Devil Fruit carousel & form controls)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || doc.documentElement.hasAttribute('data-map-open')) return
    const target = event.target as Element
    if (target.closest('[data-cylinder-stage], input, textarea, select')) return
    const active = stages[currentSlot]

    const right = active.direction === 'left' ? -1 : 1
    let step = 0
    switch (event.key) {
      case 'ArrowDown':
      case 'PageDown': step = 1; break
      case 'ArrowUp':
      case 'PageUp': step = -1; break
      case 'ArrowRight': step = right; break
      case 'ArrowLeft': step = -right; break
      default: return
    }
    const next = currentSlot + step
    if (stages[next]) {
      event.preventDefault()
      scrollToSlot(next)
    }
  }

  // Touch horizontal swipe for right/left sailing legs (outside Devil Fruit carousel)
  let touchStartX = 0
  let touchStartY = 0
  const onTouchStart = (event: TouchEvent) => {
    touching = true
    cancelAutoDescent()
    view.clearTimeout(dockTimer)
    trackingTouch = false
    if (event.touches.length !== 1 || doc.documentElement.hasAttribute('data-map-open')) return
    const target = event.target as Element
    if (stages[currentSlot].islandId === 'projects' || target.closest('#projects')) return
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
    const active = stages[currentSlot]
    // Swiping finger left = scrolling right; swiping finger right = scrolling left
    const step = active.direction === 'left' ? Math.sign(dx) : -Math.sign(dx)
    const next = currentSlot + step
    if (stages[next]) scrollToSlot(next)
  }

  const { signal } = listeners
  const passive = { passive: true, signal }
  main.addEventListener('focusin', (event) => {
    const target = event.target as Element
    const stageEl = target.closest<HTMLElement>('[data-voyage-stage]')
    const match = stages.find(s => s.element === stageEl)
    if (!match || match.slot === currentSlot) return
    scrollToSlot(match.slot, 'instant')
  }, { signal })

  view.addEventListener('wheel', onWheel, { passive: false, signal })
  doc.addEventListener('keydown', onKeyDown, { signal })
  view.addEventListener('touchstart', onTouchStart, passive)
  view.addEventListener('touchend', onTouchEnd, passive)
  view.addEventListener('touchcancel', () => {
    touching = false
    trackingTouch = false
    scheduleDock()
  }, passive)
  view.addEventListener('scroll', onScroll, passive)
  view.addEventListener('resize', scheduleApply, { signal })

  const controller: VoyageFlythroughController = {
    stages,
    scrollToIsland,
    scrollToSlot,
    getCurrentSlot: () => currentSlot,
  }
  controllers.set(doc, controller)

  const offRoute = events.on('route:select', ({ islandId, source }) => {
    if (isIslandId(islandId)) {
      scrollToIsland(islandId, source === 'history' || source === 'skip' ? 'instant' : 'smooth')
    }
  })

  const initialHash = view.location.hash.slice(1)
  if (isIslandId(initialHash)) {
    scrollToIsland(initialHash, 'instant')
  }
  apply()

  const stop = () => {
    listeners.abort()
    cancelAutoDescent()
    view.cancelAnimationFrame(frame)
    view.clearTimeout(dockTimer)
    view.clearTimeout(splashTimer)
    delete viewport.dataset.shipSplash
    offRoute()
    controllers.delete(doc)
    delete main.dataset.voyageFlythrough
    delete main.dataset.voyageIsland
    delete doc.documentElement.dataset.voyageIsland
    delete doc.documentElement.dataset.voyageStep
    main.style.removeProperty('--poster-count')
    stages.forEach(stage => {
      delete stage.element.dataset.voyageStage
      delete stage.element.dataset.stageActive
      stage.element.removeAttribute('inert')
      stage.element.style.removeProperty('--slot')
      stage.element.style.removeProperty('--enter-x')
      stage.element.style.removeProperty('--exit-x')
    })
    for (const el of injectedStages) el.remove()
    if (runway.isConnected) runway.replaceWith(main)
  }

  const offMotion = events.on('motion:change', ({ reduced }) => { if (reduced) stop() })
  const offCancel = events.on('effect:cancel', ({ cause }) => { if (cause === 'dispose' || cause === 'reduced-motion') stop() })

  return () => {
    stop()
    offMotion()
    offCancel()
  }
}
