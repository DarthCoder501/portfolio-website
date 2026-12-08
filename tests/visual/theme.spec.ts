import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const themes = {
  light: { surface: 'rgb(250, 241, 218)', ink: 'rgb(20, 45, 64)', focus: 'rgb(20, 45, 64)' },
  dark: { surface: 'rgb(20, 45, 64)', ink: 'rgb(250, 241, 218)', focus: 'rgb(244, 211, 107)' },
} as const

const samples = [
  'Software Engineering Intern',
  'Peak production RAM fell 25%, from 800 MB to 600 MB.',
  'Kakuchō Kakuchō no Mi',
  'Browser extension',
]

async function addSamples(page: Page) {
  await page.locator('main').evaluate((main, copy) => {
    for (const [index, text] of copy.entries()) {
      const element = document.createElement(index % 2 === 0 ? 'h2' : 'p')
      element.textContent = text
      main.append(element)
    }
  }, samples)
}

async function expectTheme(page: Page, scheme: keyof typeof themes) {
  const root = page.locator('html')
  await expect(root).toHaveCSS('color-scheme', scheme)
  await expect(root).toHaveCSS('background-color', themes[scheme].surface)
  await expect(page.locator('main')).toHaveCSS('color', themes[scheme].ink)

  const link = page.getByRole('link', { name: 'Explore my projects on GitHub' })
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS('outline-style', 'solid')
  await expect(link).toHaveCSS('outline-width', '2px')
  await expect(link).toHaveCSS('outline-color', themes[scheme].focus)
}

async function expectReadableSamples(page: Page) {
  for (const text of samples) {
    const sample = page.getByText(text, { exact: true })
    await expect(sample).toBeVisible()
    expect(await sample.evaluate(element => ({
      fits: element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight,
      wraps: getComputedStyle(element).whiteSpace === 'normal',
      overflow: getComputedStyle(element).overflow,
    }))).toEqual({ fits: true, wraps: true, overflow: 'visible' })
  }
  expect(await page.locator('html').evaluate(root => root.scrollWidth)).toBe(await page.evaluate(() => innerWidth))
}

for (const scheme of ['light', 'dark'] as const) {
  test(`V01-1+ loads ${scheme} and follows a live system change`, async ({ page, browserName }, info) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await addSamples(page)
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    await expectTheme(page, scheme)
    await expectReadableSamples(page)
    expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations).toEqual([])
    await page.screenshot({ path: info.outputPath(`chart-${scheme}.png`), fullPage: true })

    await page.emulateMedia({ colorScheme: scheme === 'light' ? 'dark' : 'light' })
    await expectTheme(page, scheme === 'light' ? 'dark' : 'light')
    await expectReadableSamples(page)
  })
}

test('V01-1− remains readable with fallback fonts and no texture or stored override', async ({ page, browserName }, info) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await addSamples(page)
  const main = page.locator('main')
  const layout = () => main.locator(':scope > *').evaluateAll(elements =>
    elements.map(element => element.getBoundingClientRect().toJSON()),
  )
  const originalLayout = await layout()

  await page.route('**/*', route => {
    const type = route.request().resourceType()
    return type === 'font' || type === 'image' ? route.abort() : route.continue()
  })
  await page.evaluate(() => localStorage.setItem('theme', 'light'))
  await page.reload()
  await addSamples(page)
  expect(await layout()).toEqual(originalLayout)

  await page.addStyleTag({ content: ':root { --chart-display: serif; --chart-body: sans-serif; }' })
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expectTheme(page, 'dark')
  await expectReadableSamples(page)
  expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => /\.(woff2?|ttf|otf)(\?|$)/i.test(entry.name)))).toEqual([])
  await page.screenshot({ path: info.outputPath('chart-fallback.png'), fullPage: true })
})
