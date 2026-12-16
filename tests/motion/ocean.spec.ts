import { expect, test } from '@playwright/test'

test('M03-2+ · East Blue parallax stays behind text and constant sea mist runs across boundaries', async ({ page }, info) => {
  await page.goto('/')
  const about = page.locator('section#about')
  const backdrop = about.locator('[data-ocean-backdrop]')
  const spray = page.locator('[data-ocean-spray]')
  await expect(backdrop).toHaveCount(1); await expect(spray).toHaveCount(1)
  await expect(backdrop).toHaveCSS('z-index', '-1')
  await expect(spray).toBeVisible()
  await expect(spray).toHaveAttribute('data-spray-state', /^(ambient|gust)$/)

  const paragraphsBefore = await about.locator('p').allTextContents()
  await page.locator('header nav a[href="#about"]').click()
  await expect(page.locator('.log-pose')).toHaveAttribute('data-island', 'about')
  await expect(page.locator('main[data-voyage-island="about"]')).toBeVisible()
  await page.waitForTimeout(750)
  await expect(spray).toBeVisible()
  await expect(spray).toHaveAttribute('data-spray-state', /^(ambient|gust)$/)

  const boxBefore = await about.locator('p').first().evaluate((el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight }))
  const shift1 = await backdrop.evaluate(el => el.style.getPropertyValue('--ocean-shift'))
  await page.evaluate(() => window.scrollBy(0, 160))
  await expect.poll(() => backdrop.evaluate(el => el.style.getPropertyValue('--ocean-shift'))).not.toBe(shift1)
  expect(await about.locator('p').allTextContents()).toEqual(paragraphsBefore)
  const boxAfter = await about.locator('p').first().evaluate((el: HTMLElement) => ({ width: el.offsetWidth, height: el.offsetHeight }))
  expect(boxAfter).toEqual(boxBefore)
  await expect(spray).toBeVisible()

  if (info.project.name === 'iphone') {
    const cap = await page.evaluate(() => ({ width: document.querySelector<HTMLCanvasElement>('[data-ocean-spray]')?.width ?? 0, max: Math.round(window.innerWidth * 1.5) }))
    expect(cap.width).toBeLessThanOrEqual(cap.max)
  }
  if (info.project.name === 'chromium') await about.screenshot({ path: info.outputPath('east-blue-parallax.png') })
})

test('M03-2− · map open and reduced motion hide mist cleanly; closing map and full motion resume it', async ({ page }) => {
  await page.goto('/')
  const about = page.locator('section#about'); const spray = page.locator('[data-ocean-spray]')
  await expect(spray).toBeVisible()

  await page.locator('header nav a[href="#about"]').click()
  await expect(page.locator('.log-pose')).toHaveAttribute('data-island', 'about')
  await expect(spray).toBeVisible()

  await page.locator('.log-pose').click()
  await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible()
  await expect(spray).toBeHidden()

  await page.getByRole('dialog', { name: 'Grand Line Voyage Map' }).getByRole('link', { name: /Raftel/ }).click()
  await expect(spray).toBeVisible()
  await expect(spray).toHaveAttribute('data-spray-state', /^(ambient|gust)$/)
  await page.waitForTimeout(750)

  await page.setViewportSize({ width: 900, height: 700 })
  await expect(spray).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(about.locator('.ocean-layer--far')).toHaveCSS('transform', 'none'); await expect(spray).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(spray).toBeVisible()
})

test('M03-1− · simulated null 2D context leaves the ocean static without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto('/#about')
  await expect(page.locator('section#about h2')).toBeVisible()
  await expect(page.locator('[data-ocean-spray]')).toHaveCount(0); expect(errors).toEqual([])
})
