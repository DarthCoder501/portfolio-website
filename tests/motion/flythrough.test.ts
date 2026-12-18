// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { getVoyageFlythrough, mountFlythrough } from '../../src/enhance/flythrough'
import { mountFlythrough as mountResponsiveVoyage } from '../../src/enhance/responsive-voyage'
import { buildPage, mountPage } from './flythrough.fixture'
import {
  activeStageSlot,
  autoDescentEase,
  computeShipPose,
  firstSlotForIsland,
  flythroughDepth,
  slotScrollOffset,
  type VoyageStageSpec,
} from '../../src/motion/flythrough'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  delete document.documentElement.dataset.voyageIsland
  delete document.documentElement.dataset.voyageStep
})

it('maps scroll across stages cleanly and clamps ends and non-finite inputs', () => {
  expect(flythroughDepth(0, 400, 5)).toBe(0)
  expect(flythroughDepth(200, 400, 5)).toBe(2)
  expect(flythroughDepth(400, 400, 5)).toBe(4)
  expect([
    flythroughDepth(-20, 400, 5),
    flythroughDepth(900, 400, 5),
    flythroughDepth(10, 0, 5),
    flythroughDepth(10, 400, 1),
    flythroughDepth(Number.NaN, 400, 5),
  ]).toEqual([0, 4, 0, 0, 0])
  expect(slotScrollOffset(2, 400, 5)).toBe(200)
  expect(activeStageSlot(2.4, 5)).toBe(2)
  expect(activeStageSlot(2.6, 5)).toBe(3)
})

it('computes Sunny climb, summit crest, waterfall plunge, and Laboon landing poses', () => {
  const sampleStages: VoyageStageSpec[] = [
    { slot: 0, islandId: 'intro', islandLabel: 'Departure · Intro', nextIslandLabel: 'East Blue', nextIslandId: 'about', direction: 'right', bearing: 0, enterX: 0, stageKind: 'island' },
    { slot: 1, islandId: 'about', islandLabel: 'East Blue · About', nextIslandLabel: 'Reverse Mountain', nextIslandId: 'experience', direction: 'down', bearing: 90, enterX: 38, stageKind: 'island' },
    { slot: 2, islandId: 'about', islandLabel: 'Reverse Mountain · Ascent', nextIslandLabel: 'Twin Capes', nextIslandId: 'experience', direction: 'down', bearing: 90, enterX: 0, stageKind: 'reverse-mountain-ascent' },
    { slot: 3, islandId: 'about', islandLabel: 'Grand Line · Twin Capes', nextIslandLabel: 'Bounty Board', nextIslandId: 'experience', direction: 'down', bearing: 90, enterX: 0, stageKind: 'reverse-mountain-laboon' },
    { slot: 4, islandId: 'experience', islandLabel: 'Bounty Board · Experience', nextIslandLabel: 'Grand Line', nextIslandId: 'projects', direction: 'down', bearing: 90, enterX: 0, stageKind: 'poster' },
  ]

  const aboutDock = { x: 683, yPct: 87 }
  const ascentDock = { x: 460, yPct: 26 }
  const laboonDock = { x: 740, yPct: 68 }
  const posterDock = { x: 683, yPct: 53 }

  // Climbing Reverse Mountain (depth 1.0 -> 2.0): starts at bottom and climbs to top nose-up (-26deg)
  const earlyClimb = computeShipPose(1.12, sampleStages, aboutDock, ascentDock, 768)
  expect(earlyClimb.yPct).toBeCloseTo(aboutDock.yPct, 1)

  const midClimb = computeShipPose(1.5, sampleStages, aboutDock, ascentDock, 768)
  expect(midClimb.tiltDeg).toBeLessThan(-18)
  expect(midClimb.yPct).toBeLessThan(aboutDock.yPct)
  expect(midClimb.yPct).toBeGreaterThan(ascentDock.yPct)
  expect(midClimb.onMountain).toBe(true)

  const atAscent = computeShipPose(2.0, sampleStages, ascentDock, laboonDock, 768)
  expect(atAscent.tiltDeg).toBe(-26)
  expect(atAscent.yPct).toBeCloseTo(ascentDock.yPct, 1)
  expect(atAscent.onMountain).toBe(true)

  // Cresting the golden summit around depth 2.24: levels out high above docks
  const atCrest = computeShipPose(2.24, sampleStages, ascentDock, laboonDock, 768)
  expect(Math.abs(atCrest.tiltDeg)).toBeLessThan(0.5)
  expect(atCrest.yPct).toBeLessThan(ascentDock.yPct)
  expect(atCrest.yPct).toBeLessThan(laboonDock.yPct)
  expect(atCrest.scale).toBeGreaterThan(1.04)

  // Plunging down the Grand Line waterfall (depth 2.45 -> 2.58): positive nose-down tilt
  const midPlunge = computeShipPose(2.45, sampleStages, ascentDock, laboonDock, 768)
  expect(midPlunge.tiltDeg).toBeGreaterThan(20)
  expect(midPlunge.yPct).toBeGreaterThan(atCrest.yPct)

  const peakPlunge = computeShipPose(2.58, sampleStages, ascentDock, laboonDock, 768)
  expect(peakPlunge.tiltDeg).toBeCloseTo(28, 1)
  expect(peakPlunge.yPct).toBeGreaterThan(midPlunge.yPct)

  // Water-entry landing dip near bottom of waterfall before settling on sea pool
  const landingDip = computeShipPose(2.9, sampleStages, ascentDock, laboonDock, 768)
  expect(landingDip.yPct).toBeCloseTo(laboonDock.yPct + 2.4, 2)

  // Splashdown at Laboon (depth 3.0): level at 0deg on Grand Line sea
  const atLaboon = computeShipPose(3.0, sampleStages, laboonDock, posterDock, 768)
  expect(atLaboon.tiltDeg).toBe(0)
  expect(atLaboon.scale).toBeGreaterThan(1)
  expect(atLaboon.onMountain).toBe(true)

  // Sailing smoothly into the first Wanted Poster (depth 3.85 -> 4.0)
  const enteringPoster = computeShipPose(3.85, sampleStages, laboonDock, posterDock, 768)
  expect(enteringPoster.tiltDeg).toBe(0)
  expect(enteringPoster.onMountain).toBe(false)

  const atPoster = computeShipPose(4.0, sampleStages, posterDock, posterDock, 768)
  expect(atPoster.tiltDeg).toBe(0)
  expect(atPoster.scale).toBe(1)
  expect(atPoster.onMountain).toBe(false)

  // Short viewport protects top header clearance during summit crest
  const shortCrest = computeShipPose(2.24, sampleStages, ascentDock, laboonDock, 480)
  const minClearance = Math.min(26, (92 / 480) * 100) + 6
  expect(shortCrest.yPct).toBeGreaterThanOrEqual(minClearance - 0.01)
})

