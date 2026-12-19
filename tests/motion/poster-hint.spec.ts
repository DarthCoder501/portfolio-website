import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const outDir = resolve(import.meta.dirname, '../../test-results/poster-hint')
mkdirSync(outDir, { recursive: true })

async function waitForPosterStage(page: Page, posterId = 'sju-swe') {
  const poster = page.locator(`[data-poster="${posterId}"]`)
  await expect(poster).toHaveAttribute('data-stage-active', '')
  const portrait = poster.locator(`[data-poster-portrait="${posterId}"]`)
  await expect(portrait).toHaveAttribute('data-ink', 'liquid')
  const imgs = poster.locator('img')
  await expect(imgs).toHaveCount(2)
  for (const img of await imgs.all()) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  }
  // Allow stage settle transitions to finish so boundingBox measurements are exact
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  return { poster, portrait, sheet: poster.locator('.wanted-sheet'), hint: portrait.locator('.poster-ink-hint') }
}

async function assertEqualPortraitMargins(portrait: Locator, hint: Locator) {
  const portraitBox = (await portrait.boundingBox())!
  const hintBox = (await hint.boundingBox())!
  expect(portraitBox).toBeTruthy()
  expect(hintBox).toBeTruthy()
  const leftMargin = hintBox.x - portraitBox.x
  const topMargin = hintBox.y - portraitBox.y
  expect(leftMargin).toBeGreaterThanOrEqual(6)
  expect(topMargin).toBeGreaterThanOrEqual(6)
  expect(Math.abs(leftMargin - topMargin)).toBeLessThanOrEqual(1.5)
  // Positioned strictly on the top-left corner without reaching any character's eyes (y >= 47%)
  expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(portraitBox.x + portraitBox.width * 0.46)
  expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(portraitBox.y + portraitBox.height * 0.45)
  return { portraitBox, hintBox }
}

test('desktop hint displays equal left/top margins, resists graze & scroll, dims during brush, and dismisses after intentional ink try-out', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'Desktop mouse test')

  await page.goto('/#experience')
  const { portrait, sheet, hint } = await waitForPosterStage(page, 'sju-swe')

  await expect(page.locator('.wanted-sheet button')).toHaveCount(0)
  for (const card of await page.locator('[data-poster]').all()) {
    await expect(card.locator('img')).toHaveCount(2)
  }

  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')
  await expect(hint).toBeVisible()
  await expect(hint.locator('.poster-ink-hint-fine')).toBeVisible()
  await expect(hint.locator('.poster-ink-hint-fine')).toHaveText('Swirl to ink')
  await expect(hint.locator('.poster-ink-hint-coarse')).toBeHidden()

  const { portraitBox } = await assertEqualPortraitMargins(portrait, hint)

  // WCAG 2.2 AA contrast verification on #experience with hint visible
  const axe = await new AxeBuilder({ page }).include('#experience').withRules(['color-contrast']).analyze()
  expect(axe.violations).toEqual([])

  await page.screenshot({ path: resolve(outDir, '01-poster-hint-initial.png') })
  await portrait.screenshot({ path: resolve(outDir, '02-poster-hint-portrait-closeup.png') })

  // 1. Accidental quick graze across portrait (< 100ms total) and exit outside sheet
  await page.mouse.move(portraitBox.x + 24, portraitBox.y + 50)
  await page.mouse.move(portraitBox.x + 120, portraitBox.y + 70, { steps: 2 })
  await page.mouse.move(portraitBox.x + portraitBox.width + 60, portraitBox.y + 40)
  await page.waitForTimeout(600)

  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')
  await expect(hint).toBeVisible()
  await page.screenshot({ path: resolve(outDir, '03-poster-hint-after-accidental-graze.png') })

  // 2. Passive scroll-under-cursor must NOT dismiss the hint
  await page.mouse.move(portraitBox.x + portraitBox.width * 0.65, portraitBox.y + portraitBox.height * 0.55)
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('[data-poster="sju-ml"]')).toHaveAttribute('data-stage-active', '')
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('[data-poster="sju-swe"]')).toHaveAttribute('data-stage-active', '')
  await page.mouse.move(portraitBox.x + portraitBox.width + 60, portraitBox.y + 40)
  await page.waitForTimeout(250)
  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')

  // 3. Mid-brush capture: deliberate entry & short brush below dismissal threshold
  await page.mouse.move(portraitBox.x + portraitBox.width * 0.52, portraitBox.y + portraitBox.height * 0.45)
  await page.waitForTimeout(55)
  await page.mouse.move(portraitBox.x + portraitBox.width * 0.62, portraitBox.y + portraitBox.height * 0.5)
  await page.waitForTimeout(55)
  await page.mouse.move(portraitBox.x + portraitBox.width * 0.72, portraitBox.y + portraitBox.height * 0.55)
  await page.waitForTimeout(70)
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))

  await expect(portrait).toHaveAttribute('data-ink-pointer', '')
  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')
  await expect(hint).toHaveAttribute('data-poster-ink-hint-active', '')
  await page.screenshot({ path: resolve(outDir, '04-poster-hint-during-brush.png') })

  // 4. Complete intentional swirling brush strictly inside portrait (>= 110px, >= 450ms, >= 6 moves)
  const swirlPoints = [
    [0.74, 0.35],
    [0.62, 0.28],
    [0.48, 0.42],
    [0.54, 0.66],
    [0.74, 0.72],
    [0.82, 0.52],
    [0.68, 0.36],
    [0.50, 0.54],
    [0.64, 0.74],
    [0.78, 0.48],
  ] as const
  for (const [rx, ry] of swirlPoints) {
    await page.waitForTimeout(65)
    await page.mouse.move(portraitBox.x + portraitBox.width * rx, portraitBox.y + portraitBox.height * ry)
  }

  const allHints = page.locator('.poster-ink-hint')
  await expect(allHints).toHaveCount(7)
  for (const el of await allHints.all()) {
    await expect(el).toHaveAttribute('data-poster-ink-hint', 'dismissed')
  }
  await page.waitForTimeout(320)
  await expect(hint).toBeHidden()
  await page.screenshot({ path: resolve(outDir, '05-poster-hint-dismissed.png') })

  // Next poster also dismissed & sessionStorage persists across reload
  await expect(page.locator('[data-poster-portrait="sju-ml"] .poster-ink-hint')).toHaveAttribute('data-poster-ink-hint', 'dismissed')
  expect(await page.evaluate(() => sessionStorage.getItem('voyage-poster-ink-discovered'))).toBe('1')
  await expect(sheet).toBeVisible()

  await page.reload()
  await waitForPosterStage(page, 'sju-swe')
  for (const el of await page.locator('.poster-ink-hint').all()) {
    await expect(el).toHaveAttribute('data-poster-ink-hint', 'dismissed')
  }
})

