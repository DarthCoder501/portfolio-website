import { expect, test } from '@playwright/test'
test('M05-1+ / M05-2+ · perspective, wrap and keyboard isolation', async ({ page, browserName }, info) => {
  await page.goto('/#projects')
  const list = page.locator('[data-cylinder]'), status = page.getByRole('status').filter({ hasText: 'of 3' }), active = list.locator('[data-cylinder-role=active]')
  await expect(status).toHaveText('TheOneRec · 1 of 3')
  await expect(list.locator('..')).not.toHaveCSS('perspective', 'none')
  await expect(list).toHaveCSS('transform-style', 'preserve-3d')
  await list.scrollIntoViewIfNeeded()
  const [center, right, left] = await list.locator(':scope > li').evaluateAll(panels => panels.map(panel => {
    const { x, height } = panel.getBoundingClientRect(), m = getComputedStyle(panel).transform.match(/matrix3d\((.+)\)/)?.[1].split(',').map(Number)
    return { x, height, ry: m?.[2] ?? 0, z: m?.[14] ?? 0 }
  }))
  expect([left.x < center.x, center.x < right.x, left.height < center.height, right.height < center.height, left.ry < 0, right.ry > 0, left.z < 0, right.z < 0]).toEqual(Array(8).fill(true))
  await page.screenshot({ path: info.outputPath('cylinder.png') })
  const next = page.getByRole('button', { name: 'Next project' }), tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  for (const [label, title, link] of [['Previous project', 'JohnnyCheck · 3 of 3', 'Repository'], ['Next project', 'TheOneRec · 1 of 3', 'Try TheOneRec']]) {
    const button = page.getByRole('button', { name: label })
    expect(await button.evaluate(el => Math.min((el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight))).toBeGreaterThanOrEqual(44)
    await button.click()
    await expect(status).toHaveText(title); await expect(active).toHaveCount(1)
    await next.focus(); await page.keyboard.press(tab)
    await expect(active.getByRole('link', { name: link })).toBeFocused()
    await active.getByRole('link').last().focus(); await page.keyboard.press(tab)
    await expect(list.locator(':focus')).toHaveCount(0)
  }
})
test.describe('M05-1− · static HTML', () => { test.use({ javaScriptEnabled: false })
  test('three articles with technology and links remain readable', async ({ page }) => {
    await page.goto('/#projects')
    await expect(page.locator('[data-project] [data-fruit-tech]:visible')).toHaveCount(3)
    await expect(page.locator('[data-project]').getByRole('link', { name: 'Repository' })).toHaveCount(3)
    await expect(page.locator('#projects [inert], #projects button')).toHaveCount(0)
  })
})
test('M05-1− · cold and live reduced motion remove the spin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#projects')
  const list = page.locator('[data-cylinder]'), next = page.getByRole('button', { name: 'Next project' })
  await next.click()
  await expect(list.getByRole('heading', { name: 'Rotation' })).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await next.click()
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(list).toHaveCSS('transition-duration', '0s')
  await expect(list.getByRole('heading', { name: 'JohnnyCheck' })).toBeVisible()
})