it('injects Reverse Mountain & Laboon stages, routes #experience directly to the first poster, and cleans up on dispose', () => {
  const { events, scrollTo, scroll } = buildPage()
  const progressEvents: Array<{ slot: number; islandId: string; islandLabel: string; nextIslandLabel: string | null; direction: string | null }> = []
  const progress = (e: Event) => {
    const d = (e as CustomEvent).detail
    progressEvents.push({
      slot: d.slot,
      islandId: d.islandId,
      islandLabel: d.islandLabel,
      nextIslandLabel: d.nextIslandLabel,
      direction: d.direction,
    })
  }
  document.addEventListener('voyage:progress', progress)
  const dispose = mountFlythrough(document, events)
  const main = document.querySelector<HTMLElement>('main')!
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const viewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
  const controller = getVoyageFlythrough(document)!

  // 1 intro + 1 about + 1 ascent + 1 laboon + 2 posters + 1 recognition + 1 projects + 1 contact = 9 stages
  expect(main.dataset.voyageFlythrough).toBe('')
  expect(controller.stages).toHaveLength(9)
  expect(document.querySelectorAll('[data-voyage-stage]')).toHaveLength(9)
  expect(document.querySelectorAll('main > section')).toHaveLength(5)
  expect(document.querySelectorAll('h1')).toHaveLength(1)
  expect(document.querySelectorAll('h2')).toHaveLength(4)

  // Both Reverse Mountain stages share islandId 'about' so #about -> 1 and #experience -> 4 (sju-swe)
  expect(firstSlotForIsland(controller.stages, 'about')).toBe(1)
  expect(firstSlotForIsland(controller.stages, 'experience')).toBe(4)
  expect(controller.stages[2]).toMatchObject({
    slot: 2,
    islandId: 'about',
    islandLabel: 'Reverse Mountain · Ascent',
    nextIslandLabel: 'Twin Capes',
    stageKind: 'reverse-mountain-ascent',
  })
  expect(controller.stages[3]).toMatchObject({
    slot: 3,
    islandId: 'about',
    islandLabel: 'Grand Line · Twin Capes',
    nextIslandLabel: 'Bounty Board',
    stageKind: 'reverse-mountain-laboon',
  })

  expect(progressEvents[0]).toEqual({
    slot: 0,
    islandId: 'intro',
    islandLabel: 'Departure · Intro',
    nextIslandLabel: 'East Blue',
    direction: 'right',
  })

  // span = 900 - 100 = 800 across 8 steps => 100px per slot
  Object.defineProperty(runway, 'offsetHeight', { configurable: true, value: 900 })

  // Slot 2: Reverse Mountain Ascent
  const summit = document.querySelector('[data-reverse-mountain="ascent"] [data-ship-anchor]')!
  Object.defineProperty(summit, 'offsetTop', { value: 40 })
  expect(viewport.style.getPropertyValue('--rm-ascent-slot')).toBe('2')
  expect(viewport.style.getPropertyValue('--rm-ascent-duration')).toBe('8000ms')
  runway.getBoundingClientRect = () => ({ top: -200, bottom: 700, left: 0, right: 0, width: 1200, height: 900, x: 0, y: -200, toJSON: () => ({}) })
  scroll(200)
  expect(viewport.style.getPropertyValue('--voyage-depth')).toBe('2.0000')
  expect(viewport.style.getPropertyValue('--rm-canal-rise')).toBe('120px')
  expect(viewport.style.getPropertyValue('--ship-tilt')).toBe('-26.00deg')
  expect(viewport.dataset.shipLayer).toBe('mountain')
  expect(document.querySelector('[data-stage-active]')?.getAttribute('data-reverse-mountain')).toBe('ascent')
  expect(progressEvents.at(-1)).toMatchObject({
    slot: 2,
    islandId: 'about',
    islandLabel: 'Reverse Mountain · Ascent',
    nextIslandLabel: 'Twin Capes',
  })

  // Slot 3: Twin Capes & Laboon Grand Line Welcome
  runway.getBoundingClientRect = () => ({ top: -300, bottom: 600, left: 0, right: 0, width: 1200, height: 900, x: 0, y: -300, toJSON: () => ({}) })
  scroll(300)
  expect(viewport.style.getPropertyValue('--voyage-depth')).toBe('3.0000')
  expect(viewport.style.getPropertyValue('--ship-tilt')).toBe('0.00deg')
  expect(document.querySelector('[data-stage-active]')?.getAttribute('data-reverse-mountain')).toBe('laboon')
  expect(progressEvents.at(-1)).toMatchObject({
    slot: 3,
    islandId: 'about',
    islandLabel: 'Grand Line · Twin Capes',
    nextIslandLabel: 'Bounty Board',
  })

  // Slot 4: First Wanted Poster (sju-swe)
  runway.getBoundingClientRect = () => ({ top: -400, bottom: 500, left: 0, right: 0, width: 1200, height: 900, x: 0, y: -400, toJSON: () => ({}) })
  scroll(400)
  expect(viewport.style.getPropertyValue('--voyage-depth')).toBe('4.0000')
  expect(document.querySelector('[data-stage-active]')?.getAttribute('data-poster')).toBe('sju-swe')

  // Direct route selection to 'experience' jumps straight to slot 4 (sju-swe at 400px), not slot 2!
  events.emit('route:select', { islandId: 'experience', source: 'map' })
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 400, behavior: 'smooth' })

  // Focus on second poster flies directly to slot 5 (500px)
  document.querySelectorAll<HTMLButtonElement>('[data-poster] button')[1].focus()
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 500, behavior: 'instant' })

  // Route selection to 'projects' (slot 7 -> 700px)
  events.emit('route:select', { islandId: 'projects', source: 'map' })
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 700, behavior: 'smooth' })

  document.removeEventListener('voyage:progress', progress)
  // Dispose removes injected Reverse Mountain stages, runway, and ship cleanly
  dispose()
  expect(main.dataset.voyageFlythrough).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(document.querySelector('[data-reverse-mountain="ascent"]')).toBeNull()
  expect(document.querySelector('[data-reverse-mountain="laboon"]')).toBeNull()
  expect(document.querySelector('.voyage-sunny-sail')).toBeNull()
  expect(getVoyageFlythrough(document)).toBeUndefined()
})

