import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const SHOT_DIR = resolve(import.meta.dirname, '../../test-results/reverse-mountain')

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

function boxesOverlap(a: Box, b: Box, padding = 0): boolean {
  return (
    a.x < b.x + b.width - padding &&
    a.x + a.width > b.x + padding &&
    a.y < b.y + b.height - padding &&
    a.y + a.height > b.y + padding
  )
}

async function scrollToDepth(page: Page, depth: number) {
  await page.evaluate((targetDepth) => {
    const runway = document.querySelector<HTMLElement>('[data-voyage-runway]')!
    const total = document.querySelectorAll('[data-voyage-stage]').length
    const span = Math.max(1, runway.offsetHeight - window.innerHeight)
    const runwayTop = runway.getBoundingClientRect().top + window.scrollY
    const top = runwayTop + (targetDepth / Math.max(1, total - 1)) * span
    window.scrollTo({ top, behavior: 'instant' })
  }, depth)
}

async function waitForFlythroughReady(page: Page) {
  await page.waitForSelector('main[data-voyage-flythrough]')
  await page.waitForSelector('.voyage-sunny-sail img')
  await page.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>('.voyage-sunny-sail img')
    return Boolean(img && img.complete && img.naturalWidth > 0)
  })
  await page.evaluate(() => document.fonts.ready)
}

async function readViewportMotion(page: Page) {
  return page.evaluate(() => {
    const vp = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
    const style = vp.style
    return {
      depth: Number.parseFloat(style.getPropertyValue('--voyage-depth') || '0'),
      tilt: Number.parseFloat(style.getPropertyValue('--ship-tilt') || '0'),
      scale: Number.parseFloat(style.getPropertyValue('--ship-scale') || '1'),
      shipLayer: vp.dataset.shipLayer ?? null,
      shipSplash: vp.dataset.shipSplash ?? null,
    }
  })
}

async function requireBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  return box!
}

