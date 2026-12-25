import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const EXPECTED_SHA256 = '6e918338bbfa87e2affcaee8322e52eabeb4f89d13a4fef69282d5574bbd8fa8'

test('opens résumé preview from Departure with crisp preview, zoom/fit controls, symmetric margins, real PDF download, and zero axe violations', async ({ page, browserName }) => {
  test.slow(browserName === 'webkit', 'Linux WebKit axe + PDF download needs extra headroom on shared runners')
  await page.goto('/')
  const introLink = page.locator('#intro').getByRole('link', { name: 'Résumé (PDF)' })
  const dialog = page.getByRole('dialog', { name: 'Joshua Peguero · Résumé' })
  await expect(introLink).toHaveAttribute('aria-haspopup', 'dialog')

  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('resume-preview-p1')))).toBe(false)
  await introLink.click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Page 1 of 1')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Close résumé preview' })).toBeFocused()

  const previewImg = dialog.getByRole('img', { name: 'Preview of Joshua Peguero’s résumé' })
  await expect(previewImg).toBeVisible()
  await expect.poll(() => previewImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0)

  // Symmetric left/right margins on both the modal dialog and centered résumé sheet (within 2px tolerance)
  const symmetry = await page.evaluate(() => {
    const dlg = document.getElementById('resume-preview-dialog')!.getBoundingClientRect()
    const stage = document.querySelector('.resume-preview-viewport')!.getBoundingClientRect()
    const sheet = document.querySelector('.resume-preview-sheet')!.getBoundingClientRect()
    return {
      modalLeft: dlg.left,
      modalRight: window.innerWidth - dlg.right,
      sheetLeft: sheet.left - stage.left,
      sheetRight: stage.right - sheet.right,
      sheetWidth: sheet.width,
    }
  })
  expect(Math.abs(symmetry.modalLeft - symmetry.modalRight)).toBeLessThanOrEqual(2)
  expect(Math.abs(symmetry.sheetLeft - symmetry.sheetRight)).toBeLessThanOrEqual(2)

  // Accessibility check while modal is open (including WCAG color-contrast)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  // Zoom controls visually change sheet size and reset cleanly
  const zoomIn = dialog.getByRole('button', { name: 'Zoom in' })
  const zoomOut = dialog.getByRole('button', { name: 'Zoom out' })
  const zoomReset = dialog.getByRole('button', { name: /Reset zoom/ })
  const sheet = dialog.locator('.resume-preview-sheet')

  const fitWidthPx = (await sheet.boundingBox())!.width
  await zoomIn.click()
  await zoomIn.click()
  await expect(zoomReset).toHaveText('150%')
  const zoomedWidthPx = (await sheet.boundingBox())!.width
  expect(zoomedWidthPx).toBeGreaterThan(fitWidthPx * 1.35)

  await zoomReset.click()
  await expect(zoomReset).toHaveText('100%')
  const resetWidthPx = (await sheet.boundingBox())!.width
  expect(Math.abs(resetWidthPx - fitWidthPx)).toBeLessThanOrEqual(2)

  await zoomOut.click()
  await expect(zoomReset).toHaveText('75%')
  const smallerWidthPx = (await sheet.boundingBox())!.width
  expect(smallerWidthPx).toBeLessThan(fitWidthPx * 0.85)

  // Fit mode toggle switches between Fit width and Fit page and visually changes sheet width
  const fitToggle = dialog.getByRole('button', { name: 'Fit width' })
  await fitToggle.click()
  await expect(dialog.getByRole('button', { name: 'Fit page' })).toBeVisible()
  await expect(zoomReset).toHaveText('100%')
  const widthModePx = (await sheet.boundingBox())!.width
  expect(widthModePx).toBeGreaterThan(fitWidthPx)

  await dialog.getByRole('button', { name: 'Fit page' }).click()
  await expect(dialog.getByRole('button', { name: 'Fit width' })).toBeVisible()
  expect(Math.abs((await sheet.boundingBox())!.width - fitWidthPx)).toBeLessThanOrEqual(2)

  // Real PDF download matches authoritative file and SHA-256
  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('link', { name: 'Download PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('Joshua-Peguero-Resume.pdf')
  const downloadPath = await download.path()
  expect(downloadPath).toBeTruthy()
  const bytes = await readFile(downloadPath!)
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(EXPECTED_SHA256)

  // Escape closes and restores focus to Departure trigger
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(introLink).toBeFocused()
})

test('opens résumé preview from Raftel and closes via backdrop click restoring focus', async ({ page }) => {
  // Navigate to Raftel (#contact) and open from Raftel résumé link, then close via backdrop click
  await page.goto('/#contact')
  if (await page.evaluate(() => matchMedia('(max-width: 48rem)').matches)) {
    await expect(page.locator('html')).toHaveAttribute('data-voyage-mobile', 'true')
  } else {
    await expect(page.locator('main')).toHaveAttribute('data-voyage-island', 'contact')
  }
  const dialog = page.getByRole('dialog', { name: 'Joshua Peguero · Résumé' })
  const previewImg = dialog.getByRole('img', { name: 'Preview of Joshua Peguero’s résumé' })
  const contactLink = page.locator('#contact').getByRole('link', { name: 'Résumé (PDF)' })
  await expect(contactLink).toHaveAttribute('aria-haspopup', 'dialog')
  await contactLink.click()
  await expect(dialog).toBeVisible()
  await expect(previewImg).toBeVisible()

  await page.locator('.resume-preview-backdrop').click({ position: { x: 4, y: 4 } })
  await expect(dialog).toBeHidden()
  await expect(contactLink).toBeFocused()
})

test('mobile viewports (390x844 and 320x800) keep symmetric margins with zero horizontal overflow', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 800 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    const introLink = page.locator('#intro').getByRole('link', { name: 'Résumé (PDF)' })
    const dialog = page.getByRole('dialog', { name: 'Joshua Peguero · Résumé' })
    await expect(introLink).toHaveAttribute('aria-haspopup', 'dialog')
    expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('resume-preview-p1')))).toBe(false)
    await introLink.click()
    await expect(dialog).toBeVisible()

    const previewImg = dialog.getByRole('img', { name: 'Preview of Joshua Peguero’s résumé' })
    await expect.poll(() => previewImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0)

    const metrics = await page.evaluate(() => {
      const dlg = document.getElementById('resume-preview-dialog')!.getBoundingClientRect()
      const stage = document.querySelector('.resume-preview-viewport')!.getBoundingClientRect()
      const sheet = document.querySelector('.resume-preview-sheet')!.getBoundingClientRect()
      return {
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
        modalLeft: dlg.left,
        modalRight: window.innerWidth - dlg.right,
        sheetLeft: sheet.left - stage.left,
        sheetRight: stage.right - sheet.right,
        dialogFits: dlg.left >= 0 && dlg.right <= window.innerWidth + 1,
      }
    })
    expect(metrics.docOverflow).toBeLessThanOrEqual(0)
    expect(metrics.dialogFits).toBe(true)
    expect(Math.abs(metrics.modalLeft - metrics.modalRight)).toBeLessThanOrEqual(2)
    expect(Math.abs(metrics.sheetLeft - metrics.sheetRight)).toBeLessThanOrEqual(2)

    await dialog.getByRole('button', { name: 'Close résumé preview' }).click()
    await expect(dialog).toBeHidden()
  }
})