it('keeps static layout without injecting Reverse Mountain when motion is reduced', () => {
  const { events } = buildPage(true)
  mountFlythrough(document, events)
  expect(document.querySelector('main')?.dataset.voyageFlythrough).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(document.querySelectorAll('[data-reverse-mountain]')).toHaveLength(0)
})

it('handles missing routes, invalid spans and clipped stage indices', () => {
  expect(firstSlotForIsland([], 'intro')).toBe(0)
  expect(flythroughDepth(Infinity, 100, 3)).toBe(0)
  expect(flythroughDepth(30, NaN, 3)).toBe(0)
  expect(flythroughDepth(-30, -100, 3)).toBe(0)
  expect(flythroughDepth(30, 100, 0)).toBe(0)
  expect(slotScrollOffset(3, 100, 1)).toBe(0)
  expect(slotScrollOffset(3, 100, 0)).toBe(0)
  expect(slotScrollOffset(2, -100, 4)).toBe(0)
  expect(slotScrollOffset(-1, 100, 4)).toBe(0)
  expect(slotScrollOffset(5, 100, 4)).toBe(100)
  expect(activeStageSlot(NaN, 1)).toBe(0)
  expect(slotScrollOffset(NaN, 0, 4)).toBe(0)
  expect(activeStageSlot(2, 0)).toBe(0)
  expect(activeStageSlot(-1, 4)).toBe(0)
  expect(activeStageSlot(10, 4)).toBe(3)
})

it('keeps dock coordinates and pitch across viewport sizes and truncated journeys', () => {
  const { events } = buildPage()
  const dispose = mountFlythrough(document, events)
  const { stages } = getVoyageFlythrough(document)!
  const start = { x: 125.87, yPct: 31 }
  const finish = { x: 547, yPct: 63 }
  const pose = (depth: number, route = stages, height = 800) =>
    computeShipPose(depth, route, start, finish, height)
  expect(pose(0, [])).toEqual({ xExpr: '125.9px', yPct: 31, tiltDeg: 0, scale: 1, onMountain: false })
  expect(pose(-1)).toEqual(pose(0))
  expect(pose(Infinity)).toEqual(pose(0))
  expect(pose(10)).toEqual(pose(8))
  expect(pose(0, [stages[2]])).toEqual({ xExpr: '125.9px', yPct: 31, tiltDeg: -26, scale: 1.04, onMountain: true })
  expect(pose(0, [stages[3]])).toEqual({ xExpr: '125.9px', yPct: 31, tiltDeg: 0, scale: 1.04, onMountain: true })
  expect(pose(0.5, [stages[2], stages[4]])).toEqual(pose(4.5))
  expect(pose(0.5, [stages[1], stages[3]])).toEqual(pose(4.5))
  expect(pose(1.25).onMountain).toBe(false)
  expect(pose(0.72, stages.slice(3)).onMountain).toBe(false)
  for (const height of [0, -20, NaN, Infinity]) expect(pose(2.24, stages, height).yPct).toBeCloseTo(25)
  expect(pose(2.24, stages, 200).yPct).toBeCloseTo(32)
  expect(pose(2.24, stages, 480).yPct).toBeCloseTo(25.16667)
  expect([0.3, 1.3, 1.95, 2.2, 2.5, 2.8, 3.3, 4.3, 5.3].map(depth => {
    const { xExpr, yPct, tiltDeg, scale, onMountain } = pose(depth)
    return [depth, xExpr, yPct.toFixed(4), tiltDeg.toFixed(4), scale.toFixed(4), onMountain]
  })).toMatchSnapshot()
  dispose()
})

it('renders labeled logbook plaques, decorative scenes and ship anchors', () => {
  const { events } = buildPage()
  const dispose = mountFlythrough(document, events)
  for (const name of ['ascent', 'laboon']) {
    const stage = document.querySelector(`.rm-stage.rm-stage--${name}[data-reverse-mountain="${name}"]`)!
    const layout = stage.querySelector(`.rm-stage-layout.rm-stage-layout--${name}`)!
    const scene = layout.querySelector(`.rm-scene.rm-scene--${name}[aria-hidden="true"]`)!
    expect(scene.querySelector('svg')).toBeTruthy()
    expect(scene.querySelector(`.rm-ship-anchor.rm-ship-anchor--${name}[data-ship-anchor="${name}"]`)).toBeTruthy()
    const plaque = layout.querySelector('.rm-plaque.voyage-card[role="region"]')!
    expect(plaque.querySelector('.rm-plaque-divider-wrap[aria-hidden="true"] svg')).toBeTruthy()
    expect([
      plaque.getAttribute('aria-label'),
      ...['p.rm-plaque-eyebrow', 'h3.rm-plaque-title', 'p.rm-plaque-copy', 'p.rm-plaque-cue']
        .map(selector => plaque.querySelector(selector)!.textContent),
    ]).toMatchSnapshot(name)
  }
  dispose()
})

