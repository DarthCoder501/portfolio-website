import { expect, test } from '@playwright/test'

test('M01-1− · cold reduced motion stays readable and silent before and after enhancement', async ({ page }) => {
  const mediaRequests: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'media' || /\.(?:mp3|wav|ogg|m4a|mp4|webm)(?:[?#]|$)/i.test(request.url())) {
      mediaRequests.push(request.url())
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })

  // Hold enhancement until the production HTML and stylesheet have painted.
  let releaseScripts!: () => void
  const scriptsReady = new Promise<void>(resolve => { releaseScripts = resolve })
  await page.route('**/*.js', async route => {
    await scriptsReady
    await route.continue()
  })
  const heading = page.getByRole('heading', { name: 'Joshua Peguero', exact: true })
  try {
    await page.goto('/', { waitUntil: 'commit' })
    await expect(heading).toBeVisible()
    // Exercise the M01 CSS hook on rendered content before downstream effects exist.
    await heading.evaluate(el => {
      el.setAttribute('data-motion-effect', '')
      el.style.transitionDuration = '2s'
    })
    await expect.poll(() => heading.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001)
    expect(await page.locator('html').getAttribute('data-motion')).toBeNull()
  } finally {
    releaseScripts()
  }
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(heading).toHaveCSS('transition-duration', '2s')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(heading).toBeVisible()
  await expect(heading).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Skip to East Blue · About' })).toHaveAttribute('href', '#about')
  expect(mediaRequests).toEqual([])
})
