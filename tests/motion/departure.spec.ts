import { expect, test, type Page } from '@playwright/test'

const tunnel = (page: Page) => page.locator('#intro[data-departure="opening"]')
const flag = (page: Page) => page.locator('#intro-heading')
const map = (page: Page) => page.locator('.log-pose')

test('M02-1+ cold arrival sails in and reveals the named flag about two seconds later', async ({ page, context }, info) => {
  const media: string[] = []
  page.on('request', request => { if (request.resourceType() === 'media') media.push(request.url()) })
  await page.addInitScript(() => {
    const observer = new MutationObserver(records => {
      for (const { target, oldValue } of records) {
        if ((target as Element).id === 'intro') performance.mark(oldValue === null ? 'tunnel-start' : 'tunnel-end')
      }
    })
    observer.observe(document, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['data-departure'] })
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(tunnel(page)).toHaveCount(1)
  await expect(flag(page)).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
  await expect(flag(page)).toHaveCSS('opacity', '0')
  const ship = await tunnel(page).evaluate(el => getComputedStyle(el, '::after').backgroundImage)
  expect(ship).toMatch(/sunny\.svg/)
  await expect(tunnel(page)).toBeInViewport()
  await page.screenshot({ path: info.outputPath('tunnel.png') })
  const flagReveal = await flag(page).evaluate(el => {
    el.getAnimations()[0].currentTime = 1610
    return Number(getComputedStyle(el).opacity)
  })
  expect(flagReveal).toBeGreaterThan(0)
  expect(flagReveal).toBeLessThan(1)
  await expect(tunnel(page)).toHaveCount(0)
  await expect(flag(page)).toHaveText('Joshua Peguero')
  await expect(flag(page)).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
  const elapsed = await page.evaluate(() => performance.measure('tunnel', 'tunnel-start', 'tunnel-end').duration)
  expect(elapsed).toBeGreaterThanOrEqual(1850)
  expect(elapsed).toBeLessThan(2300)
  info.annotations.push({ type: 'cold opening', description: `${elapsed.toFixed(0)} ms` })
  await page.screenshot({ path: info.outputPath('named-flag.png') })
  expect(media).toEqual([])
  await page.reload()
  expect(await page.evaluate(() => performance.getEntriesByName('tunnel-start').length)).toBe(0)
  const freshTab = await context.newPage()
  await freshTab.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(tunnel(freshTab)).toHaveCount(1)
  await freshTab.close()
})

test('M02-1− late optional Sunny leaves the settled state intact', async ({ page }) => {
  await page.clock.install()
  let release!: () => void
  const waitForArt = new Promise<void>(resolve => { release = resolve })
  let requested = false
  await page.route('**/art/voyage/sunny*.svg', async route => {
    requested = true
    await waitForArt
    await route.continue()
  })
  const ship = page.locator('[data-art-slot="voyage"] img')
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(tunnel(page)).toHaveCount(1)
    await expect.poll(() => requested).toBe(true)
    await page.clock.fastForward(5500)
    await expect(tunnel(page)).toHaveCount(0)
    await expect(flag(page)).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
    expect(await ship.evaluate((img: HTMLImageElement) => img.complete)).toBe(false)
  } finally {
    release()
  }
  await expect.poll(() => ship.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(tunnel(page)).toHaveCount(0)
})

test('M02-1− the first Tab reaches Skip; activation reveals and focuses the named flag', async ({ page, browserName }, info) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const skip = page.getByRole('link', { name: 'Skip the voyage' })
  await expect(tunnel(page)).toHaveCount(1)
  if (info.project.use.hasTouch) {
    await skip.tap()
  } else {
    await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
  }
  await expect(tunnel(page)).toHaveCount(0)
  await expect(page).toHaveURL(/#intro$/)
  await expect(flag(page)).toBeFocused()
  await expect(flag(page)).toHaveCSS('opacity', '1')
  await skip.evaluate((link: HTMLAnchorElement) => link.click())
  await expect(flag(page)).toBeFocused()
})

test('M02-1− Map stays operable and the old deadline cannot change destination', async ({ page }, info) => {
  await page.clock.install()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(tunnel(page)).toHaveCount(1)
  await map(page).press('Space')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(tunnel(page)).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('map-interruption.png') })
  await dialog.locator('a[href="#projects"]').click()
  await page.clock.fastForward(2200)
  await expect(page).toHaveURL(/#projects$/)
  await expect(page.locator('#projects-heading')).toBeFocused()
})

test('M02-1− direct fragments and cold reduced motion bypass the tunnel', async ({ page }) => {
  await page.goto('/#projects')
  await expect(page.locator('#projects-heading')).toBeFocused()
  await expect(tunnel(page)).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(tunnel(page)).toHaveCount(0)
  await expect(flag(page)).toBeInViewport()
})

test('M02-1− live reduced motion settles and restoring motion does not replay', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(tunnel(page)).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(tunnel(page)).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
  await expect(tunnel(page)).toHaveCount(0)
})

test('M02-1− renderer failure retains the named flag, résumé and Map', async ({ page }) => {
  await page.route('**/assets/tunnel-*.js', route => route.abort())
  await page.goto('/')
  await expect(tunnel(page)).toHaveCount(0)
  await expect(flag(page)).toHaveCSS('opacity', '1')
  await expect(page.locator('#intro').getByRole('link', { name: 'Résumé (PDF)' })).toHaveAttribute('href', /\.pdf$/)
  await map(page).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('M02-1− Map opened before the renderer arrives keeps Departure settled', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route(/\/assets\/(tunnel|departure)-[^/]+\.js$/, async route => { await held; await route.continue() })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  try {
    await map(page).press('Space')
    await expect(page.getByRole('dialog')).toBeVisible()
  } finally {
    release()
  }
  await page.waitForLoadState('networkidle')
  await expect(tunnel(page)).toHaveCount(0, { timeout: 250 })
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(flag(page)).toHaveCSS('opacity', '1')
})
