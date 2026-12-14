import { expect, test, type Page } from '@playwright/test'

const ISLANDS = ['#intro', '#about', '#experience', '#projects', '#contact'] as const
const EMAIL = 'joshua.peguero24@my.stjohns.edu'
const hitSafe = (page: Page, selector: string) => page.locator(selector).first().evaluate(el => {
  const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
  return Boolean(hit && !hit.closest('[data-hat-overlay]'))
})
async function sampleFlight(page: Page, seed: string) {
  await page.evaluate(s => { document.querySelector<HTMLElement>('[data-hat-overlay]')!.dataset.hatSeed = s }, seed)
  await page.getByRole('button', { name: 'Fling straw hat' }).click()
  return page.evaluate(() => new Promise<{ frames: Array<{ x: number; y: number; t: number }>; status: string; rect: DOMRect; vw: number; vh: number }>(resolve => {
    const el = document.querySelector<HTMLElement>('[data-hat-button]')!, frames: Array<{ x: number; y: number; t: number }> = []
    const step = (t: number) => {
      const m = el.style.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/)
      if (m) frames.push({ x: Number(m[1]), y: Number(m[2]), t })
      if (el.dataset.hatStatus !== 'flying' || frames.length > 420) resolve({ frames, status: el.dataset.hatStatus ?? '', rect: el.getBoundingClientRect(), vw: window.innerWidth, vh: window.innerHeight })
      else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }))
}

test('M09-1+ · straw hat works on all five islands with real collisions, energy decay, re-fling and unobstructed controls', async ({ page }, info) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { document.body.dataset.copied = t; return Promise.resolve() } } }) })
  await page.goto('/')
  const hat = page.getByRole('button', { name: 'Fling straw hat' }); await expect(hat).toBeVisible()
  const box = (await hat.boundingBox())!; expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44)
  await expect(page.locator('[data-hat-overlay]')).toHaveCSS('pointer-events', 'none')
  let interiorBounce = false
  for (const [idx, hash] of ISLANDS.entries()) {
    await page.locator(hash).scrollIntoViewIfNeeded(); await expect(hat).toBeVisible()
    if (hash === '#contact') expect([await hitSafe(page, '#copy-email'), await hitSafe(page, '.log-pose'), await hitSafe(page, '#contact li a')]).toEqual([true, true, true])
    const run = await sampleFlight(page, ['1800', '1000', '1500', '2200', '250'][idx])
    expect([run.status, run.frames.length > 2, run.rect.left >= 0 && run.rect.right <= run.vw + 1 && run.rect.top >= 0 && run.rect.bottom <= run.vh + 1]).toEqual(['settled', true, true])
    const flying = run.frames.slice(0, -1), speeds = flying.slice(1).map((f, i) => Math.hypot(f.x - flying[i].x, f.y - flying[i].y) / Math.max(1, f.t - flying[i].t))
    expect(Math.max(...speeds.slice(0, 10))).toBeGreaterThan(speeds.at(-1)!)
    const dx = flying.slice(1).map((f, i) => f.x - flying[i].x), dy = flying.slice(1).map((f, i) => f.y - flying[i].y)
    if (flying.some((f, i) => i > 0 && i < dx.length && ((dx[i] * dx[i - 1] < 0 && f.x > 36 && f.x + 48 < run.vw - 36) || (dy[i] * dy[i - 1] < 0 && f.y > 36 && f.y + 48 < run.vh - 36)))) interiorBounce = true
  }
  expect(interiorBounce).toBe(true)
  await page.locator('#contact').scrollIntoViewIfNeeded()
  expect([await hitSafe(page, '#copy-email'), await hitSafe(page, '.log-pose'), await hitSafe(page, '#contact li a')]).toEqual([true, true, true])
  await hat.focus(); await page.keyboard.press('Enter'); await expect(hat).toHaveAttribute('data-hat-status', 'flying'); await expect(hat).toHaveCSS('pointer-events', 'none')
  await page.locator('#copy-email').click(); await expect(page.locator('#copy-feedback')).toHaveText('Email copied.'); await expect(page.locator('body')).toHaveAttribute('data-copied', EMAIL)
  await expect(hat).toHaveAttribute('data-hat-status', 'settled', { timeout: 6000 })
  await page.locator('#projects').scrollIntoViewIfNeeded(); await page.getByRole('button', { name: 'Next project' }).click(); await expect(page.locator('[data-cylinder-controls] output')).toContainText('Rotation')
  await page.locator('#experience').scrollIntoViewIfNeeded(); await page.locator('[data-poster="sju-swe"]').getByRole('button', { name: /Color portrait/ }).click()
  await page.locator('.log-pose').click(); await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible()
  await page.getByRole('button', { name: 'Close voyage map' }).click(); await page.locator('#contact').scrollIntoViewIfNeeded()
  if (info.project.name === 'chromium' || info.project.name === 'iphone') await page.screenshot({ path: info.outputPath(`hat-contact-${info.project.name}.png`) })
})

