import { expect, test, type Page } from '@playwright/test'

const email = 'joshua.peguero24@my.stjohns.edu'
const manual = 'Select the email address and choose Copy.'
const resources = [
  ['GitHub', 'https://github.com/DarthCoder501'],
  ['LinkedIn', 'https://www.linkedin.com/in/joshua-peguero/'],
] as const

async function selectableAddress(page: Page) {
  const address = page.locator('#contact').getByText(email, { exact: true })
  await expect(address).toBeVisible()
  const selection = await address.evaluate(el => {
    const style = getComputedStyle(el)
    return style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select')
  })
  expect(selection).toBe('text')
  await expect(address).toHaveText(email)
}

test('C04-1+ keyboard activation writes the exact address before announcing success', async ({ page }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: (text: string) => new Promise<void>(resolve => {
        document.body.dataset.written = text
        window.addEventListener('finish-copy', () => resolve(), { once: true })
      }),
    } })
  })
  await page.goto('/#contact')
  const panel = page.locator('#contact')
  const button = panel.getByRole('button', { name: 'Copy email' })
  // Exercise clipboard timing after startup. The late-layout test covers focus during mount.
  if (await page.evaluate(() => matchMedia('(max-width: 48rem)').matches)) {
    await expect(page.locator('html')).toHaveAttribute('data-voyage-mobile', 'true')
  } else {
    await expect(page.locator('main')).toHaveAttribute('data-voyage-island', 'contact')
  }
  await button.focus()
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('body')).toHaveAttribute('data-written', email)
  await expect(panel.getByRole('status')).toHaveText('')
  await page.evaluate(() => window.dispatchEvent(new Event('finish-copy')))
  await expect(panel.getByRole('status')).toHaveText('Email copied.')
  await selectableAddress(page)
  await panel.screenshot({ path: info.outputPath('success.png') })
})

test('C04-1+ all three resource links navigate to their canonical targets', async ({ page, context, request }) => {
  for (const [name, url] of resources) {
    await context.route(url, route => route.fulfill({ contentType: 'text/html', body: name }))
    await page.goto('/#contact')
    const popupPromise = page.waitForEvent('popup')
    await page.locator('#contact').getByRole('link', { name, exact: true }).click()
    const popup = await popupPromise
    await expect(popup).toHaveURL(url)
    await popup.close()
  }
  await page.goto('/#contact')
  const resume = page.locator('#contact').getByRole('link', { name: 'Résumé (PDF)' })
  await expect(resume).toHaveAttribute('href', '/joshua-peguero-resume.pdf')
  const response = await request.get('/joshua-peguero-resume.pdf')
  expect(response.status()).toBe(200)
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-')
})

for (const mode of ['denied', 'unavailable'] as const) {
  test(`C04-1− ${mode} clipboard keeps the address selectable and explains manual copy`, async ({ page }, info) => {
    await page.addInitScript(mode => {
      Object.defineProperty(navigator, 'clipboard', { value: mode === 'unavailable' ? undefined : {
        writeText: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')),
      } })
    }, mode)
    await page.goto('/#contact')
    const panel = page.locator('#contact')
    const button = panel.getByRole('button', { name: 'Copy email' })
    if (mode === 'denied') await button.click()
    else await expect(button).toHaveCount(0)
    await expect(panel.getByRole('status')).toHaveText(manual)
    await selectableAddress(page)
    if (mode === 'denied') await panel.screenshot({ path: info.outputPath('denied.png') })
  })
}

test.describe('static contact', () => {
  test.use({ javaScriptEnabled: false })
  test('C04-1− no JavaScript leaves readable contact details and three working anchors', async ({ page }) => {
    await page.goto('/#contact')
    const panel = page.locator('#contact')
    await selectableAddress(page)
    await expect(panel.getByRole('button')).toHaveCount(0)
    await expect(panel.getByRole('link')).toHaveCount(3)
    await expect(panel.locator('a[href^="tel:"]')).toHaveCount(0)
    await expect(panel).not.toContainText(/\d{3}[\s().-]*\d{3}[\s.-]*\d{4}/)
  })
})

test('C04-1+ late desktop layout preserves keyboard focus on Copy email', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 768, 'Compact layout keeps native scrolling')
  let release!: () => void
  const ready = new Promise<void>(resolve => { release = resolve })
  const bundle = '**/assets/responsive-voyage-*.js'
  const requested = page.waitForRequest(bundle)
  await page.route(bundle, async route => {
    await ready
    await route.continue()
  })
  try {
    // WebKit can delay load until the intercepted layout bundle is released.
    await page.goto('/#contact', { waitUntil: 'domcontentloaded' })
    await requested
    await expect(page.locator('#contact-heading')).toBeFocused()
    const button = page.getByRole('button', { name: 'Copy email' })
    await button.focus()
    await expect(button).toBeFocused()
    release()
    await expect(page.locator('main')).toHaveAttribute('data-voyage-island', 'contact')
    await expect(button).toBeFocused()
  } finally {
    release()
  }
})
