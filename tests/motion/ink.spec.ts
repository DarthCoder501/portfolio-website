import { expect, test, type Page } from '@playwright/test'

const portrait = (page: Page, id = 'sju-swe') => page.locator(`[data-poster-portrait="${id}"]`)
const button = (page: Page, id = 'sju-swe') => page.locator(`[data-poster="${id}"]`).getByRole('button', { name: /Color portrait/ })

test('M04-1+ · local mask, deliberate tap and keyboard toggle, and exact Wanted for text', async ({ page }, info) => {
  await page.goto('/#experience')
  const first = portrait(page)
  const second = portrait(page, 'sju-ml')
  await expect(first).toHaveAttribute('data-ink', 'sketch')
  const color = first.locator('[data-poster-reveal]')
  await expect(color).toHaveCSS('visibility', 'hidden')
  expect(await color.boundingBox()).toEqual(await first.locator('img').first().boundingBox())
  if (!info.project.name.includes('iphone')) {
    await first.hover({ position: { x: 45, y: 35 } })
    await expect(first).toHaveAttribute('data-ink-pointer', '')
    await expect(color).toHaveCSS('visibility', 'visible')
    expect(await color.evaluate(el => [getComputedStyle(el).maskImage, getComputedStyle(el).clipPath])).not.toEqual(['none', 'none'])
    const x = await first.evaluate(el => el.style.getPropertyValue('--ink-x'))
    await first.hover({ position: { x: 85, y: 65 } })
    expect(await first.evaluate(el => el.style.getPropertyValue('--ink-x'))).not.toBe(x)
    await expect(second).not.toHaveAttribute('data-ink-pointer')
    if (info.project.name === 'chromium') {
      await first.screenshot({ path: info.outputPath('local-ink.png') })
    }
  }
  if (info.project.name === 'iphone') await button(page).tap()
  else await button(page).click()
  await expect(first).toHaveAttribute('data-ink', 'color')
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(second).toHaveAttribute('data-ink', 'sketch')
  await button(page, 'sju-ml').press('Space')
  await expect(second).toHaveAttribute('data-ink', 'color')
  await button(page).press('Enter')
  await expect(first).toHaveAttribute('data-ink', 'sketch')
  await expect(second).toHaveAttribute('data-ink', 'color')
  const guardian = page.locator('[data-poster="guardian"]')
  await expect(guardian.getByText('Wanted for:', { exact: true })).toBeVisible()
  await expect(guardian.locator('ul li').first()).toContainText('Improved F1 by 10%')
})

test('M04-1− · Map activation settles ink and keeps native navigation', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone', 'Requires a hovering mouse')
  await page.goto('/#experience')
  const first = portrait(page)
  await first.hover()
  await expect(first).toHaveAttribute('data-ink-pointer', '')
  await page.locator('.log-pose').press('Enter')
  await expect(page).toHaveURL(/#voyage-route$/)
  await expect(first).not.toHaveAttribute('data-ink-pointer')
})

test('M04-1− · missing color layer leaves the sketch, metrics and other toggles usable', async ({ page }) => {
  await page.route('**/art/posters/guardian-color.svg', route => route.abort())
  await page.goto('/#experience')
  await expect(button(page)).toBeVisible()
  await expect(button(page, 'guardian')).toHaveCount(0)
  await expect(portrait(page, 'guardian').locator('img').first()).toBeVisible()
  await expect(page.locator('[data-poster="guardian"] ul')).toContainText('Improved F1 by 10%')
})

test('M04-1− · cold and live reduced motion show still color without a moving mask', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experience')
  const first = portrait(page)
  const color = first.locator('[data-poster-reveal]')
  await expect(first).toHaveAttribute('data-ink', 'sketch')
  await expect(button(page)).toHaveCount(0)
  await expect(color).toHaveCSS('visibility', 'visible')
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
