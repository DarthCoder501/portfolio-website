import { expect, test, type Page } from '@playwright/test'
const status = (page: Page) => page.getByRole('status').filter({ hasText: 'of 3' })
const flip = (page: Page, title: string) => page.getByRole('button', { name: `Flip to Devil Fruit card for ${title}` })
const back = (page: Page, title: string) => page.getByRole('button', { name: `Show overview for ${title}` })
async function openProjects(page: Page) {
  await page.goto('/#projects')
  await expect(flip(page, 'TheOneRec')).toBeVisible()
  await page.locator('[data-cylinder-stage]').scrollIntoViewIfNeeded()
}
const gesture = (page: Page, steps: Array<[string, number, number, number]>, selector = '[data-cylinder-role=active] h3') => page.evaluate(async ([list, sel]) => {
  const target = document.querySelector(sel)!
  let prevented = false
  for (const [type, pointerId, dx, dy] of list) {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType: 'touch', clientX: 160 + dx, clientY: 300 + dy })
    target.dispatchEvent(event); prevented ||= event.defaultPrevented
    await new Promise(resolve => setTimeout(resolve, 8))
  }
  return prevented
}, [steps, selector] as const)
const drag = (dx: number, dy: number): Array<[string, number, number, number]> => [
  ['pointerdown', 1, 0, 0], ['pointermove', 1, dx / 3, dy / 3], ['pointermove', 1, dx * 2 / 3, dy * 2 / 3], ['pointermove', 1, dx, dy], ['pointerup', 1, dx, dy],
]
const tap = (page: Page) => page.locator('[data-cylinder-role=active] h3').dispatchEvent('click')

test('M08-1+ · horizontal swipes advance one face-up project with wrap, one announcement and no trailing flip', async ({ page }, info) => {
  await openProjects(page)
  await expect(page.locator('[data-cylinder-stage]')).toHaveCSS('touch-action', 'pan-y')
  await flip(page, 'TheOneRec').click(); await expect(back(page, 'TheOneRec')).toBeVisible()
  await page.evaluate(() => {
    const out = document.querySelector('[data-cylinder-controls] output')!, w = window as unknown as { __ann: string[] }
    w.__ann = []; new MutationObserver(() => w.__ann.push(out.textContent ?? '')).observe(out, { childList: true, characterData: true, subtree: true })
  })
  expect(await gesture(page, drag(-120, 8))).toBe(false)
  await expect(status(page)).toHaveText('Rotation · 2 of 3')
  expect(await page.evaluate(() => (window as unknown as { __ann: string[] }).__ann)).toEqual(['Rotation · 2 of 3'])
  await expect(flip(page, 'Rotation')).toBeVisible()
  await tap(page); await expect(flip(page, 'Rotation')).toBeVisible()
  await page.locator('#projects').screenshot({ path: info.outputPath('after-swipe-left.png'), animations: 'disabled' })
  for (const [dx, expected] of [[-120, 'JohnnyCheck · 3 of 3'], [-120, 'TheOneRec · 1 of 3'], [120, 'JohnnyCheck · 3 of 3']] as const) {
    await gesture(page, drag(dx, 0)); await expect(status(page)).toHaveText(expected)
  }
})

test('M08-1− · vertical scroll stays native while vertical, diagonal, jitter, cancel, pinch and link gestures do nothing', async ({ page }, info) => {
  await openProjects(page)
  await expect(page.locator('[data-cylinder-stage]')).toHaveCSS('touch-action', 'pan-y')
  const box = (await page.locator('[data-cylinder-stage]').boundingBox())!, beforeY = await page.evaluate(() => window.scrollY)
  if (info.project.use.hasTouch) await page.evaluate(() => window.scrollBy(0, 180))
  else { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, 180) }
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(beforeY)
  await page.locator('[data-cylinder-stage]').scrollIntoViewIfNeeded()
  for (const steps of [
    drag(8, 160), drag(-70, 120), drag(-6, 0),
    [['pointerdown', 1, 0, 0], ['pointermove', 1, -90, 0], ['pointercancel', 1, -90, 0], ['pointerup', 1, -140, 0]],
    [['pointerdown', 1, 0, 0], ['pointerdown', 2, 60, 0], ['pointermove', 1, -90, 0], ['pointerup', 1, -140, 0], ['pointerup', 2, 60, 0]],
  ] as Array<Array<[string, number, number, number]>>) {
    expect(await gesture(page, steps)).toBe(false)
    await expect(status(page)).toHaveText('TheOneRec · 1 of 3'); await expect(flip(page, 'TheOneRec')).toBeVisible()
  }
  expect(await gesture(page, drag(-120, 0), '[data-cylinder-role=active] a')).toBe(false)
  await expect(status(page)).toHaveText('TheOneRec · 1 of 3')
  await gesture(page, drag(-4, 2)); await tap(page); await expect(back(page, 'TheOneRec')).toBeVisible()
  await page.locator('#projects').screenshot({ path: info.outputPath('after-jitter-tap.png'), animations: 'disabled' })
})
