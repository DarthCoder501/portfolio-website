import { expect, test, type Page } from '@playwright/test'

async function choose(page: Page, id: string) {
  const map = page.locator('.log-pose')
  const stop = page.getByRole('dialog').locator(`a[href="#${id}"]`)
  const touch = test.info().project.use.hasTouch
  await (touch ? map.tap() : map.press('Space'))
  await (touch ? stop.tap() : stop.press('Enter'))
  await expect(page.getByRole('dialog')).toBeHidden()
}

test('N03-1+ restores explicit route, heading and bearing in both directions', async ({ page }, testInfo) => {
  await page.goto('/#projects')
  const pose = page.locator('.log-pose')
  const heading = (id: string) => page.locator(`#${id}-heading`)
  await expect(heading('projects')).toBeFocused()
  await expect(page.locator('#projects article[data-project]')).toHaveCount(3)
  const entries = await page.evaluate(() => history.length)

  await choose(page, 'contact')
  await choose(page, 'experience')
  await pose.click()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page).toHaveURL(/#contact$/)
  await expect(heading('contact')).toBeFocused()
  await expect(heading('contact')).toBeInViewport()
  await expect(pose).toHaveAccessibleName('Voyage complete. Open map.')
  await expect(pose.locator('.log-pose-needle')).toHaveCSS('transform', 'none')
  await page.screenshot({ path: testInfo.outputPath('back-contact.png') })

  await page.goForward()
  await expect(page).toHaveURL(/#experience$/)
  await expect(heading('experience')).toBeFocused()
  await expect(heading('experience')).toBeInViewport()
  await expect(pose).toHaveAccessibleName(/Next island: Grand Line, Projects/)
  expect(await page.evaluate(() => history.length)).toBe(entries + 2)
})

test('N03-1− bad hashes, same stop and passive scroll leave the history readable and quiet', async ({ page }) => {
  const errors: Error[] = []
  const record = (error: Error) => {
    if (error.message !== 'ResizeObserver loop completed with undelivered notifications.') errors.push(error)
  }
  page.on('pageerror', record)
  for (const fragment of ['#unknown', '#%ZZ', '#']) {
    await page.goto('/' + fragment)
    await expect(page.locator('#intro-heading')).toBeInViewport()
    await expect(page.locator('.log-pose')).toHaveAttribute('data-island', 'intro')
  }
  page.off('pageerror', record)
  expect(errors).toEqual([])
  await page.goto('/#contact')
  const pose = page.locator('.log-pose')
  await expect(pose).toHaveAttribute('data-island', 'contact')
  const entries = await page.evaluate(() => history.length)
  await choose(page, 'contact')
  await expect(pose).toBeFocused()
  await page.locator('#about-heading').evaluate(heading => heading.scrollIntoView())
  await expect(pose).toHaveAttribute('data-island', 'about')
  expect(await page.evaluate(() => history.length)).toBe(entries)
  await page.evaluate(() => {
    history.pushState = () => { throw new DOMException('Denied', 'SecurityError') }
  })
  await choose(page, 'about')
  await expect(page).toHaveURL(/#about$/)
  await expect(page.locator('#about-heading')).toBeFocused()
})

test.describe('static site', () => {
  test.use({ javaScriptEnabled: false })
  test('N03-1− the original route links scroll and restore natively', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Voyage route' }).getByRole('link', { name: /Projects/ }).click()
    await expect(page).toHaveURL(/#projects$/)
    await expect(page.locator('#projects-heading')).toBeInViewport()
    await page.goBack()
    await expect(page.locator('#intro-heading')).toBeInViewport()
  })
})