it('positions the ship relative to nested stage anchors and poster channels', () => {
  const { events, scroll } = buildPage()
  const poster = document.querySelector<HTMLElement>('[data-poster]')!
  const channel = document.createElement('div')
  channel.className = 'poster-sea-channel'
  poster.append(channel)
  const dispose = mountFlythrough(document, events)
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const viewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
  const stage = document.querySelector<HTMLElement>('[data-reverse-mountain="laboon"]')!
  const anchor = stage.querySelector<HTMLElement>('[data-ship-anchor]')!
  const scene = anchor.parentElement!
  function box(element: HTMLElement, width: number, height: number, left = 0, top = 0, parent: HTMLElement | null = null) {
    Object.defineProperties(element, {
      offsetWidth: { configurable: true, value: width },
      offsetHeight: { configurable: true, value: height },
      offsetLeft: { configurable: true, value: left },
      offsetTop: { configurable: true, value: top },
      offsetParent: { configurable: true, value: parent },
    })
  }
  box(runway, 1200, 900)
  runway.getBoundingClientRect = () => new DOMRect(0, -window.scrollY, 1200, 900)
  box(poster, 800, 80)
  box(channel, 100, 70, 230)
  box(scene, 300, 60, 80, 12, stage)
  box(anchor, 20, 8, 101, 20, scene)
  const position = (offset: number) => {
    scroll(offset)
    return ['--ship-x', '--ship-y'].map(name => viewport.style.getPropertyValue(name))
  }
  expect(position(100)).toEqual(['600.0px', '87.00%'])
  expect(position(200)).toEqual(['calc(408.0px + min(0.00vw, 0.0px))', '26.00%'])
  box(stage, 0, 80)
  expect(position(300)).toEqual(['636.0px', '68.00%'])
  box(stage, 800, 0)
  expect(position(300)).toEqual(['636.0px', '68.00%'])
  box(stage, 800, 80, 70, 6)
  expect(position(300)).toEqual(['391.0px', '46.00%'])
  box(anchor, 20, 8, 101, 20, runway)
  box(runway, 1200, 900, 33, 11)
  expect(position(300)).toEqual(['311.0px', '34.00%'])
  expect(position(400)).toEqual(['480.0px', '53.00%'])
  dispose()
})

it('synchronizes the backdrop, route, stage styles and accessibility state', () => {
  const updates: CustomEvent[] = []
  const listen = (event: Event) => updates.push(event as CustomEvent)
  document.addEventListener('voyage:progress', listen)
  const { controller, runway, viewport, scroll, dispose } = mountPage()
  const main = document.querySelector('main')!
  expect(runway.matches('.voyage-runway')).toBe(true)
  expect(runway.style.getPropertyValue('--voyage-count')).toBe('9')
  expect(viewport.matches('.voyage-viewport')).toBe(true)
  expect(viewport.querySelector('.voyage-sea-world[aria-hidden="true"] .voyage-ocean-waves')).toBeTruthy()
  expect(viewport.querySelector('.voyage-sunny-sail[aria-hidden="true"] img[src="/art/voyage/sunny-cutout.svg"]')).toBeTruthy()
  expect(main.style.getPropertyValue('--poster-count')).toBe('2')
  const stages = [...main.querySelectorAll<HTMLElement>('[data-voyage-stage]')]
  expect(stages.map((stage, i) => [
    stage.dataset.voyageStage, controller.stages[i].stageKind, stage.style.getPropertyValue('--slot'),
    stage.style.getPropertyValue('--enter-x'), stage.style.getPropertyValue('--exit-x'),
  ])).toMatchSnapshot()
  scroll(3)
  expect(viewport.hasAttribute('data-ship-underway')).toBe(false)
  scroll(25)
  expect(viewport.hasAttribute('data-ship-underway')).toBe(true)
  expect(viewport.hasAttribute('data-ship-port')).toBe(false)
  expect(viewport.style.getPropertyValue('--voyage-drift-x')).toBe('1.52vw')
  expect(viewport.style.getPropertyValue('--voyage-progress')).toBe('0.0313')
  scroll(250)
  expect(viewport.style.getPropertyValue('--ship-scale')).toBe('1.100')
  expect(viewport.style.getPropertyValue('--ship-x')).toBe('calc(585.1px + min(1.50vw, 24.0px))')
  scroll(501)
  expect(viewport.hasAttribute('data-ship-port')).toBe(false)
  scroll(525)
  expect(viewport.hasAttribute('data-ship-port')).toBe(true)
  expect(viewport.dataset.shipLayer).toBeUndefined()
  expect(viewport.style.getPropertyValue('--voyage-drift-x')).toBe('-1.52vw')
  expect(main.dataset.voyageIsland).toBe('experience')
  expect(document.documentElement.dataset.voyageIsland).toBe('experience')
  expect(document.documentElement.dataset.voyageStep).toBe('5')
  expect(document.querySelector('nav [aria-current="location"]')?.getAttribute('href')).toBe('#experience')
  expect(stages.filter(stage => !stage.hasAttribute('inert'))).toEqual([stages[5]])
  expect(updates).toHaveLength(3)
  scroll(800)
  expect(updates.at(-1)!.detail).toEqual({
    depth: 8, slot: 8, totalStages: 9, islandId: 'contact', islandLabel: controller.stages[8].islandLabel,
    direction: null, bearing: null, isLast: true, nextIslandLabel: null, nextIslandId: null,
  })
  document.removeEventListener('voyage:progress', listen)
  dispose()
  expect(main.isConnected).toBe(true)
  expect(main.style.getPropertyValue('--poster-count')).toBe('')
  expect(main.dataset.voyageIsland).toBeUndefined()
  expect(document.documentElement.dataset.voyageStep).toBeUndefined()
  expect(document.documentElement.dataset.voyageIsland).toBeUndefined()
  for (const stage of stages) {
    expect(stage.matches('[inert], [data-voyage-stage], [data-stage-active]')).toBe(false)
    expect(stage.style.length).toBe(0)
  }
})

