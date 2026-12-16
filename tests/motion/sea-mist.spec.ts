import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const SCREENSHOT_DIR = resolve(import.meta.dirname, '../../test-results/sea-mist')

interface CanvasSample {
  nonTransparent: number
  dataUrl: string
  width: number
  height: number
}

async function sampleCanvas(page: Page): Promise<CanvasSample> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-ocean-spray]')
    if (!canvas) throw new Error('Missing [data-ocean-spray] canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Missing 2D context on [data-ocean-spray]')
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let nonTransparent = 0
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] > 2) nonTransparent += 1
    }
    return {
      nonTransparent,
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    }
  })
}

async function waitForFlythroughSettle(page: Page, island: string) {
  await expect(page.locator('.log-pose')).toHaveAttribute('data-island', island)
  await expect(page.locator(`main[data-voyage-island="${island}"]`)).toBeVisible()
  await page.waitForTimeout(750)
}

test('M03-2+ · constant atmospheric sea mist renders, drifts continuously, and frames desktop islands', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'Desktop viewport screenshot flow runs on chromium')
  mkdirSync(SCREENSHOT_DIR, { recursive: true })

  await page.goto('/')
  const spray = page.locator('[data-ocean-spray]')
  await expect(spray).toBeVisible()
  await expect(spray).toHaveAttribute('data-spray-state', /^(ambient|gust)$/)

  // Wait for cold Departure opening tunnel to finish settling before capture 01
  await expect(page.locator('#intro[data-departure="opening"]')).toHaveCount(0, { timeout: 5000 })
  await page.waitForTimeout(150)

  const snap1 = await sampleCanvas(page)
  expect(snap1.nonTransparent).toBeGreaterThan(0)
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, '01-desktop-intro-mist.png') })

  await page.waitForTimeout(900)
  const snap2 = await sampleCanvas(page)
  expect(snap2.nonTransparent).toBeGreaterThan(0)
  expect(snap2.dataUrl).not.toBe(snap1.dataUrl)
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, '02-desktop-intro-mist-later.png') })

  // Navigate to East Blue (about)
  await page.locator('header nav a[href="#about"]').click()
  await waitForFlythroughSettle(page, 'about')
  await expect(spray).toBeVisible()
  const aboutSample = await sampleCanvas(page)
  expect(aboutSample.nonTransparent).toBeGreaterThan(0)
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, '03-desktop-about-mist.png') })

  // Navigate to Bounty Board (experience / wanted poster)
  await page.locator('header nav a[href="#experience"]').click()
  await waitForFlythroughSettle(page, 'experience')
  await expect(spray).toBeVisible()
  const expSample = await sampleCanvas(page)
  expect(expSample.nonTransparent).toBeGreaterThan(0)
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, '04-desktop-poster-mist.png') })

  // Map open hides mist; closing map restores it
  await page.locator('.log-pose').click()
  await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible()
  await expect(spray).toBeHidden()
  await page.getByRole('button', { name: 'Close voyage map' }).click()
  await expect(spray).toBeVisible()

  // Reduced motion hides mist; restoring no-preference resumes it with live motion
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(spray).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(spray).toBeVisible()
  await page.waitForTimeout(600)
  const resumedSample = await sampleCanvas(page)
  expect(resumedSample.nonTransparent).toBeGreaterThan(0)
})

test('M03-2+ · bounded mobile sea mist renders cleanly and animates continuously on iPhone', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'Mobile viewport screenshot flow runs on iphone')
  mkdirSync(SCREENSHOT_DIR, { recursive: true })

  await page.goto('/')
  const spray = page.locator('[data-ocean-spray]')
  await expect(spray).toBeVisible()
  await expect(spray).toHaveAttribute('data-spray-state', /^(ambient|gust)$/)
  await expect(page.locator('#intro[data-departure="opening"]')).toHaveCount(0, { timeout: 5000 })
  await page.waitForTimeout(150)

  const cap = await page.evaluate(() => ({
    width: document.querySelector<HTMLCanvasElement>('[data-ocean-spray]')?.width ?? 0,
    max: Math.round(window.innerWidth * 1.5),
  }))
  expect(cap.width).toBeGreaterThan(0)
  expect(cap.width).toBeLessThanOrEqual(cap.max)

  const s1 = await sampleCanvas(page)
  expect(s1.nonTransparent).toBeGreaterThan(0)
  await page.screenshot({ path: resolve(SCREENSHOT_DIR, '05-mobile-iphone-mist.png') })

  await page.waitForTimeout(650)
  const s2 = await sampleCanvas(page)
  expect(s2.nonTransparent).toBeGreaterThan(0)
  expect(s2.dataUrl).not.toBe(s1.dataUrl)
})

test('M03-2− · null 2D context stays static with zero page errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('[data-ocean-spray]')).toHaveCount(0)
  expect(errors).toEqual([])
})