test('hint stays hidden under prefers-reduced-motion and runtime data-motion="reduced"', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'Desktop reduced-motion test')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experience')
  await expect(page.locator('.poster-ink-hint').first()).toBeHidden()

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#experience')
  const firstHint = page.locator('[data-poster-portrait="sju-swe"] .poster-ink-hint')
  await expect(firstHint).toBeVisible()

  await page.evaluate(() => {
    document.documentElement.dataset.motion = 'reduced'
  })
  await expect(firstHint).toBeHidden()
})

test('all seven Straw Hat portraits maintain equal margins and clear faces', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'Desktop multi-poster geometry test')

  await page.goto('/#experience')
  for (const posterId of ['sju-swe', 'sju-ml', 'acm', 'gdg', 'guardian', 'ms-transverse', 'capital-one'] as const) {
    const { portrait, hint } = await waitForPosterStage(page, posterId)
    await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')
    await assertEqualPortraitMargins(portrait, hint)
    if (posterId !== 'capital-one') {
      await page.keyboard.press('ArrowDown')
    }
  }
})

test('mobile hint shows touch copy with equal margins, resists quick tap, and dismisses on intentional touch drag', async ({ page }, info) => {
  test.skip(info.project.name !== 'iphone', 'Mobile touch test')

  await page.goto('/#experience')
  const { portrait, sheet, hint } = await waitForPosterStage(page, 'sju-swe')

  await expect(page.locator('.wanted-sheet button')).toHaveCount(0)
  for (const card of await page.locator('[data-poster]').all()) {
    await expect(card.locator('img')).toHaveCount(2)
  }

  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')
  await expect(hint).toBeVisible()
  await expect(hint.locator('.poster-ink-hint-coarse')).toBeVisible()
  await expect(hint.locator('.poster-ink-hint-coarse')).toHaveText('Touch & drag to ink')
  await expect(hint.locator('.poster-ink-hint-fine')).toBeHidden()

  const { portraitBox } = await assertEqualPortraitMargins(portrait, hint)
  await page.screenshot({ path: resolve(outDir, '06-poster-hint-mobile.png') })

  // Quick accidental touch tap (< 120ms) leaves hint visible
  const tapX = portraitBox.x + portraitBox.width * 0.6
  const tapY = portraitBox.y + portraitBox.height * 0.5
  await sheet.dispatchEvent('pointerdown', { clientX: tapX, clientY: tapY, pointerType: 'touch', isPrimary: true, pointerId: 1 })
  await page.waitForTimeout(70)
  await sheet.dispatchEvent('pointerup', { clientX: tapX, clientY: tapY, pointerType: 'touch', isPrimary: true, pointerId: 1 })
  await expect(hint).toHaveAttribute('data-poster-ink-hint', 'visible')

  // Intentional touch drag inside portrait (>= 75px, >= 350ms, >= 4 moves)
  const startX = portraitBox.x + portraitBox.width * 0.48
  const startY = portraitBox.y + portraitBox.height * 0.38
  await sheet.dispatchEvent('pointerdown', { clientX: startX, clientY: startY, pointerType: 'touch', isPrimary: true, pointerId: 2 })
  for (let step = 1; step <= 6; step++) {
    await page.waitForTimeout(80)
    await sheet.dispatchEvent('pointermove', {
      clientX: startX + step * 18,
      clientY: startY + (step % 2 === 0 ? 14 : -10),
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 2,
    })
  }
  await sheet.dispatchEvent('pointerup', {
    clientX: startX + 108,
    clientY: startY + 14,
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 2,
  })

  for (const el of await page.locator('.poster-ink-hint').all()) {
    await expect(el).toHaveAttribute('data-poster-ink-hint', 'dismissed')
  }
  await page.waitForTimeout(320)
  await expect(hint).toBeHidden()

  await page.reload()
  await waitForPosterStage(page, 'sju-swe')
  for (const el of await page.locator('.poster-ink-hint').all()) {
    await expect(el).toHaveAttribute('data-poster-ink-hint', 'dismissed')
  }
})
