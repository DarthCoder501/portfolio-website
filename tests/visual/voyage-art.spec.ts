import { expect, test } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createVoyageRoute } from '../../src/content/route'

const assets = new URL('../../public/art/voyage/', import.meta.url)
const inventory = readFileSync(new URL('../../docs/art/voyage-inventory.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const read = (name: string) => readFileSync(new URL(name, assets), 'utf8').replaceAll('\r\n', '\n')
const route = createVoyageRoute()

test('V02-1+ asset credits, dimensions, route geometry, and needle illustrations', () => {
  const files = readdirSync(assets).sort()
  const rows = [...inventory.matchAll(/^\| (\S+\.svg) \| ([1-9]\d*)×([1-9]\d*) \| (\d+) \| ([^|]+) \| (\S[^|]+) \|$/gm)]
  expect(rows.map((row) => row[1]).sort()).toEqual(files)
  for (const [, name, width, height, bytes, , credit] of rows) {
    const svg = read(name)
    expect(svg).toContain(`width="${width}" height="${height}" viewBox="`)
    expect(Buffer.byteLength(svg)).toBe(Number(bytes))
    expect(credit.trim()).toMatch(/^Original /)
  }
  const chart = read('chart.svg')
  expect(chart).toContain(`points="${route.map(({ coordinates: { x, y } }) => `${x * 6},${y * 3}`).join(' ')}"`)
  // Pin the visually reviewed Sunny crops and chart, including the five marker shapes.
  for (const [file, digest] of Object.entries({
    'sunny.svg': '8857a11f8bb320d2d361ec42a9d9e7acfbdafe251db5d5b71a6bd915d7ce6a70',
    'sunny-phone.svg': '56f22798311d2235fd480dc4e11b54705c1e111581c1ea909b4391f3eede1830',
    'chart.svg': '48332f11d68704363e7b3bd7fe2d900c11754d8edef0af1630a3038bc4718c84',
  })) expect(createHash('sha256').update(read(file)).digest('hex'), file).toBe(digest)
  expect(read('pose-active.svg')).toContain('id="bearing"')
  expect(read('pose-rest.svg')).toContain('id="parked"')
  expect(read('pose-rest.svg')).not.toContain('id="bearing"')
})

test('V02-1+ shows the sized art and the Contact rest state', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: info.project.name === 'iphone' ? 'dark' : 'light' })
  await page.goto('/')
  const ship = page.locator('[data-art-slot="voyage"] img')
  const crop = info.project.name === 'iphone' ? 'sunny-phone.svg' : 'sunny.svg'
  await expect.poll(() => ship.evaluate((image: HTMLImageElement) => new URL(image.currentSrc).pathname)).toBe(`/art/voyage/${crop}`)
  for (const image of await page.locator('[data-art-slot="voyage"] img, .voyage-chart img').all()) {
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
  }
  await expect(page.getByText('At Raftel · Contact', { exact: true }).locator('img')).toHaveAttribute('src', /pose-rest\.svg$/)
  await expect(page.getByText('Voyage complete. The needle rests.')).toBeVisible()
  await page.locator('#intro').screenshot({ path: info.outputPath('contact-sheet.png') })
})

test('V02-1− preserves all five labels and shape cues at 320px with art blocked', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.route('**/art/voyage/*.svg', (request) => request.abort())
  await page.goto('/')
  const legend = page.getByRole('list', { name: 'Sailing order' })
  await expect(legend.getByRole('listitem')).toHaveText(route.map((stop) => stop.label))
  await legend.scrollIntoViewIfNeeded()
  for (const item of await legend.getByRole('listitem').all()) await expect(item).toBeInViewport()
  const shapes = await legend.locator('.voyage-marker').evaluateAll((markers) => markers.map((marker) => {
    const { clipPath, borderRadius } = getComputedStyle(marker)
    return [clipPath, borderRadius].join('/')
  }))
  expect(new Set(shapes).size).toBe(5)
  await expect(page.getByText('At Raftel · Contact', { exact: true })).toBeVisible()
  await expect(page.getByText('Voyage complete. The needle rests.')).toBeVisible()
  const contactMarker = page.locator('.voyage-pose .voyage-marker--contact')
  await expect(contactMarker).toBeVisible()
  await expect(contactMarker).toHaveCSS('clip-path', /^polygon/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.locator('.voyage-chart').screenshot({ path: info.outputPath('blocked-art.png') })
})
