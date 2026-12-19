import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'

const artDir = new URL('../../public/art/posters/', import.meta.url)
const credits = readFileSync(new URL('../../docs/art/poster-credits.md', import.meta.url), 'utf8')
const pairs = [
  ['sju-swe', 'Monkey D. Luffy'],
  ['sju-ml', 'Roronoa Zoro'],
  ['acm', 'Nami'],
  ['gdg', 'Usopp'],
  ['guardian', 'Sanji'],
  ['ms-transverse', 'Tony Tony Chopper'],
  ['capital-one', 'Nico Robin'],
] as const

test('V03-1+ portrait files, vector layer registration, and credits match all seven Straw Hats', () => {
  expect(readdirSync(artDir).sort()).toEqual(pairs.flatMap(([id]) => [`${id}-color.svg`, `${id}-sketch.svg`]).sort())
  for (const [id, character] of pairs) {
    const color = readFileSync(new URL(`${id}-color.svg`, artDir), 'utf8')
    const sketch = readFileSync(new URL(`${id}-sketch.svg`, artDir), 'utf8')
    expect(color).not.toBe(sketch)
    expect(color).toContain('width="200" height="146" viewBox="0 0 200 146"')
    expect(color.replace(/fill="#[0-9a-f]+"/g, 'fill="#eee1c4"').replace(/stroke="#[0-9a-f]+"/g, 'stroke="#665748"')).toBe(sketch)
    expect(credits).toMatch(new RegExp(`\\| ${id} \\| ${id}-sketch\\.svg, ${id}-color\\.svg \\| ${character.replace('.', '\\.')} \\| [^|]+ \\| Original vector portrait after Eiichiro Oda`))
  }
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`V03-1+ registered portraits, equal margins, contrast, and employer hierarchy in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const cards = page.locator('[data-poster]')
    await expect(cards).toHaveCount(7)
    for (const card of await cards.all()) {
      const images = card.locator('img')
      await expect(images).toHaveCount(2)
      for (const image of await images.all()) {
        await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
      }
      expect(await images.first().boundingBox()).toEqual(await images.last().boundingBox())
      const singleLine = await card.getByText('WANTED', { exact: true }).evaluate(el =>
        el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))
      expect(singleLine).toBe(true)
      const geometry = await card.evaluate((el) => {
        const sheet = el.querySelector<HTMLElement>('.wanted-sheet')!
        const dossier = el.querySelector<HTMLElement>('.poster-dossier')!
        const bounty = el.querySelector<HTMLElement>('.wanted-bounty')!
        const core = el.querySelector<HTMLElement>('.wanted-ledger-core')!
        const sheetStyle = getComputedStyle(sheet)
        const dossierStyle = getComputedStyle(dossier)
        return {
          sheetPaddingEqual: Math.abs(parseFloat(sheetStyle.paddingLeft) - parseFloat(sheetStyle.paddingRight)) <= 1,
          dossierPaddingEqual: Math.abs(parseFloat(dossierStyle.paddingLeft) - parseFloat(dossierStyle.paddingRight)) <= 1,
          bountyFits: bounty.scrollWidth <= core.clientWidth + 1,
        }
      })
      expect(geometry).toEqual({
        sheetPaddingEqual: true,
        dossierPaddingEqual: true,
        bountyFits: true,
      })
      await expect(card.getByRole('heading')).toBeVisible()
    }
    expect((await new AxeBuilder({ page }).include('#experience').withRules(['color-contrast']).analyze()).violations).toEqual([])
    await expect(cards.last().locator('data')).toHaveText('3,000,000,000')
    await expect(cards.last().getByRole('heading')).toHaveText('Capital One · Incoming Software Engineering Intern')
    await expect(cards.last().locator('.dossier-dates')).toContainText('Richmond, VA')
    await expect(cards.last().getByRole('list')).toContainText('Richmond, VA for Summer 2027')
  })
}

test('V03-1− missing artwork at 200% zoom retains readable facts with no duplicate spoken letters', async ({ page }) => {
  await page.route('**/art/posters/*', route => route.abort())
  await page.setViewportSize({ width: 640, height: 800 })
  await page.goto('/')
  await page.locator('html').evaluate(el => { el.style.zoom = '2' })
  await expect(page.locator('[data-poster]')).toHaveCount(7)
  for (const card of await page.locator('[data-poster]').all()) {
    await expect(card.getByRole('img')).toHaveCount(0)
    expect(await card.locator('img').evaluateAll(els => els.every(el => (el as HTMLImageElement).naturalWidth === 0))).toBe(true)
    await expect(card.getByText('WANTED', { exact: true })).toHaveCount(1)
    await expect(card.getByRole('heading')).toBeVisible()
    const dates = card.locator('h3 + p')
    await expect(dates).toContainText('202')
    await expect(dates).toBeVisible()
    await expect(card.getByText('Wanted for:', { exact: true })).toBeVisible()
    const results = card.locator('ul li')
    await expect(results).toHaveCount(await card.getAttribute('data-poster') === 'gdg' ? 1 : 2)
    for (const result of await results.all()) await expect(result).toBeVisible()
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})