it('supports partial pages and leaves a single stage static', () => {
  const { events } = buildPage()
  const main = document.querySelector('main')!
  main.innerHTML = '<section id="intro"></section>'
  mountFlythrough(document, events)
  expect(getVoyageFlythrough(document)).toBeUndefined()
  main.insertAdjacentHTML('beforeend', '<section id="projects"></section>')
  const dispose = mountFlythrough(document, events)
  expect(getVoyageFlythrough(document)!.stages.map(s => [s.islandId, s.direction])).toEqual([['intro', 'right'], ['projects', null]])
  dispose()
})

it('handles history, skip, initial hash and focus without scrolling the active stage', () => {
  history.replaceState(null, '', '#experience')
  const { events, scrollTo, dispose, controller } = mountPage()
  history.replaceState(null, '', location.pathname)
  expect(scrollTo).toHaveBeenCalledWith({ top: 0.5, behavior: 'instant' })
  scrollTo.mockClear()
  document.querySelector('h1')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  document.querySelector('#experience-heading')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  expect(scrollTo).not.toHaveBeenCalled()
  for (const source of ['skip', 'history'] as const) {
    events.emit('route:select', { islandId: 'about', source })
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 100, behavior: 'instant' })
    scrollTo.mockClear()
  }
  controller.scrollToIsland('contact')
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'smooth' })
  dispose()
})

it.each(['dispose', 'reduced-motion', 'preference'] as const)('restores static content on %s', cause => {
  const { events, dispose, scrollTo } = mountPage()
  events.emit('motion:change', { reduced: false })
  events.emit('effect:cancel', { cause: 'hidden' })
  expect(getVoyageFlythrough(document)).toBeDefined()
  if (cause === 'preference') events.emit('motion:change', { reduced: true })
  else events.emit('effect:cancel', { cause })
  expect(getVoyageFlythrough(document)).toBeUndefined()
  events.emit('route:select', { islandId: 'about', source: 'map' })
  expect(scrollTo).not.toHaveBeenCalled()
  dispose()
  expect(document.querySelector('main')).toBeTruthy()
})

it('weaves the full poster sequence and repeats its bearings', () => {
  const { events } = buildPage()
  const board = document.querySelector('[data-board]')!
  for (let index = 2; index < 9; index++) board.append(board.firstElementChild!.cloneNode(true))
  document.querySelector('[data-strip]')!.remove()
  const dispose = mountFlythrough(document, events)
  const { stages } = getVoyageFlythrough(document)!
  expect(stages.filter(stage => stage.stageKind === 'poster').map(stage => stage.bearing))
    .toEqual([90, 180, 90, 0, 90, 180, 90, 90, 180])
  expect(stages[1].nextIslandLabel).toBe('Reverse Mountain')
  expect(stages[2].nextIslandId).toBe('experience')
  expect(stages[3].direction).toBe('down')
  dispose()
})

it('coalesces frames, updates on resize and announces island changes once per crossing', () => {
  const { events, scroll } = buildPage()
  const changed = vi.fn()
  events.on('island:change', changed)
  const dispose = mountFlythrough(document, events)
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  Object.defineProperty(runway, 'offsetHeight', { value: 900 })
  runway.getBoundingClientRect = () => new DOMRect(0, 40 - window.scrollY, 1200, 900)
  const request = vi.spyOn(window, 'requestAnimationFrame')
  const cancel = vi.spyOn(window, 'cancelAnimationFrame')
  window.dispatchEvent(new Event('resize'))
  expect(request).toHaveBeenCalledTimes(1)
  scroll(140)
  expect(request).toHaveBeenCalledTimes(1)
  scroll(240)
  scroll(340)
  scroll(440)
  expect(changed.mock.calls).toEqual([[{ islandId: 'intro' }], [{ islandId: 'about' }], [{ islandId: 'experience' }]])
  const controller = getVoyageFlythrough(document)!
  controller.scrollToSlot(2)
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 240, behavior: 'smooth' })
  window.dispatchEvent(new Event('resize'))
  dispose()
  expect(cancel).toHaveBeenCalledWith(1)
  request.mockRestore()
  cancel.mockRestore()
})

it('leaves detached documents, missing main and unavailable media queries alone', () => {
  const { events } = buildPage()
  const detached = document.implementation.createHTMLDocument()
  detached.body.innerHTML = document.body.innerHTML
  mountFlythrough(detached, events)()
  expect(getVoyageFlythrough(detached)).toBeUndefined()
  vi.stubGlobal('matchMedia', undefined)
  mountFlythrough(document, events)()
  expect(getVoyageFlythrough(document)).toBeUndefined()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  document.querySelector('main')!.remove()
  mountFlythrough(document, events)()
  expect(getVoyageFlythrough(document)).toBeUndefined()
})

it('leaves a detached runway intact on disposal', () => {
  const { runway, dispose } = mountPage()
  const fragment = document.createDocumentFragment()
  fragment.append(runway)
  dispose()
  expect(fragment.firstChild).toBe(runway)
  expect(runway.querySelector('main')).toBeTruthy()
})

it('ignores unknown route and focus targets and unsubscribes on disposal', () => {
  const { events, dispose, scrollTo } = mountPage()
  events.emit('route:select', { islandId: 'unknown' as never, source: 'map' })
  const other = document.createElement('button')
  other.dataset.voyageStage = 'unknown'
  document.querySelector('main')!.append(other)
  other.focus()
  dispose()
  expect(scrollTo).not.toHaveBeenCalled()
})

it('releases motion and cancellation subscriptions when the session ends', () => {
  const { events, dispose } = mountPage()
  const cancel = vi.spyOn(window, 'cancelAnimationFrame')
  dispose()
  cancel.mockClear()
  events.emit('motion:change', { reduced: true })
  events.emit('effect:cancel', { cause: 'dispose' })
  expect(cancel).not.toHaveBeenCalled()
  cancel.mockRestore()
})

it('supports a voyage starting at About and keeps all downward bearings', () => {
  const { events } = buildPage()
  document.querySelector('#intro')!.remove()
  const dispose = mountFlythrough(document, events)
  const { stages } = getVoyageFlythrough(document)!
  expect(stages.map(s => s.direction)).toEqual(['down', 'down', 'down', 'down', 'left', 'right', 'down', null])
  dispose()
})

