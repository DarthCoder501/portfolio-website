import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const SHOT_DIR = resolve(import.meta.dirname, '../../test-results/mobile-experience')
mkdirSync(SHOT_DIR, { recursive: true })

const shotPath = (name: string) => resolve(SHOT_DIR, name)

async function captureMobileViewport(page: Page, name: string) {
  const clip = await page.evaluate(() => ({
    x: 0,
    y: window.scrollY,
    width: window.innerWidth,
    height: window.innerHeight,
  }))
  await page.screenshot({ path: shotPath(name), fullPage: true, clip, scale: 'css' })
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth, `${contextLabel} overflow (${scrollWidth} > ${innerWidth})`).toBeLessThanOrEqual(innerWidth)
}

async function assertHitSafe(page: Page, selector: string) {
  const count = await page.locator(selector).count()
  expect(count, `Expected selector ${selector}`).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const loc = page.locator(selector).nth(i)
    const box = (await loc.boundingBox())!
    expect(box.height, `${selector}[${i}] touch target height`).toBeGreaterThanOrEqual(43.5)
    const hitOk = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return Boolean(
        hit &&
          (hit === el || el.contains(hit)) &&
          !hit.closest('.log-pose') &&
          !hit.closest('[data-hat-overlay]'),
      )
    })
    expect(hitOk, `${selector}[${i}] hit-check failed`).toBe(true)
  }
}

test('mobile 390px and 320px native voyage, single-row header, paused offscreen cylinder, clean contact clearance, and zero axe violations', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'Mobile suite runs on iphone project')

  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    })
  })

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-voyage-mobile', 'true')
  await expect(page.locator('.log-pose')).toBeVisible()
  await expect(page.locator('[data-voyage-runway]')).toHaveCount(0)
  await expect(page.locator('main[data-voyage-flythrough]')).toHaveCount(0)

  const headerNavBox = (await page.locator('header nav[aria-label="Voyage route"]').boundingBox())!
  expect(headerNavBox.height).toBeLessThanOrEqual(64)

  const cylinderStage = page.locator('[data-cylinder-stage]')
  await expect(cylinderStage).toHaveAttribute('data-cylinder-offscreen', 'true')

  await assertNoHorizontalOverflow(page, 'mobile-390-departure')
  await page.screenshot({ path: shotPath('01-mobile-390-departure.png'), scale: 'css' })

  // Native scroll to #about settles without snapping back and syncs nav aria-current
  const aboutTargetY = await page.evaluate(() => {
    const el = document.getElementById('about')!
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 68)
  })
  await page.evaluate((y) => window.scrollTo(0, y), aboutTargetY)
  await page.waitForTimeout(350)
  const settledAboutY = await page.evaluate(() => window.scrollY)
  expect(Math.abs(settledAboutY - aboutTargetY)).toBeLessThanOrEqual(24)
  await expect(page.locator('header nav a[href="#about"]')).toHaveAttribute('aria-current', 'location')
  await assertNoHorizontalOverflow(page, 'mobile-390-about')
  await captureMobileViewport(page, '02-mobile-390-about.png')

  // Header link navigation to #experience lands cleanly below fixed single-row header
  const expLink = page.locator('header nav a[href="#experience"]')
  await expLink.scrollIntoViewIfNeeded()
  await expLink.click()
  const expHeadingTop = await page.locator('#experience-heading').evaluate(el => el.getBoundingClientRect().top)
  expect(expHeadingTop).toBeGreaterThanOrEqual(headerNavBox.y + headerNavBox.height - 2)

  // Scroll to first Wanted Poster + Dossier
  const posterY = await page.evaluate(() => {
    const el = document.querySelector('[data-poster="sju-swe"]')!
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 68)
  })
  await page.evaluate((y) => window.scrollTo(0, y), posterY)
  await page.waitForTimeout(200)
  await assertNoHorizontalOverflow(page, 'mobile-390-wanted-poster')
  await captureMobileViewport(page, '03-mobile-390-wanted-poster.png')

  // Scroll #projects into view, verify offscreen attribute clears, tap active Devil Fruit
  const projectsY = await page.evaluate(() => {
    const el = document.getElementById('projects')!
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 68)
  })
  await page.evaluate((y) => window.scrollTo(0, y), projectsY)
  await expect(cylinderStage).not.toHaveAttribute('data-cylinder-offscreen')

  const activeFruit = page.locator('[data-cylinder-role="active"] [data-fruit-trigger]')
  await activeFruit.tap()
  const showcase = page.locator('.fruit-project-showcase')
  await expect(showcase).toHaveAttribute('data-fruit-showcase', 'open')
  await expect(showcase).toBeInViewport()
  const closeBtn = showcase.locator('.fruit-showcase-close')
  const closeBox = (await closeBtn.boundingBox())!
  expect(closeBox.height).toBeGreaterThanOrEqual(43.5)
  await assertNoHorizontalOverflow(page, 'mobile-390-projects-open')
  await captureMobileViewport(page, '04-mobile-390-projects-open.png')

  await closeBtn.tap()
  await expect(showcase).toHaveAttribute('data-fruit-showcase', 'closed')

  // Scroll to bottom (#contact) and verify Contact controls clear Log Pose
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(250)
  await expect(page.locator('#copy-email')).toBeInViewport()
  await assertHitSafe(page, '#copy-email')
  await assertHitSafe(page, '#contact .voyage-actions a')
  await assertNoHorizontalOverflow(page, 'mobile-390-contact')
  await captureMobileViewport(page, '05-mobile-390-contact.png')

  // Log Pose opens and closes Voyage Map dialog cleanly
  await page.locator('.log-pose').tap()
  const mapDialog = page.getByRole('dialog', { name: 'Grand Line Voyage Map' })
  await expect(mapDialog).toBeVisible()
  await page.getByRole('button', { name: 'Close voyage map' }).tap()
  await expect(mapDialog).toBeHidden()

  // Accessibility check on mobile
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  // 320px narrow reflow check across all sections
  await page.setViewportSize({ width: 320, height: 568 })
  await page.waitForTimeout(150)
  const narrowHeaderBox = (await page.locator('header nav[aria-label="Voyage route"]').boundingBox())!
  expect(narrowHeaderBox.height).toBeLessThanOrEqual(64)

  for (const id of ['intro', 'about', 'experience', 'projects', 'contact']) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded()
    await assertNoHorizontalOverflow(page, `mobile-320-${id}`)
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-voyage-mobile', 'true')
  await page.screenshot({ path: shotPath('06-mobile-320-narrow.png'), scale: 'css' })

  expect(errors).toEqual([])
})

test('desktop 1366px preserves 3D flythrough and cleanly switches across 768px boundary', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'Desktop check runs on chromium project')

  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))

  await page.goto('/')
  await expect(page.locator('[data-voyage-runway]')).toHaveCount(1)
  await expect(page.locator('main[data-voyage-flythrough]')).toHaveCount(1)
  await expect(page.locator('html')).not.toHaveAttribute('data-voyage-mobile')
  await page.screenshot({ path: shotPath('07-desktop-1366-flythrough.png') })

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('[data-voyage-runway]')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-voyage-mobile', 'true')
  await expect(page.locator('section[inert]')).toHaveCount(0)

  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(page.locator('[data-voyage-runway]')).toHaveCount(1)
  await expect(page.locator('html')).not.toHaveAttribute('data-voyage-mobile')

  expect(errors).toEqual([])
})
