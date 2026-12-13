import { expect, test } from '@playwright/test'

test('M03-1+ · East Blue parallax stays behind text and one sea-spray settles across an adjacent boundary', async ({ page }, info) => {
  await page.goto('/')
  const about = page.locator('section#about')
  const backdrop = about.locator('[data-ocean-backdrop]')
  const spray = page.locator('[data-ocean-spray]')
  await expect(backdrop).toHaveCount(1); await expect(spray).toHaveCount(1)
  await expect(about).toHaveCSS('transform', 'none'); await expect(backdrop).toHaveCSS('z-index', '-1')

  const paragraphsBefore = await about.locator('p').allTextContents()
  const boxBefore = await about.locator('p').first().boundingBox()
  const aboutTop = await about.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  await page.evaluate(y => window.scrollTo(0, y), Math.max(0, Math.round(aboutTop - 40)))
  await expect(page.locator('.log-pose')).toHaveAttribute('data-island', 'about')

  const shift1 = await backdrop.evaluate(el => el.style.getPropertyValue('--ocean-shift'))
  await page.evaluate(y => window.scrollTo(0, y), Math.round(aboutTop + 160))
  await expect.poll(() => backdrop.evaluate(el => el.style.getPropertyValue('--ocean-shift'))).not.toBe(shift1)
  expect(await about.locator('p').allTextContents()).toEqual(paragraphsBefore)
  const boxAfter = await about.locator('p').first().boundingBox()
  expect(boxAfter!.width).toBeCloseTo(boxBefore!.width, 1); expect(boxAfter!.height).toBeCloseTo(boxBefore!.height, 1)
  await expect(about).toHaveCSS('transform', 'none'); await expect(spray).toBeHidden()

  if (info.project.name === 'iphone') {
    const cap = await page.evaluate(() => ({ width: document.querySelector<HTMLCanvasElement>('[data-ocean-spray]')?.width ?? 0, max: Math.round(window.innerWidth * 1.5) }))
    expect(cap.width).toBeLessThanOrEqual(cap.max)
  }
  if (info.project.name === 'chromium') await about.screenshot({ path: info.outputPath('east-blue-parallax.png') })
})

test('M03-1− · reverse, jump, resize, reduced motion and null canvas context leave ocean static and scroll free', async ({ page }) => {
  await page.goto('/')
  const about = page.locator('section#about'); const spray = page.locator('[data-ocean-spray]')
  const aboutTop = await about.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  await page.evaluate(y => window.scrollTo(0, y), Math.round(aboutTop))
  await page.evaluate(() => window.scrollTo(0, 0)); await expect(spray).toBeHidden()
  await page.locator('.log-pose').click()
  await page.getByRole('dialog', { name: 'Grand Line Voyage Map' }).getByRole('link', { name: /Raftel/ }).click()
  await expect(spray).toBeHidden()
  await page.setViewportSize({ width: 900, height: 700 })
  await page.evaluate(() => window.scrollTo(0, 0)); expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(about.locator('.ocean-layer--far')).toHaveCSS('transform', 'none'); await expect(spray).toBeHidden()
})

test('M03-1− · simulated null 2D context leaves the ocean static without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto('/#about')
  await expect(page.locator('section#about h2')).toBeVisible()
  await expect(page.locator('[data-ocean-spray]')).toHaveCount(0); expect(errors).toEqual([])
})