it('marks active and inactive stages and drifts back toward center on departure', () => {
  const { runway, viewport, scroll, dispose } = mountPage()
  expect(runway.dataset.voyageRunway).toBe('')
  expect(viewport.dataset.voyageViewport).toBe('')
  expect(document.getElementById('intro')!.dataset.stageActive).toBe('')
  expect(document.getElementById('about')!.getAttribute('inert')).toBe('')
  const progress = vi.fn()
  document.addEventListener('voyage:progress', progress, { once: true })
  scroll(125)
  expect(progress.mock.calls[0][0].detail.isLast).toBe(false)
  expect(viewport.style.getPropertyValue('--voyage-drift-x')).toBe('4.56vw')
  scroll(599)
  expect(viewport.hasAttribute('data-ship-port')).toBe(false)
  dispose()
})

it('detaches focus navigation even if the page is enhanced again', () => {
  const { dispose, scrollTo } = mountPage()
  dispose()
  const button = document.querySelector('button')!
  button.closest<HTMLElement>('[data-poster]')!.dataset.voyageStage = 'experience'
  button.focus()
  expect(scrollTo).not.toHaveBeenCalled()
})

it('uses native scrolling on compact mobile viewports and cleanly switches across 768px', () => {
  const { events } = buildPage(false)
  vi.stubGlobal('innerWidth', 390)

  const stops: Event[] = []
  document.addEventListener('voyage:flythrough-stop', e => stops.push(e))

  const dispose = mountResponsiveVoyage(document, events)
  const main = document.querySelector<HTMLElement>('main')!

  expect(document.documentElement.dataset.voyageMobile).toBe('true')
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(main.dataset.voyageFlythrough).toBeUndefined()
  expect(getVoyageFlythrough(document)).toBeUndefined()
  expect(document.querySelectorAll('[inert]')).toHaveLength(0)

  // Resizing above 768px mounts the 3D flythrough cleanly
  vi.stubGlobal('innerWidth', 1024)
  window.dispatchEvent(new Event('resize'))
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()
  expect(document.querySelector('[data-voyage-runway]')).not.toBeNull()
  expect(getVoyageFlythrough(document)).toBeDefined()

  // Resizing back to mobile tears down the runway, clears inert, and notifies Log Pose
  vi.stubGlobal('innerWidth', 390)
  window.dispatchEvent(new Event('resize'))
  expect(stops).toHaveLength(1)
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()
  expect(document.querySelectorAll('[inert]')).toHaveLength(0)
  expect(document.documentElement.dataset.voyageMobile).toBe('true')

  dispose()
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()

  // Also works with MediaQueryList event listeners when provided
  const compactListeners = new Set<() => void>()
  const removeSpy = vi.fn((_: string, fn: () => void) => compactListeners.delete(fn))
  let compactMatches = true
  vi.stubGlobal('innerWidth', 1024)
  vi.stubGlobal('matchMedia', (query: string) => (
    query.includes('max-width')
      ? {
          get matches() { return compactMatches },
          addEventListener: (type: string, fn: () => void) => { if (type === 'change') compactListeners.add(fn) },
          removeEventListener: removeSpy,
        }
      : { matches: false }
  ))
  const disposeMql = mountResponsiveVoyage(document, events)
  expect(document.documentElement.dataset.voyageMobile).toBe('true')
  expect(document.querySelector('[data-voyage-runway]')).toBeNull()

  compactMatches = false
  compactListeners.forEach(fn => fn())
  expect(document.querySelector('[data-voyage-runway]')).not.toBeNull()

  disposeMql()
  expect(removeSpy).toHaveBeenCalledWith('change', expect.any(Function))
  expect(document.documentElement.dataset.voyageMobile).toBeUndefined()
})

it('stops on reduced motion, resumes once, and releases resize and event subscriptions', () => {
  const { events } = buildPage()
  vi.stubGlobal('innerWidth', 768)
  const dispose = mountResponsiveVoyage(document, events)
  expect(document.documentElement.dataset.voyageMobile).toBe('true')
  const resize = () => window.dispatchEvent(new Event('resize'))
  vi.stubGlobal('innerWidth', 769)
  resize()
  resize()
  expect(document.querySelectorAll('[data-voyage-runway]')).toHaveLength(1)
  events.emit('effect:cancel', { cause: 'skip' })
  expect(getVoyageFlythrough(document)).toBeDefined()
  events.emit('motion:change', { reduced: true })
  resize()
  expect(getVoyageFlythrough(document)).toBeUndefined()
  expect(document.querySelector('nav [aria-current]')).toBeNull()
  events.emit('motion:change', { reduced: false })
  expect(getVoyageFlythrough(document)).toBeDefined()
  events.emit('effect:cancel', { cause: 'reduced-motion' })
  expect(getVoyageFlythrough(document)).toBeUndefined()
  events.emit('motion:change', { reduced: false })
  events.emit('effect:cancel', { cause: 'dispose' })
  resize()
  expect(getVoyageFlythrough(document)).toBeUndefined()
  dispose()
})

it('releases the mobile layout and all subscriptions when the session is cancelled', () => {
  const { events } = buildPage()
  vi.stubGlobal('innerWidth', 380)
  mountResponsiveVoyage(document, events)
  const mobile = () => document.documentElement.dataset.voyageMobile
  expect(mobile()).toBe('true')
  events.emit('effect:cancel', { cause: 'reduced-motion' })
  expect(mobile()).toBeUndefined()
  window.dispatchEvent(new Event('resize'))
  expect(mobile()).toBeUndefined()
  events.emit('motion:change', { reduced: false })
  expect(mobile()).toBe('true')
  events.emit('effect:cancel', { cause: 'dispose' })
  expect(mobile()).toBeUndefined()
  events.emit('motion:change', { reduced: false })
  expect(mobile()).toBeUndefined()
  document.documentElement.dataset.voyageMobile = 'external'
  events.emit('effect:cancel', { cause: 'dispose' })
  expect(mobile()).toBe('external')
})

