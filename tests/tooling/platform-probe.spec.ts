import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { arch, release } from 'node:os'
import { join } from 'node:path'
import { test } from '@playwright/test'

const dir = process.env.PLATFORM_EVIDENCE_DIR

test('P03-1+ records the runner, browser and commit this project really ran on', async ({ page, browser, browserName }, info) => {
  test.skip(!dir, 'PLATFORM_EVIDENCE_DIR is unset')
  const out = ['chromium', 'iphone'].includes(info.project.name) ? dir! : join(dir!, '..', 'desktop')
  await page.goto('/')
  const seen = await page.evaluate(() => ({ userAgent: navigator.userAgent, width: innerWidth, height: innerHeight, ratio: devicePixelRatio }))
  const lane = `${process.platform === 'win32' ? 'windows' : process.platform}-${info.project.name}`
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const record = {
    schema: 1, lane, sha, runner: { platform: process.platform, arch: arch(), release: release() },
    browser: { name: browserName, version: browser.version(), userAgent: seen.userAgent },
    page: { width: seen.width, height: seen.height, ratio: seen.ratio },
  }
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, `${lane}.json`), JSON.stringify(record, null, 2))
})
