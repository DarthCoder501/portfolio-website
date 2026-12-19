import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
const stops = [['intro', 'chopper'], ['about', 'robin'], ['experience', 'franky'], ['projects', 'brook'], ['contact', 'jinbe']]
const pairs = [
  ['TheOneRec', 'Bekutoru Bekutoru no Mi', 'BGE embeddings and vector search'],
  ['Rotation', 'Nekusuto Nekusuto no Mi', 'Next.js'],
  ['JohnnyCheck', 'Kakuchō Kakuchō no Mi', 'browser extension'],
]

for (const colorScheme of ['light', 'dark'] as const) {
  test(`V04-1+ crew, Sunny, fruit and contact in ${colorScheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const posters = page.locator('#experience [data-poster-portrait]')
    const art = ['sju-swe', 'sju-ml', 'acm', 'gdg', 'guardian', 'ms-transverse', 'capital-one'].map(id => posters.locator(`img[src$="/${id}-sketch.svg"]`))
    art.push(page.locator('#intro picture[data-art-slot="voyage"] img'))
    for (const [stop, name] of stops) {
      const portrait = page.locator(`#${stop} .island-portrait`)
      await expect(portrait).toBeVisible()
      await expect(portrait).toHaveCSS('background-image', new RegExp(`/islands/${name}\\.svg`))
      expect((await page.request.get(`/art/islands/${name}.svg`)).ok()).toBe(true)
      art.push(page.locator(`#${stop} .island-hat`))
    }
    for (const image of art) {
      await image.scrollIntoViewIfNeeded()
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    }
    const cards = page.locator('[data-project]')
    await expect(cards).toHaveCount(3)
    expect(await page.locator('[data-fruit-name]').last().evaluate(async el => (await document.fonts.load(getComputedStyle(el).font, 'Kakuchō')).some(face => face.family === 'Klee One'))).toBe(true)
    for (const [index, [title, fruit, tech]] of pairs.entries()) {
      const card = cards.nth(index)
      if (index) await page.getByRole('button', { name: 'Next project' }).click()
      await expect(card.getByRole('heading', { name: title })).toBeVisible()
      await expect(card.locator('[data-project-outcome]')).toHaveCSS('font-weight', '700')
      await page.getByRole('button', { name: `Flip to Devil Fruit card for ${title}` }).click()
      await expect(card.locator('[data-fruit-name]')).toHaveText(fruit)
      await expect(card.locator('[data-fruit-name]')).toHaveCSS('color', colorScheme === 'dark' ? 'rgb(255, 170, 165)' : 'rgb(147, 44, 48)')
      await expect(card.locator('[data-fruit-name] + [data-fruit-tech]')).toHaveText(tech)
      await expect(card.locator('[data-fruit-name]')).toHaveCSS('background-image', /devil-fruit\.svg/)
      await expect(card.getByText('Kenbunshoku / Observation Haki')).toBeVisible()
    }
    await expect(page.locator('#contact-address')).toBeVisible()
    expect((await new AxeBuilder({ page }).include('#projects').include('#contact').withRules(['color-contrast']).analyze()).violations).toEqual([])
    for (const [name, selector] of [['crew', '.island-portrait'], ['project', '[data-project]'], ['contact', '#contact']]) {
      for (const [index, element] of (await page.locator(selector).all()).entries()) {
        await element.screenshot({ path: info.outputPath(`${name}-${index}.png`) })
      }
    }
  })
}

test('V04-1− narrow art failure leaves links, fruit explanations and selectable email usable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.route('**/art/**', route => route.abort())
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } }))
  await page.goto('/')
  for (const [stop] of stops) {
    const hat = page.locator(`#${stop} .island-hat`)
    await hat.scrollIntoViewIfNeeded()
    await expect(hat).toHaveJSProperty('naturalWidth', 0)
    const target = page.locator(stop === 'projects' ? '#projects [data-project-links] a[href*="github"]' : stop === 'contact' ? '#copy-email' : '.log-pose').first()
    await target.scrollIntoViewIfNeeded()
    const { x, y } = (await target.boundingBox())!
    await hat.evaluate((el, point) => Object.assign(el.style, { position: 'fixed', top: `${point.y}px`, left: `${point.x}px`, zIndex: '100', width: '96px', height: '64px' }), { x, y })
    expect(await target.evaluate((el, point) => el.contains(document.elementFromPoint(point.x + 8, point.y + 8)), { x, y })).toBe(true)
    await hat.evaluate(el => el.removeAttribute('style'))
  }
  const links = page.locator('[data-project-links] a, #contact li a')
  await expect(links).toHaveText(['Try TheOneRec', 'Repository', 'Try Rotation', 'Repository', 'Repository', 'GitHub', 'LinkedIn', 'Résumé (PDF)'])
  for (const link of await page.locator('#contact li a').all()) await link.click({ trial: true })
  for (const [index, [title, fruit, tech]] of pairs.entries()) {
    const card = page.locator('[data-project]').nth(index)
    if (index) await page.getByRole('button', { name: 'Next project' }).click()
    for (const link of await card.locator('[data-project-links] a').all()) await link.click({ trial: true })
    await page.getByRole('button', { name: `Flip to Devil Fruit card for ${title}` }).click()
    await expect(card.locator('[data-fruit-name]:visible')).toHaveText(fruit)
    await expect(card.locator('[data-fruit-name] + [data-fruit-tech]:visible')).toHaveText(tech)
  }
  await page.getByRole('button', { name: 'Copy email' }).click()
  await expect(page.locator('#copy-feedback')).toHaveText('Select the email address and choose Copy.')
  const email = page.locator('#contact-address')
  await email.click({ trial: true })
  expect(await email.evaluate(el => getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect)).toBe('text')
  expect(await page.locator('html').evaluate(el => el.scrollWidth)).toBe(320)
})