it('eases auto-descent progress monotonically and clamps invalid values', () => {
  expect(autoDescentEase(Number.NaN)).toBe(0)
  expect(autoDescentEase(-0.5)).toBe(0)
  expect(autoDescentEase(0)).toBe(0)
  expect(autoDescentEase(0.25)).toBeCloseTo(0.15625)
  expect(autoDescentEase(0.5)).toBeCloseTo(0.5)
  expect(autoDescentEase(0.75)).toBeCloseTo(0.84375)
  expect(autoDescentEase(1)).toBe(1)
  expect(autoDescentEase(1.5)).toBe(1)
})

it('automatically descends from Reverse Mountain summit to Laboon and triggers landing splash', () => {
  vi.useFakeTimers()
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrameId = 1
  const page = buildPage()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextFrameId++
    frames.set(id, cb)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id)
  })
  const flushFrames = (now: number) => {
    const queued = [...frames.entries()]
    frames.clear()
    for (const [, cb] of queued) cb(now)
  }

  const dispose = mountFlythrough(document, page.events)
  const controller = getVoyageFlythrough(document)!
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const viewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
  Object.defineProperty(runway, 'offsetHeight', { configurable: true, value: 900 })
  runway.getBoundingClientRect = () => new DOMRect(0, -window.scrollY, 1200, 900)
  expect(viewport.querySelector('.voyage-sunny-sail .voyage-ship-splash')).toBeTruthy()

  const scrollAt = (position: number, now = 0) => {
    vi.stubGlobal('scrollY', position)
    window.dispatchEvent(new Event('scroll'))
    flushFrames(now)
  }

  // Exact summit boundaries: 1.94 does not trigger, 1.95 does trigger, > 2.05 does not trigger
  scrollAt(194)
  vi.advanceTimersByTime(160)
  flushFrames(500)
  expect(page.scrollTo).not.toHaveBeenCalled()
  expect(viewport.dataset.shipClimbing).toBeUndefined()

  // Jump past summit (> 2.05) does not trigger auto-descent
  scrollAt(206)
  vi.advanceTimersByTime(160)
  flushFrames(600)
  expect(page.scrollTo).not.toHaveBeenCalled()
  expect(viewport.dataset.shipClimbing).toBeUndefined()

  // Starting from 1.95 (not < 1.95) does not trigger auto-descent
  scrollAt(195)
  scrollAt(200)
  vi.advanceTimersByTime(160)
  flushFrames(700)
  expect(page.scrollTo).not.toHaveBeenCalled()
  expect(viewport.dataset.shipClimbing).toBeUndefined()

  // Leaving the dock by scrolling in either direction cancels the automatic trip.
  scrollAt(100)
  scrollAt(195)
  expect(viewport.dataset.shipClimbing).toBe('')
  scrollAt(195)
  expect(viewport.dataset.shipClimbing).toBe('')
  scrollAt(194)
  expect(viewport.dataset.shipClimbing).toBeUndefined()
  scrollAt(195)
  scrollAt(206)
  expect(viewport.dataset.shipClimbing).toBeUndefined()
  vi.advanceTimersByTime(180)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 200, behavior: 'smooth' })
  page.scrollTo.mockClear()

  // A fresh arrival starts a full eight-second climb and clears pending docking.
  scrollAt(100)
  scrollAt(195)
  vi.advanceTimersByTime(180)
  expect(page.scrollTo).not.toHaveBeenCalled()
  scrollAt(205)
  expect(viewport.dataset.shipClimbing).toBe('')
  vi.advanceTimersByTime(7819)
  flushFrames(999)
  expect(page.scrollTo).not.toHaveBeenCalled()
  expect(viewport.dataset.shipClimbing).toBe('')
  vi.advanceTimersByTime(1)
  flushFrames(1000)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 205, behavior: 'instant' })
  // Pending 180ms dockTimer was cleared by scheduleAutoDescent
  vi.advanceTimersByTime(30)
  expect(page.scrollTo).not.toHaveBeenCalledWith({ top: 200, behavior: 'smooth' })

  // Scrolling while autoDescentActive is true does not schedule another auto-descent
  scrollAt(100)
  scrollAt(200)
  vi.advanceTimersByTime(8000)

  flushFrames(1475)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 252.5, behavior: 'instant' })

  // Reaching the bottom completes auto-descent and triggers landing splash + shake
  flushFrames(1950)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: 'instant' })
  expect(viewport.dataset.shipSplash).toBe('landing')

  // Duplicate landing trigger while splash is active does not schedule a second timer
  const setTimeoutSpy = vi.spyOn(window, 'setTimeout')
  vi.advanceTimersByTime(400)
  scrollAt(250)
  scrollAt(300)
  expect(setTimeoutSpy).not.toHaveBeenCalledWith(expect.any(Function), 820)
  setTimeoutSpy.mockRestore()
  vi.advanceTimersByTime(420)
  expect(viewport.dataset.shipSplash).toBeUndefined()

  expect(viewport.dataset.shipClimbing).toBeUndefined()

  // After completion, autoDescentActive is reset and exact upper boundary (2.05) triggers again
  page.scrollTo.mockClear()
  scrollAt(100)
  scrollAt(205)
  vi.advanceTimersByTime(8000)
  expect(page.scrollTo).not.toHaveBeenCalledWith({ top: 200, behavior: 'smooth' })
  flushFrames(2200)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 205, behavior: 'instant' })
  flushFrames(3150)
  expect(page.scrollTo).toHaveBeenLastCalledWith({ top: 300, behavior: 'instant' })
  vi.advanceTimersByTime(820)
  expect(viewport.dataset.shipSplash).toBeUndefined()

  // Scrolling backward from Laboon (slot 3) to Ascent (slot 2) does NOT trap the user
  page.scrollTo.mockClear()
  scrollAt(200)
  vi.advanceTimersByTime(500)
  flushFrames(3000)
  expect(page.scrollTo).not.toHaveBeenCalled()

  // Exact landing splash boundaries
  // 1) previousDepth < 1.95 -> 2.95 does not trigger
  scrollAt(194)
  scrollAt(295)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 2) previousDepth >= 2.95 -> 3.00 does not trigger
  scrollAt(300)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 3) 2.50 -> 2.94 does not trigger
  scrollAt(250)
  scrollAt(294)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 4) 2.50 -> 3.11 does not trigger
  scrollAt(250)
  scrollAt(311)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 5) Rewinding from poster (slot 4) to Laboon (slot 3) does not trigger
  scrollAt(400)
  scrollAt(300)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 6) Exact lower boundary 1.95 -> 2.95 triggers splash
  scrollAt(195)
  scrollAt(295)
  expect(viewport.dataset.shipSplash).toBe('landing')
  vi.advanceTimersByTime(820)
  expect(viewport.dataset.shipSplash).toBeUndefined()
  // 7) Exact upper boundary 2.94 -> 3.10 triggers splash
  scrollAt(294)
  scrollAt(310)
  expect(viewport.dataset.shipSplash).toBe('landing')

  // scrollToSlot cancels an in-flight auto-descent
  scrollAt(100)
  scrollAt(200)
  vi.advanceTimersByTime(8000)
  flushFrames(4000)
  page.scrollTo.mockClear()
  controller.scrollToSlot(1, 'instant')
  expect(page.scrollTo).toHaveBeenCalledTimes(1)
  expect(viewport.dataset.shipClimbing).toBeUndefined()
  flushFrames(4500)
  expect(page.scrollTo).toHaveBeenCalledTimes(1)

  // dispose clears pending auto-descent timer and active splash timer
  scrollAt(100)
  scrollAt(200)
  page.scrollTo.mockClear()
  const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout')
  dispose()
  expect(clearTimeoutSpy).toHaveBeenCalledTimes(3)
  clearTimeoutSpy.mockRestore()
  expect(viewport.dataset.shipSplash).toBeUndefined()
  vi.advanceTimersByTime(1000)
  flushFrames(6000)
  expect(page.scrollTo).not.toHaveBeenCalled()
})

