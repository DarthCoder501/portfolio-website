import { expect, test } from '@playwright/test'

const stops = ['intro', 'about', 'experience', 'projects', 'contact']
const names = ['East Blue, About', 'Bounty Board, Experience', 'Grand Line, Projects', 'Raftel, Contact']
const vectors = [[18, -18], [22, 8], [22, -30], [18, -14]]

test('N01-1+ and N01-2+ track five bearings and restore Projects on reverse travel', async ({ page }) => {
  await page.goto('/')
  const pose = page.locator('.log-pose')
  await expect(pose).toHaveText(/Map/)
  for (const index of [0, 1, 2, 3, 4, 3]) {
    await page.locator('#' + stops[index] + '-heading').evaluate(heading => {
      window.scrollBy(0, Math.ceil(heading.getBoundingClientRect().top - innerHeight / 3))
    })
    await expect(pose).toHaveAttribute('data-island', stops[index])
    if (index === 4) {
      await expect(pose).toHaveAccessibleName('Voyage complete. Open map.')
      await expect(pose.locator('.log-pose-needle')).toHaveCSS('transform', 'none')
    } else {
      await expect(pose).toHaveAccessibleName(`Open voyage map. Next island: ${names[index]}.`)
      const [dx, dy] = vectors[index]
      const angle = await pose.locator('.log-pose-needle').evaluate(el => {
        const matrix = new DOMMatrix(getComputedStyle(el).transform)
        return Math.atan2(matrix.b, matrix.a)
      })
      expect(angle).toBeCloseTo(Math.atan2(dy, dx), 4)
    }
  }
})

test('N01-1− native keys move inside a tall role and passive scroll leaves history unchanged', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#experience')
  const pose = page.locator('.log-pose')
  await expect(pose).toHaveAttribute('data-island', 'experience')
  await page.locator('#experience article').first().evaluate(el => { el.style.minHeight = '350vh' })
  const start = await page.evaluate(() => ({ y: scrollY, entries: history.length }))
  for (const key of ['PageDown', 'ArrowDown']) {
    const y = await page.evaluate(() => scrollY)
    await page.keyboard.press(key)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y)
    await expect.poll(() => page.evaluate(async () => {
      const start = scrollY
      await new Promise(resolve => setTimeout(resolve, 100))
      return scrollY === start
    })).toBe(true)
    await expect(pose).toHaveAttribute('data-island', 'experience')
  }
  await page.locator('#projects-heading').evaluate(heading => {
    window.scrollBy({ top: Math.ceil(heading.getBoundingClientRect().top - innerHeight / 4), behavior: 'instant' })
  })
  await expect(pose).toHaveAttribute('data-island', 'projects')
  expect(await page.evaluate(() => history.length)).toBe(start.entries)
  expect(new URL(page.url()).hash).toBe('#experience')
})

test('N01-2− bottom stays at rest and Contact and Map have distinct hit targets', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const pose = page.locator('.log-pose')
  await expect(pose).toBeVisible()
  // C04 supplies the real contact actions independently of this card.
  await page.locator('#contact').evaluate(contact => {
    const link = document.createElement('a')
    link.href = '#intro'
    link.textContent = 'Contact fixture'
    link.style.display = 'block'
    link.style.width = 'max-content'
    link.style.marginLeft = 'auto'
    document.documentElement.style.setProperty('--pose-bottom-inset', '34px')
    contact.append(link)
  })
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await expect(pose).toHaveAccessibleName('Voyage complete. Open map.')
  await expect(pose.locator('.log-pose-needle')).toHaveText('●')
  const clearance = await page.evaluate(() => {
    const poseRect = document.querySelector('.log-pose')!.getBoundingClientRect()
    const linkEl = document.querySelector('#contact > a:last-child')!
    const linkRect = linkEl.getBoundingClientRect()
    const hit = document.elementFromPoint(linkRect.right - 2, (linkRect.top + linkRect.bottom) / 2)
    return {
      bottomInset: innerHeight - poseRect.bottom,
      gapAbovePose: poseRect.top - linkRect.bottom,
      linkHit: hit === linkEl || linkEl.contains(hit),
    }
  })
  expect(clearance.bottomInset).toBeGreaterThanOrEqual(34)
  expect(clearance.gapAbovePose).toBeGreaterThan(0)
  expect(clearance.linkHit).toBe(true)
  await pose.focus()
  await expect(pose.locator('.log-pose-description')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(pose.locator('.log-pose-description')).toBeHidden()
  await expect(pose).toBeFocused()
  for (const link of await page.locator('#contact a, .log-pose').all()) {
    await link.click({ trial: true })
  }
  await page.screenshot({ path: test.info().outputPath('contact-320.png') })
  await expect(pose).toHaveAttribute('href', '#voyage-route')
  await pose.click()
  await expect(page.getByRole('dialog', { name: 'Grand Line Voyage Map' })).toBeVisible()
})