test('M09-1− · repeated taps, resize, rapid scroll and Map open mid-flight settle safely without blocking controls', async ({ page }) => {
  await page.addInitScript(() => {
    let max = 0; const pending = new Set<number>(), origRaf = window.requestAnimationFrame.bind(window), origCaf = window.cancelAnimationFrame.bind(window)
    window.requestAnimationFrame = cb => { const id = origRaf(ts => { pending.delete(id); cb(ts) }); pending.add(id); max = Math.max(max, pending.size); (window as unknown as { __hatMaxRaf: number }).__hatMaxRaf = max; return id }
    window.cancelAnimationFrame = id => { pending.delete(id); origCaf(id) }
  })
  await page.goto('/#contact'); const hat = page.getByRole('button', { name: 'Fling straw hat' })
  await hat.click(); await expect(hat).toHaveAttribute('data-hat-status', 'flying'); await hat.dispatchEvent('click'); await hat.dispatchEvent('click')
  expect(await page.evaluate(() => (window as unknown as { __hatMaxRaf: number }).__hatMaxRaf)).toBeLessThanOrEqual(2)
  await page.locator('.log-pose').click(); await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible(); await expect(hat).toHaveAttribute('data-hat-status', 'settled')
  await page.getByRole('button', { name: 'Close voyage map' }).click(); await hat.click(); await page.setViewportSize({ width: 360, height: 600 }); await expect(hat).toHaveAttribute('data-hat-status', 'settled')
  const box = (await hat.boundingBox())!; expect(box.x >= 0 && box.x + box.width <= 360 && box.y >= 0 && box.y + box.height <= 600).toBe(true)
  await hat.click(); await page.evaluate(() => window.scrollBy(0, -160)); await expect(hat).toHaveAttribute('data-hat-status', 'settled')
  await page.locator('#contact').scrollIntoViewIfNeeded(); expect([await hitSafe(page, '#copy-email'), await hitSafe(page, '#contact-address')]).toEqual([true, true]); await expect(page.locator('#contact-address')).toHaveText(EMAIL)
})

test('M09-2+ · cold and live reduced-motion and tab hide stop RAF immediately and keep hat static', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => { (window as unknown as { __raf: number }).__raf = 0; const orig = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => { (window as unknown as { __raf: number }).__raf++; return orig(cb) } })
  await page.goto('/'); const hat = page.getByRole('button', { name: 'Fling straw hat' }); await expect(hat).toHaveAttribute('data-hat-status', 'idle')
  const before = await page.evaluate(() => (window as unknown as { __raf: number }).__raf)
  await hat.click(); expect(await page.evaluate(() => (window as unknown as { __raf: number }).__raf)).toBe(before); await expect(hat).toHaveAttribute('data-hat-status', 'idle')
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await hat.click(); await expect(hat).toHaveAttribute('data-hat-status', 'flying')
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(hat).toHaveAttribute('data-hat-status', 'settled')
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await hat.click(); await expect(hat).toHaveAttribute('data-hat-status', 'flying')
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(hat).toHaveAttribute('data-hat-status', 'settled')
})

test('M09-2− · blocked straw hat art falls back cleanly without errors or obstructing controls', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', err => errors.push(err.message))
  await page.route('**/straw-hat.svg', route => route.abort()); await page.goto('/#contact')
  await expect(page.getByRole('button', { name: 'Fling straw hat' })).toHaveAttribute('data-hat-fallback', 'true')
  expect([await hitSafe(page, '#copy-email'), errors]).toEqual([true, []])
})
test.describe('M09-2− · JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false })
  test('renders no hat overlay and leaves all island controls unobstructed', async ({ page }) => {
    await page.goto('/#contact'); await expect(page.locator('[data-hat-overlay]')).toHaveCount(0); await expect(page.locator('#contact-address')).toBeVisible()
  })
})
