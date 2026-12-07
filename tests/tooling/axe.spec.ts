import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('P02-1+ axe finds no violations on a named document', async ({ page }) => {
  await page.setContent('<!doctype html><html lang="en"><head><title>Portfolio</title></head><body><main><h1>Portfolio</h1></main></body></html>')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
