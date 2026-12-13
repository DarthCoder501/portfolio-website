import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const STOPS = [
  ['#intro', /Departure/, /Intro/], ['#about', /East Blue/, /About/], ['#experience', /Bounty Board/, /Experience/],
  ['#projects', /Grand Line/, /Projects/], ['#contact', /Raftel/, /Contact/],
] as const

test('N02-1+ opens via click/tap/Enter/Space, traps focus, selects current and remote stops, and passes axe', async ({ page, browserName }, testInfo) => {
  await page.goto('/')
  const pose = page.locator('.log-pose')
  const dialog = page.getByRole('dialog', { name: 'Grand Line Voyage Map' })
  await expect(pose).toHaveAttribute('role', 'button')

  await pose.focus()
  await page.keyboard.press('Space')
  await expect(dialog).toBeVisible()
  const closeBtn = dialog.getByRole('button', { name: 'Close voyage map' })
  await expect(closeBtn).toBeFocused()
  const links = dialog.locator('a.voyage-map-stop')
  await expect(links).toHaveCount(5)
  for (const [i, [href, lore, section]] of STOPS.entries()) {
    await expect(links.nth(i)).toHaveAttribute('href', href)
    await expect(links.nth(i)).toContainText(lore)
    await expect(links.nth(i)).toContainText(section)
  }
  await expect(links.first()).toHaveAttribute('aria-current', 'location')
  await expect(links.first()).toContainText('Current stop')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('map-dialog-desktop.png') })

  const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(`Shift+${tabKey}`)
  await expect(links.last()).toBeFocused()
  await page.keyboard.press(tabKey)
  await expect(closeBtn).toBeFocused()

  await links.first().click()
  await expect(dialog).toBeHidden()
  await expect(pose).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await links.nth(3).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/#projects$/)
  await expect(page.locator('#projects-heading')).toBeFocused()
  await expect(pose).toHaveAttribute('data-island', 'projects')
})

test('N02-1− Escape and Close restore opener and scroll, inert locks background, and mobile stacks vertically', async ({ page }, testInfo) => {
  await page.goto('/')
  const pose = page.locator('.log-pose')
  const dialog = page.getByRole('dialog', { name: 'Grand Line Voyage Map' })
  await expect(pose).toHaveAttribute('role', 'button')
  const activate = async () => (testInfo.project.use.hasTouch ? pose.tap() : pose.click())

  await page.evaluate(() => window.scrollTo(0, 600))
  const savedY = await page.evaluate(() => window.scrollY)
  expect(savedY).toBeGreaterThan(0)

  await activate()
  await expect(dialog).toBeVisible()
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(pose).toBeFocused()
  await expect(page.locator('main')).not.toHaveAttribute('inert', '')
  await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden')
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - savedY)).toBeLessThanOrEqual(2)

  await activate()
  await dialog.getByRole('button', { name: 'Close voyage map' }).click()
  await expect(dialog).toBeHidden()
  await expect(pose).toBeFocused()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - savedY)).toBeLessThanOrEqual(2)

  await page.setViewportSize({ width: 320, height: 640 })
  await activate()
  await expect(dialog).toBeVisible()
  const tops = await dialog.locator('a.voyage-map-stop').evaluateAll(els => els.map(el => el.getBoundingClientRect().top))
  for (let i = 1; i < tops.length; i += 1) expect(tops[i]).toBeGreaterThan(tops[i - 1])
  await page.screenshot({ path: testInfo.outputPath('map-dialog-mobile-320.png') })
})
