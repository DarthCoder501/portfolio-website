// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { getVoyageFlythrough, mountFlythrough } from '../../src/enhance/flythrough'
import { createVoyageEvents } from '../../src/enhance/registry'
import {
  activeStageSlot,
  computeShipPose,
  firstSlotForIsland,
  flythroughDepth,
  slotScrollOffset,
  type VoyageStageSpec,
} from '../../src/motion/flythrough'

afterEach(() => {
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
  const ascentDock = { x: 460, yPct: 50 }
  const laboonDock = { x: 740, yPct: 68 }
  const posterDock = { x: 683, yPct: 53 }

  // Climbing Reverse Mountain (depth 1.0 -> 2.0): pitches nose-up (-24 to -28deg)
  const midClimb = computeShipPose(1.5, sampleStages, aboutDock, ascentDock, 768)
  expect(midClimb.tiltDeg).toBeLessThan(-10)
  expect(midClimb.onMountain).toBe(true)

  const atAscent = computeShipPose(2.0, sampleStages, ascentDock, laboonDock, 768)
  expect(atAscent.tiltDeg).toBe(-26)
  expect(atAscent.onMountain).toBe(true)

  // Cresting the golden summit around depth 2.35: levels out high above docks
  const atCrest = computeShipPose(2.35, sampleStages, ascentDock, laboonDock, 768)
  expect(Math.abs(atCrest.tiltDeg)).toBeLessThan(0.5)
  expect(atCrest.yPct).toBeLessThan(ascentDock.yPct)
  expect(atCrest.yPct).toBeLessThan(laboonDock.yPct)
  expect(atCrest.scale).toBeGreaterThan(1.04)

  // Plunging down the Grand Line waterfall (depth 2.55 -> 2.65): positive nose-down tilt
  const midPlunge = computeShipPose(2.55, sampleStages, ascentDock, laboonDock, 768)
  expect(midPlunge.tiltDeg).toBeGreaterThan(18)
  expect(midPlunge.yPct).toBeGreaterThan(atCrest.yPct)

  const peakPlunge = computeShipPose(2.65, sampleStages, ascentDock, laboonDock, 768)
  expect(peakPlunge.tiltDeg).toBeCloseTo(25, 1)
  expect(peakPlunge.yPct).toBeGreaterThan(midPlunge.yPct)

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
  const shortCrest = computeShipPose(2.35, sampleStages, ascentDock, laboonDock, 480)
  const minClearance = Math.min(26, (92 / 480) * 100) + 6
  expect(shortCrest.yPct).toBeGreaterThanOrEqual(minClearance - 0.01)
})

function buildPage(reduced = false) {
  document.body.innerHTML = `
    <header><nav aria-label="Voyage route"><ul>
      <li><a href="#intro">Departure</a></li>
      <li><a href="#about">East Blue</a></li>
      <li><a href="#experience">Bounty Board</a></li>
      <li><a href="#projects">Grand Line</a></li>
      <li><a href="#contact">Raftel</a></li>
    </ul></nav></header>
    <main>
      <section id="intro"><h1 id="intro-heading">Joshua Peguero</h1></section>
      <section id="about"><h2 id="about-heading">East Blue</h2></section>
      <section id="experience">
        <h2 id="experience-heading">Bounty Board</h2>
        <ol data-board="posters">
          <li data-poster="sju-swe"><article><h3>Role 1</h3><button type="button">First</button></article></li>
          <li data-poster="sju-ml"><article><h3>Role 2</h3><button type="button">Second</button></article></li>
        </ol>
        <section data-strip="recognition"><h3>Recent Hauls</h3></section>
      </section>
      <section id="projects"><h2 id="projects-heading">Grand Line</h2></section>
      <section id="contact"><h2 id="contact-heading">Raftel</h2></section>
    </main>`
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 100 })
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
  const scrollTo = vi.fn()
  window.scrollTo = scrollTo
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  let pendingFrame: FrameRequestCallback | undefined
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { pendingFrame = callback; return 1 })
  const scroll = (position: number) => {
    vi.stubGlobal('scrollY', position)
    window.dispatchEvent(new Event('scroll'))
    const callback = pendingFrame
    pendingFrame = undefined
    callback?.(0)
  }
  return { events: createVoyageEvents(), scrollTo, scroll }
}

it('injects Reverse Mountain & Laboon stages, routes #experience directly to the first poster, and cleans up on dispose', () => {
  const { events, scrollTo, scroll } = buildPage()
  const progressEvents: Array<{ slot: number; islandId: string; islandLabel: string; nextIslandLabel: string | null; direction: string | null }> = []
  document.addEventListener('voyage:progress', e => {
    const d = (e as CustomEvent).detail
    progressEvents.push({
      slot: d.slot,
      islandId: d.islandId,
      islandLabel: d.islandLabel,
      nextIslandLabel: d.nextIslandLabel,
      direction: d.direction,
    })
  })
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
  runway.getBoundingClientRect = () => ({ top: -200, bottom: 700, left: 0, right: 0, width: 1200, height: 900, x: 0, y: -200, toJSON: () => ({}) })
  scroll(200)
  expect(viewport.style.getPropertyValue('--voyage-depth')).toBe('2.0000')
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
