import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { arch, release } from 'node:os'
import { join } from 'node:path'
import { test } from '@playwright/test'

const dir = process.env.PLATFORM_EVIDENCE_DIR

test('P03-1+ records the runner, browser and commit this project really ran on', async ({ page, browser, browserName }, info) => {
  test.skip(!dir || !['chromium', 'iphone'].includes(info.project.name), 'No required evidence for this project')
  await page.goto('/')
  const seen = await page.evaluate(() => ({ userAgent: navigator.userAgent, width: innerWidth, ratio: devicePixelRatio }))
  const lane = `${process.platform === 'win32' ? 'windows' : process.platform}-${info.project.name}`
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const record = {
    schema: 1, lane, sha, runner: { platform: process.platform, arch: arch(), release: release() },
    browser: { name: browserName, version: browser.version(), userAgent: seen.userAgent },
    page: { width: seen.width, ratio: seen.ratio },
  }
  mkdirSync(dir!, { recursive: true })
  writeFileSync(join(dir!, `${lane}.json`), JSON.stringify(record, null, 2))
})
