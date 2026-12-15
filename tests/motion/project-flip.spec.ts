import { expect, test, type Page } from '@playwright/test'
const panel = (page: Page, index: number) => page.locator('[data-cylinder] > li').nth(index)
const status = (page: Page) => page.getByRole('status').filter({ hasText: 'of 3' })
const flip = (page: Page, title: string) => page.getByRole('button', { name: `Flip to Devil Fruit card for ${title}` })
const back = (page: Page, title: string) => page.getByRole('button', { name: `Show overview for ${title}` })
const stage = (page: Page) => page.locator('[data-cylinder-stage]')
const theOneRec = 'TheOneRec · 1 of 3'
async function openProjects(page: Page) {
  await page.goto('/#projects')
  await expect(flip(page, 'TheOneRec')).toBeVisible()
  await stage(page).scrollIntoViewIfNeeded()
}
async function clickSide(page: Page, index: number, left = false) {
  const bounds = (await panel(page, index).boundingBox())!
  const clip = (await stage(page).boundingBox())!
  const x = left ? Math.max(bounds.x, clip.x) + 6 : Math.min(bounds.x + bounds.width, clip.x + clip.width) - 6
  const y = bounds.y + bounds.height / 2
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}
test('M07-1+ · active surface, Back, Escape and independent links', async ({ page }, info) => {
  if (info.project.use.hasTouch) await page.setViewportSize({ width: 320, height: 650 })
  await openProjects(page)
  const card = panel(page, 0)
  await page.locator('#projects').screenshot({ path: info.outputPath('overview.png') })
  const heading = card.getByRole('heading', { name: 'TheOneRec' })
  if (info.project.use.hasTouch) await heading.tap()
  else await heading.click()
  await expect(card.getByText('Bekutoru Bekutoru no Mi')).toHaveAttribute('lang', 'ja-Latn')
  await expect(card.locator('.project-back')).toHaveCSS('backface-visibility', 'hidden')
  await page.locator('#projects').screenshot({ path: info.outputPath('devil-fruit.png'), animations: 'disabled' })
  if (info.project.use.hasTouch) {
    await card.locator('[data-haki-list] li').last().tap()
    await expect(heading).toBeInViewport()
    await expect(flip(page, 'TheOneRec')).toBeInViewport()
    await flip(page, 'TheOneRec').tap()
  }
  await back(page, 'TheOneRec').click()
  await flip(page, 'TheOneRec').press('Enter')
  await expect(back(page, 'TheOneRec')).toBeFocused()
  await card.getByRole('link', { name: 'Repository' }).focus()
  await page.keyboard.press('Escape')
  await expect(flip(page, 'TheOneRec')).toBeFocused()
  await expect(flip(page, 'TheOneRec')).toBeInViewport()
  await expect(heading).toBeInViewport()
  for (const [name, href] of [['Try TheOneRec', 'https://the-one-rec-web.vercel.app/'], ['Repository', 'https://github.com/DarthCoder501/theOneRec']]) {
    const link = card.getByRole('link', { name })
    await page.route(href, route => route.fulfill({ status: 204 }))
    await Promise.all([page.waitForRequest(href), link.click()])
    await expect(card.locator('.project-front')).toHaveAttribute('aria-hidden', 'false')
    await expect(status(page)).toHaveText(theOneRec)
  }
})
test('M07-1− · no hidden or side focus, and rotation starts face-up', async ({ page, browserName }) => {
  await openProjects(page)
  const card = panel(page, 0)
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  for (const [visible, hidden, control] of [
    ['front', 'back', flip(page, 'TheOneRec')],
    ['back', 'front', back(page, 'TheOneRec')],
  ] as const) {
    const hiddenFace = card.locator(`.project-${hidden}`)
    await expect(hiddenFace).toHaveAttribute('aria-hidden', 'true')
    await expect(hiddenFace).toHaveCSS('visibility', 'hidden')
    expect(await hiddenFace.evaluate((face: HTMLElement) => {
      face.style.visibility = 'visible'
      face.tabIndex = 0
      face.focus()
      const isolated = face.inert && document.activeElement !== face
      face.removeAttribute('tabindex')
      face.style.removeProperty('visibility')
      return isolated
    })).toBe(true)
    await expect(card.locator(`.project-${visible}`)).toHaveAttribute('aria-hidden', 'false')
    await expect(page.locator('[data-cylinder-role=side] [aria-hidden=true][inert]')).toHaveCount(4)
    expect(await control.evaluate(el => Math.min(el.getBoundingClientRect().width, el.getBoundingClientRect().height))).toBeGreaterThanOrEqual(44)
    await control.focus()
    for (const target of [page.getByRole('button', { name: 'Next project' }), ...await card.getByRole('link').all()]) {
      await page.keyboard.press(tab)
      await expect(target).toBeFocused()
    }
    await page.keyboard.press(tab)
    await expect(stage(page).locator(':focus')).toHaveCount(0)
    if (visible === 'front') await control.press('Enter')
  }
  await page.getByRole('button', { name: 'Next project' }).press('Enter')
  await expect(flip(page, 'Rotation')).toBeVisible()
  await expect(page.locator('body')).not.toBeFocused()
})
async function holdRotation(page: Page, index: number, left = false) {
  await page.evaluate(() => {
    const list = document.querySelector('[data-cylinder]')!
    list.addEventListener('cylinder:selection-change', () => {
      for (const animation of list.getAnimations()) animation.pause()
    }, { once: true })
  })
  await clickSide(page, index, left)
}
const finishRotation = (page: Page) => page.locator('[data-cylinder]').evaluate(list => {
  for (const animation of list.getAnimations()) animation.finish()
})
test('M07-2+ · side tap rotates front-first and flips at settlement', async ({ page }) => {
  await openProjects(page)
  await holdRotation(page, 1)
  await expect(status(page)).toHaveText('Rotation · 2 of 3')
  await expect(flip(page, 'Rotation')).toBeVisible()
  await finishRotation(page)
  await expect(back(page, 'Rotation')).toBeVisible()
  await expect(panel(page, 1).getByText('Nekusuto Nekusuto no Mi')).toBeVisible()
})
test('M07-2+ · reduced-motion side tap switches instantly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openProjects(page)
  await clickSide(page, 1)
  await expect(status(page)).toHaveText('Rotation · 2 of 3')
  await expect(back(page, 'Rotation')).toBeVisible()
  await expect(page.locator('[data-cylinder]')).not.toHaveAttribute('data-cylinder-moving')
  await expect(panel(page, 1).locator('.project-back')).toHaveCSS('transform', 'none')
})
for (const interrupt of ['Next', 'Map', 'second side', 'reduced motion', 'Escape']) {
  test(`M07-2− · ${interrupt} supersedes a paused rotation`, async ({ page }) => {
    await openProjects(page)
    await holdRotation(page, 1)
    await expect(flip(page, 'Rotation')).toBeVisible()
    if (interrupt === 'Next') await page.getByRole('button', { name: 'Next project' }).click()
    if (interrupt === 'Map') await page.locator('.log-pose').click()
    if (interrupt === 'second side') await clickSide(page, 2, true)
    if (interrupt === 'reduced motion') {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
    }
    if (interrupt === 'Escape') await page.locator('.log-pose').press('Escape')
    await finishRotation(page)
    await expect(page.locator('[data-cylinder]')).not.toHaveAttribute('data-cylinder-moving')
    if (interrupt === 'Map') await page.getByRole('button', { name: 'Close voyage map' }).click()
    if (interrupt === 'second side') await expect(back(page, 'JohnnyCheck')).toBeVisible()
    else await expect(flip(page, interrupt === 'Next' ? 'JohnnyCheck' : 'Rotation')).toBeVisible()
  })
}
