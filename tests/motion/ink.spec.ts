import { expect, test, type Page } from '@playwright/test'

const portrait = (page: Page, id = 'sju-swe') => page.locator(`[data-poster-portrait="${id}"]`)

test('M04-1+ · local liquid ink reveal, tap toggle, and exact Wanted for text', async ({ page }, info) => {
  await page.goto('/#experience')
  const first = portrait(page)
  const second = portrait(page, 'sju-ml')
  const color = first.locator('[data-poster-reveal]')
  await expect(first).toHaveAttribute('data-ink', 'liquid')
  await expect(color).toHaveCSS('opacity', '0')
  expect(await color.boundingBox()).toEqual(await first.locator('img').first().boundingBox())
  if (!info.project.name.includes('iphone')) {
    await first.hover({ position: { x: 45, y: 35 } })
    await expect(first).toHaveAttribute('data-ink-pointer', '')
    const x = await first.evaluate(el => el.style.getPropertyValue('--ink-x'))
    await first.hover({ position: { x: 85, y: 65 } })
    expect(await first.evaluate(el => el.style.getPropertyValue('--ink-x'))).not.toBe(x)
    await expect(second).not.toHaveAttribute('data-ink-pointer')
    if (info.project.name === 'chromium') await first.screenshot({ path: info.outputPath('local-ink.png') })
  }
  const sheet = page.locator('[data-poster="sju-swe"] .wanted-sheet')
  await expect(first.locator('canvas')).toBeAttached()
  const box = (await first.boundingBox())!
  const pointerType = info.project.name === 'iphone' ? 'touch' : 'mouse'
  await sheet.dispatchEvent('pointerdown', {
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2,
    pointerType,
  })
  await expect(first).toHaveAttribute('data-ink-pointer', '')
  if (pointerType === 'touch') {
    await sheet.dispatchEvent('pointerup', { pointerType })
    await expect(first).not.toHaveAttribute('data-ink-pointer')
  }
  const guardian = page.locator('[data-poster="guardian"]')
  await expect(guardian.getByText('Wanted for:', { exact: true })).toBeAttached()
  await expect(guardian.locator('ul li').first()).toContainText('Improved F1 by 10%')
})

test('M04-1− · Map activation settles ink and opens the voyage map', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'Requires a hovering mouse')
  await page.goto('/#experience')
  const first = portrait(page)
  await first.hover()
  await expect(first).toHaveAttribute('data-ink-pointer', '')
  await page.locator('.log-pose').click({ trial: true })
  await page.locator('.log-pose').press('Enter')
  await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible()
  await expect(first).not.toHaveAttribute('data-ink-pointer')
})

test('M04-1− · missing color layer leaves the sketch and metrics usable', async ({ page }) => {
  await page.route('**/art/posters/guardian-color.svg', route => route.abort())
  await page.goto('/#experience')
  await expect(portrait(page, 'guardian').locator('img').first()).toBeAttached()
  const metrics = page.locator('[data-poster="guardian"] ul')
  await expect(metrics).toContainText('Improved F1 by 10%')
})

test('M04-1− · cold and live reduced motion show still color without a moving mask', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experience')
  const first = portrait(page)
  const color = first.locator('[data-poster-reveal]')
  await expect(color).toHaveCSS('opacity', '1')
  await expect(color).toHaveCSS('mask-image', 'none')
  if (info.project.name !== 'iphone') {
    await first.hover()
    await expect(first).not.toHaveAttribute('data-ink-pointer')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await first.hover({ position: { x: 45, y: 40 } })
    await expect(first).toHaveAttribute('data-ink-pointer', '')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(first).not.toHaveAttribute('data-ink-pointer')
    await expect(color).toHaveCSS('clip-path', 'none')
  }
})