test.describe('Reverse Mountain & Laboon Grand Line entrance', () => {
  test.beforeAll(() => {
    mkdirSync(SHOT_DIR, { recursive: true })
  })

  test('desktop sails East Blue -> Reverse Mountain climb -> Laboon welcome -> First Wanted Poster', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'Desktop visual journey runs on chromium')
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/#about')
    await waitForFlythroughReady(page)

    // Ensure settled on Slot 1 (East Blue)
    await expect(page.locator('#about[data-stage-active]')).toHaveCount(1)
    await page.waitForTimeout(320)
    await page.screenshot({ path: resolve(SHOT_DIR, '01-east-blue-before-mountain.png') })

    // Verify DOM structural contract remains untouched
    const structure = await page.evaluate(() => ({
      sections: document.querySelectorAll('main > section').length,
      h1: document.querySelectorAll('h1').length,
      h2: document.querySelectorAll('main h2').length,
    }))
    expect(structure).toEqual({ sections: 5, h1: 1, h2: 4 })

    // Slot 2 -> Slot 3: Entering Reverse Mountain climbs bottom-to-top, then automatically
    // transitions into the descent waterfall and lands at Laboon with a splash + shake.
    await page.evaluate(() => {
      const vp = document.querySelector<HTMLElement>('[data-voyage-viewport]')!
      let observedSplash = false
      const observer = new MutationObserver(() => {
        if (vp.dataset.shipSplash === 'landing') observedSplash = true
      })
      observer.observe(vp, { attributes: true, attributeFilter: ['data-ship-splash'] })
      ;(window as unknown as Record<string, unknown>).__observedSplash = () => observedSplash
      ;(window as unknown as Record<string, unknown>).__stopSplashObserver = () => observer.disconnect()
    })

    // Scroll once to Reverse Mountain Ascent (slot 2) — no second scroll needed!
    await scrollToDepth(page, 2)
    await expect(page.locator('[data-reverse-mountain="ascent"][data-stage-active]')).toHaveCount(1)
    await expect(page.locator('.log-pose-stage')).toHaveText('Reverse Mountain · Ascent')
    await expect(page.locator('.log-pose-cue')).toContainText('Twin Capes')

    const ascentMotion = await readViewportMotion(page)
    expect(ascentMotion.shipLayer).toBe('mountain')
    expect(ascentMotion.tilt).toBeLessThanOrEqual(-20)
    expect(ascentMotion.tilt).toBeGreaterThanOrEqual(-30)

    const shipImg = page.locator('.voyage-sunny-sail img')
    const ascentPlaque = page.locator('[data-reverse-mountain="ascent"] .rm-plaque')
    const ascentShipBox = await requireBox(shipImg)
    const ascentPlaqueBox = await requireBox(ascentPlaque)
    expect(boxesOverlap(ascentShipBox, ascentPlaqueBox, 4)).toBe(false)

    const ascentAxe = await new AxeBuilder({ page })
      .include('[data-reverse-mountain="ascent"]')
      .withRules(['color-contrast'])
      .analyze()
    expect(ascentAxe.violations).toEqual([])

    await page.screenshot({ path: resolve(SHOT_DIR, '02-reverse-mountain-ascent.png') })

    // Automatically arrives at Slot 3 (Laboon & Twin Capes) without any additional scroll
    await expect(page.locator('[data-reverse-mountain="laboon"][data-stage-active]')).toHaveCount(1, { timeout: 3000 })
    await expect.poll(async () => (await readViewportMotion(page)).depth, { timeout: 3000 }).toBeCloseTo(3, 1)
    await expect(page.locator('.log-pose-stage')).toHaveText('Grand Line · Twin Capes')
    await expect(page.locator('.log-pose-cue')).toContainText('Bounty Board')

    const sawLandingSplash = await page.evaluate(() => {
      const result = (window as unknown as { __observedSplash: () => boolean }).__observedSplash()
      ;(window as unknown as { __stopSplashObserver: () => void }).__stopSplashObserver()
      return result
    })
    expect(sawLandingSplash).toBe(true)

    // Wait for landing splash/shake to finish and settle cleanly
    await expect.poll(async () => (await readViewportMotion(page)).shipSplash, { timeout: 2000 }).toBeNull()

    const laboonMotion = await readViewportMotion(page)
    expect(laboonMotion.shipLayer).toBe('mountain')
    expect(Math.abs(laboonMotion.tilt)).toBeLessThan(0.5)

    const laboonPlaque = page.locator('[data-reverse-mountain="laboon"] .rm-plaque')
    const laboonShipBox = await requireBox(shipImg)
    const laboonPlaqueBox = await requireBox(laboonPlaque)
    expect(boxesOverlap(laboonShipBox, laboonPlaqueBox, 4)).toBe(false)

    const laboonAxe = await new AxeBuilder({ page })
      .include('[data-reverse-mountain="laboon"]')
      .withRules(['color-contrast'])
      .analyze()
    expect(laboonAxe.violations).toEqual([])

    await page.screenshot({ path: resolve(SHOT_DIR, '04-laboon-grand-line-welcome.png') })

    // Rewinding back from Laboon (slot 3) to Ascent (slot 2) does not trap the user
    await scrollToDepth(page, 2)
    await page.waitForTimeout(350)
    await expect(page.locator('[data-reverse-mountain="ascent"][data-stage-active]')).toHaveCount(1)

    // Slot 4: First Wanted Poster Island (sju-swe)
    await scrollToDepth(page, 4)
    await expect(page.locator('[data-poster="sju-swe"][data-stage-active]')).toHaveCount(1)
    await expect(page.locator('.log-pose-stage')).toHaveText('Bounty Board · Experience')
    await page.waitForTimeout(350)

    const posterMotion = await readViewportMotion(page)
    expect(posterMotion.shipLayer).toBeNull()
    expect(Math.abs(posterMotion.tilt)).toBeLessThan(0.5)

    await page.screenshot({ path: resolve(SHOT_DIR, '05-first-poster-island.png') })
    expect(errors).toEqual([])
  })

  test('desktop mid-transition waterfall plunge captures nose-down descent pose', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'Plunge capture runs on chromium')
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/#about')
    await waitForFlythroughReady(page)
    await expect.poll(async () => (await readViewportMotion(page)).depth).toBeCloseTo(1, 1)

    // Holding a touch suspends docking while the browser paints the middle of the descent.
    await page.evaluate(() => window.dispatchEvent(new TouchEvent('touchstart')))
    await scrollToDepth(page, 2.55)
    await expect.poll(async () => (await readViewportMotion(page)).depth).toBeCloseTo(2.55, 1)

    const plungeMotion = await readViewportMotion(page)
    expect(plungeMotion.depth).toBeGreaterThanOrEqual(2.48)
    expect(plungeMotion.depth).toBeLessThanOrEqual(2.62)
    expect(plungeMotion.tilt).toBeGreaterThan(15)
    expect(plungeMotion.shipLayer).toBe('mountain')

    await page.screenshot({ path: resolve(SHOT_DIR, '03-reverse-mountain-plunge.png') })
    expect(errors).toEqual([])
  })

  test('direct #experience anchor lands on first Wanted Poster and reduced motion skips flythrough', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'Route & reduced motion checks run on chromium')
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/#experience')
    await waitForFlythroughReady(page)
    await expect(page.locator('[data-poster="sju-swe"][data-stage-active]')).toHaveCount(1)
    await expect(page.locator('[data-reverse-mountain][data-stage-active]')).toHaveCount(0)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('main[data-voyage-flythrough]')).toHaveCount(0)
    await expect(page.locator('[data-reverse-mountain]')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('mobile 390x844 stacks Reverse Mountain & Laboon cleanly without clipping or overlap', async ({ page }, info) => {
    test.skip(info.project.name !== 'iphone', 'Mobile layout check runs on iPhone 13 WebKit')
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/#about')
    await waitForFlythroughReady(page)

    // Ascent check on mobile
    await scrollToDepth(page, 2)
    await expect(page.locator('[data-reverse-mountain="ascent"][data-stage-active]')).toHaveCount(1)
    await page.waitForTimeout(350)

    const ascentOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(ascentOverflow).toBe(true)

    const ascentSceneBox = await requireBox(page.locator('[data-reverse-mountain="ascent"] .rm-scene'))
    const ascentPlaqueBox = await requireBox(page.locator('[data-reverse-mountain="ascent"] .rm-plaque'))
    expect(boxesOverlap(ascentSceneBox, ascentPlaqueBox, 2)).toBe(false)
    expect(ascentPlaqueBox.x).toBeGreaterThanOrEqual(0)
    expect(ascentPlaqueBox.x + ascentPlaqueBox.width).toBeLessThanOrEqual(390)

    // Laboon check on mobile
    await scrollToDepth(page, 3)
    await expect(page.locator('[data-reverse-mountain="laboon"][data-stage-active]')).toHaveCount(1)
    await page.waitForTimeout(350)

    const laboonOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(laboonOverflow).toBe(true)

    const laboonSceneBox = await requireBox(page.locator('[data-reverse-mountain="laboon"] .rm-scene'))
    const laboonPlaqueBox = await requireBox(page.locator('[data-reverse-mountain="laboon"] .rm-plaque'))
    expect(boxesOverlap(laboonSceneBox, laboonPlaqueBox, 2)).toBe(false)
    expect(laboonPlaqueBox.x).toBeGreaterThanOrEqual(0)
    expect(laboonPlaqueBox.x + laboonPlaqueBox.width).toBeLessThanOrEqual(390)
    expect(laboonPlaqueBox.y + laboonPlaqueBox.height).toBeLessThanOrEqual(844)

    await expect.poll(async () => (await readViewportMotion(page)).depth).toBeCloseTo(3, 1)
    const clip = await page.evaluate(() => ({ x: 0, y: window.scrollY, width: innerWidth, height: innerHeight }))
    await page.screenshot({ path: resolve(SHOT_DIR, '06-mobile-reverse-mountain-laboon.png'), fullPage: true, clip, scale: 'css' })
    expect(errors).toEqual([])
  })
})
