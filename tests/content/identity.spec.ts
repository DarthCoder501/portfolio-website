import { createHash } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'

async function expectReadableIdentity(page: Page) {
  const departure = page.getByRole('region', { name: 'Joshua Peguero' })
  const eastBlue = page.getByRole('region', { name: 'East Blue' })
  await expect(departure.getByRole('heading', { name: 'Joshua Peguero', level: 1 })).toBeVisible()
  await expect(departure.getByText('I’m Joshua, a computer science student building machine learning systems and software people use.')).toBeVisible()
  await expect(departure.getByText('Target roles: AI/ML Engineering and Software Engineering.')).toBeVisible()
  await expect(eastBlue.getByRole('heading', { name: 'East Blue', level: 2 })).toBeVisible()
  const education = eastBlue.getByText(/first-generation student/)
  await expect(education).toBeVisible()
  await expect(education).toHaveText(
    /Queens, New York.*first-generation student.*Computer Science at St. John’s University.*GPA is 3\.98.*expect to graduate in December 2027\./,
  )
  await expect(eastBlue.getByText(/TheOneRec uses natural-language queries/)).toHaveText(
    /over 11K titles, returning ranked results in under 8 seconds end to end\./,
  )
  return departure
}

async function expectDeliveredResume(departure: Awaited<ReturnType<typeof expectReadableIdentity>>, request: APIRequestContext) {
  const resume = departure.getByRole('link', { name: 'Résumé (PDF)' })
  await expect(resume).toBeVisible()
  await expect(resume).toHaveAttribute('href', '/joshua-peguero-resume.pdf')
  const href = await resume.getAttribute('href')
  if (!href) throw new Error('Missing résumé link')

  const response = await request.get(href)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toMatch(/^application\/pdf\b/)
  const data = await response.body()
  expect(data.subarray(0, 5).toString()).toBe('%PDF-')
  expect(createHash('sha256').update(data).digest('hex'))
    .toBe('6e918338bbfa87e2affcaee8322e52eabeb4f89d13a4fef69282d5574bbd8fa8')
}

test('C01-1+ built site presents the sourced identity and serves the original résumé', async ({ page, request }, testInfo) => {
  await page.goto('/')
  const departure = await expectReadableIdentity(page)
  await expect(departure.getByRole('link', { name: /GitHub/ }))
    .toHaveAttribute('href', 'https://github.com/DarthCoder501')
  await expect(departure.getByRole('link', { name: 'LinkedIn' }))
    .toHaveAttribute('href', 'https://www.linkedin.com/in/joshua-peguero/')
  await expectDeliveredResume(departure, request)
  await page.screenshot({ path: testInfo.outputPath('identity.png'), fullPage: true })
})

test.describe('C01-1− without JavaScript or flag artwork', () => {
  test.use({ javaScriptEnabled: false })

  test('first paint keeps the same identity and working résumé without image or flag styling', async ({ page, request }, testInfo) => {
    await page.route('**/*', async route => {
      if (route.request().resourceType() === 'image') {
        await route.abort()
      } else if (route.request().resourceType() === 'document') {
        const response = await route.fetch()
        // Strip the presentational CSS flag so this also covers failure of today's flag.
        const body = (await response.text()).replace(/(<h1\b[^>]*?) style="[^"]*"/, '$1')
        await route.fulfill({ response, body })
      } else {
        await route.continue()
      }
    })
    await page.goto('/')
    const departure = await expectReadableIdentity(page)
    await expect(departure.getByRole('heading', { level: 1 })).not.toHaveAttribute('style')
    await expect(departure.getByRole('img', { name: /Joshua Peguero/i })).toHaveCount(0)
    await expect(departure.getByAltText(/Joshua Peguero/i)).toHaveCount(0)
    await expectDeliveredResume(departure, request)
    await page.screenshot({ path: testInfo.outputPath('identity-fallback.png'), fullPage: true })
  })
})