it('cancels Reverse Mountain auto-descent on touchstart or map open and handles absent intro or about', () => {
  vi.useFakeTimers()
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrameId = 1
  const page = buildPage()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextFrameId++
    frames.set(id, cb)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id)
  })
  const flushFrames = (now: number) => {
    const queued = [...frames.entries()]
    frames.clear()
    for (const [, cb] of queued) cb(now)
  }

  const dispose = mountFlythrough(document, page.events)
  const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  Object.defineProperty(runway, 'offsetHeight', { configurable: true, value: 900 })
  runway.getBoundingClientRect = () => new DOMRect(0, -window.scrollY, 1200, 900)

  const scrollAt = (position: number, now = 0) => {
    vi.stubGlobal('scrollY', position)
    window.dispatchEvent(new Event('scroll'))
    flushFrames(now)
  }

  // Touchstart cancels pending auto-descent even if touch ends before the 8000ms timer fires
  scrollAt(100)
  scrollAt(200)
  document.body.dispatchEvent(Object.assign(new Event('touchstart', { bubbles: true }), { touches: [{ clientX: 50, clientY: 50 }] }))
  document.body.dispatchEvent(Object.assign(new Event('touchcancel', { bubbles: true }), { touches: [], changedTouches: [] }))
  vi.advanceTimersByTime(8000)
  flushFrames(1000)
  expect(page.scrollTo).not.toHaveBeenCalled()

  // Map open before summit prevents the climb from starting.
  document.documentElement.dataset.mapOpen = ''
  scrollAt(100)
  scrollAt(200)
  expect(document.querySelector('[data-ship-climbing]')).toBeNull()
  vi.advanceTimersByTime(300)
  flushFrames(1500)
  expect(page.scrollTo).not.toHaveBeenCalled()
  delete document.documentElement.dataset.mapOpen
  page.scrollTo.mockClear()

  // Map open cancels in-flight auto-descent and resets active state so a later crossing works
  scrollAt(100)
  scrollAt(200)
  vi.advanceTimersByTime(8000)
  flushFrames(2000)
  expect(page.scrollTo).toHaveBeenCalledTimes(1)
  document.documentElement.dataset.mapOpen = ''
  flushFrames(2500)
  expect(page.scrollTo).toHaveBeenCalledTimes(1)
  delete document.documentElement.dataset.mapOpen

  scrollAt(100)
  scrollAt(200)
  vi.advanceTimersByTime(8000)
  flushFrames(2700)
  expect(page.scrollTo).toHaveBeenCalledTimes(2)

  dispose()

  // Route without #about (ascentSlot === -1) never schedules auto-descent or landing splash
  const noAbout = buildPage()
  document.querySelector('#about')!.remove()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextFrameId++
    frames.set(id, cb)
    return id
  })
  const disposeNoAbout = mountFlythrough(document, noAbout.events)
  const noAboutRunway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
  const noAboutViewport = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
  Object.defineProperty(noAboutRunway, 'offsetHeight', { configurable: true, value: 600 })
  noAboutRunway.getBoundingClientRect = () => new DOMRect(0, -window.scrollY, 1200, 600)
  vi.stubGlobal('scrollY', 0)
  window.dispatchEvent(new Event('scroll'))
  flushFrames(3000)
  vi.advanceTimersByTime(300)
  flushFrames(3500)
  expect(noAbout.scrollTo).not.toHaveBeenCalled()
  expect(noAboutViewport.dataset.shipSplash).toBeUndefined()
  expect(noAboutViewport.style.getPropertyValue('--rm-canal-rise')).toBe('0px')
  disposeNoAbout()
})

it('restores focus without scrolling when the desktop viewport reparents main', () => {
  const { events } = buildPage()
  const button = document.createElement('button')
  document.querySelector('#intro')!.append(button)
  button.focus()
  const focus = vi.spyOn(button, 'focus')
  const dispose = mountResponsiveVoyage(document, events)
  expect(document.activeElement).toBe(button)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  window.dispatchEvent(new Event('resize'))
  expect(focus).toHaveBeenCalledTimes(1)
  dispose()
})
