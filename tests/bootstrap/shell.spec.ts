import { expect, test, type Page } from '@playwright/test'

async function checkPortfolio(page: Page, browserName: string, enhanced = false) {
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: 'Joshua Peguero' })).toBeVisible()
  await expect(main.getByText(/building machine learning systems and software people use/)).toBeVisible()
  const projects = main.getByRole('link', { name: 'Explore my projects on GitHub' })
  await expect(projects).toHaveAttribute('href', 'https://github.com/DarthCoder501')
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(page.getByRole('link', { name: enhanced ? /Skip the voyage|Skip to East Blue/ : /Skip to East Blue/ })).toBeFocused()
}

test('P01-1+ plain HTTP, dev and preview deliver the document', async ({ page, request, browserName }) => {
  for (const port of [4181, 4182, 4183]) {
    const url = `http://127.0.0.1:${port}/`
    const response = await request.get(url)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/html')
    expect(await response.text()).toContain('Joshua Peguero</h1>')
    await page.goto(url)
    await checkPortfolio(page, browserName, true)
  }
})

test.describe('P01-1− with JavaScript disabled', () => {
  test.use({ javaScriptEnabled: false })
  test('the static server still delivers the portfolio', async ({ page, browserName }, testInfo) => {
    await page.goto('/')
    await checkPortfolio(page, browserName)
    await page.screenshot({ path: testInfo.outputPath('no-javascript.png') })
  })
})

test('P01-1− a failed client bundle leaves readable, styled content', async ({ page, browserName }) => {
  let blocked = 0
  await page.route('**/*.js', async route => {
    blocked++
    await route.abort()
  })
  await page.goto('/')
  expect(blocked).toBeGreaterThan(0)
  await checkPortfolio(page, browserName)
  await expect(page.locator('main')).toHaveCSS('max-inline-size', /\d+([.]\d+)?px/)
})
