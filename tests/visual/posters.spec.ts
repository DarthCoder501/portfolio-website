import { expect, test } from '@playwright/test'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`V03-1+ registered portraits and employer headings in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const cards = page.locator('[data-poster]')
    await expect(cards).toHaveCount(5)
    for (const card of await cards.all()) {
      const images = card.locator('img')
      await expect(images).toHaveCount(2)
      for (const image of await images.all()) await expect(image).toHaveJSProperty('naturalWidth', 200)
      expect(await images.first().boundingBox()).toEqual(await images.last().boundingBox())
      const singleLine = await card.getByText('WANTED', { exact: true }).evaluate(el =>
        el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))
      expect(singleLine).toBe(true)
      await expect(card.getByRole('heading')).toBeVisible()
    }
    await expect(cards.last().locator('data')).toHaveText('1,500,000,000')
    await expect(cards.last().getByRole('list')).toContainText('Improved F1 by 10%')
  })
}

test('V03-1− missing artwork at double text scale retains facts', async ({ page }) => {
  await page.route('**/art/posters/*', route => route.abort())
  await page.setViewportSize({ width: 640, height: 800 })
  await page.goto('/')
  await page.locator('html').evaluate(el => { el.style.zoom = '2' })
  await expect(page.locator('[data-poster]')).toHaveCount(5)
  for (const card of await page.locator('[data-poster]').all()) {
    await expect(card.getByRole('img')).toHaveCount(0)
    await expect(card.getByText('WANTED', { exact: true })).toHaveCount(1)
    await expect(card.locator('h3 + p')).toContainText('202')
    await expect(card.locator('ul li').first()).toBeVisible()
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})
