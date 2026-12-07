import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { release } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { flag } from './gates.js'

export const lanes = () => ({
  'linux-chromium': { platform: 'linux', browser: 'chromium', agent: 'Linux', phone: false },
  'linux-iphone': { platform: 'linux', browser: 'webkit', agent: 'iPhone OS', phone: true },
  'windows-chromium': { platform: 'win32', browser: 'chromium', agent: 'Windows NT', phone: false },
})
export const required = mode => ({ pr: Object.keys(lanes()), wave: [...Object.keys(lanes()), 'simulator-safari'] })[mode]
// Load the PNG decoder only for wave evidence. The PR aggregator needs no npm install.
function screenshotBytes(path) {
  const png = readFileSync(path)
  createRequire(import.meta.url)('playwright-core/lib/utilsBundle').PNG.sync.read(png)
  return png.length
}
const filled = value => typeof value === 'string' && value.trim() !== ''

export function laneProblems(data, sha) {
  const { lane, runner = {}, browser = {}, page = {}, simulator = {}, screenshot = {}, inspection = {} } = data
  const spec = lanes()[lane]
  const out = []
  const need = (ok, message) => { if (!ok) out.push(`${lane}: ${message}`) }
  need(/^[0-9a-f]{40}$/.test(sha) && data.sha === sha, 'evidence is not for the checked commit')
  need(filled(runner.release) && filled(browser.version), 'runner release or browser version missing')
  if (lane === 'simulator-safari') {
    need(runner.platform === 'darwin' && browser.name === 'Safari', 'not Safari on a macOS host')
    need(data.emulation === false && simulator.state === 'Booted' && filled(simulator.udid), 'no booted Simulator session')
    need(/^iOS \d+[.]\d+$/.test(simulator.runtime) && filled(simulator.device) && filled(data.url), 'device, runtime or URL missing')
    need(screenshot.bytes > 0 && filled(inspection.by) && filled(inspection.observation), 'screenshot not inspected')
  } else if (spec) {
    need(runner.platform === spec.platform, `ran on ${runner.platform}, expected ${spec.platform}`)
    need(browser.name === spec.browser, `browser is ${browser.name}, expected ${spec.browser}`)
    need(String(browser.userAgent).includes(spec.agent), 'user agent does not match the lane')
    need(Number.isFinite(page.width) && (page.width <= 430) === spec.phone, 'viewport does not match the lane')
  } else need(false, 'unknown lane')
  return out
}

export function verify(entries, wanted, sha) {
  const found = entries.map(({ data }) => data?.lane)
  const problems = entries.flatMap(({ file, data, error }) => error ? [`${file}: ${error}`] : laneProblems(data, sha))
  return problems.concat(wanted.filter(lane => !found.includes(lane)).map(lane => `${lane}: required evidence missing`))
}

export function bootedIphone(listing, name) {
  for (const [id, devices] of Object.entries(listing.devices ?? {})) {
    const version = /SimRuntime[.]iOS-(\d+)-(\d+)$/.exec(id)
    const found = version && devices.find(device => device.name === name && device.state === 'Booted')
    if (found) return { device: name, udid: found.udid, state: found.state, runtime: `iOS ${version[1]}.${version[2]}` }
  }
}

function readEntries(dir) {
  const files = readdirSync(dir, { recursive: true }).filter(name => name.endsWith('.json') && dirname(name).split(sep).includes('evidence'))
  return files.map(file => {
    try {
      const data = JSON.parse(readFileSync(join(dir, file)))
      if (data.lane === 'simulator-safari') {
        const artifacts = join(dir, dirname(file))
        const listing = JSON.parse(readFileSync(join(artifacts, 'simulator-booted.txt')))
        if (!isDeepStrictEqual(bootedIphone(listing, data.simulator.device), data.simulator)
          || screenshotBytes(join(artifacts, 'simulator-safari.png')) !== data.screenshot.bytes) {
          throw new Error('Simulator artifacts do not match')
        }
      }
      return { file, data }
    } catch (error) { return { file, error: error.message } }
  })
}

export function main(argv, say) {
  const [cmd, ...rest] = argv
  const sha = flag(rest, '--sha')
  const finish = problems => { problems.forEach(line => say(`FAIL ${line}`)); return problems.length ? 1 : 0 }
  try {
    if (cmd === 'verify') {
      const wanted = required(flag(rest, '--require'))
      if (!wanted) return finish(['--require must be pr or wave'])
      const entries = readEntries(flag(rest, '--dir'))
      for (const { data } of entries) if (data) say(`${data.lane} ${JSON.stringify(data.runner)} ${JSON.stringify(data.browser)} ${data.sha}`)
      return finish(verify(entries, wanted, sha))
    }
    if (cmd === 'simulator') {
      const listing = flag(rest, '--booted'), screenshot = flag(rest, '--screenshot'), out = flag(rest, '--out')
      const simulator = bootedIphone(JSON.parse(readFileSync(listing)), flag(rest, '--device'))
      const checkout = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
      const record = {
        schema: 1, lane: 'simulator-safari', sha: checkout, emulation: false, simulator, url: flag(rest, '--url'),
        runner: { platform: process.platform, release: release() }, browser: { name: 'Safari', version: flag(rest, '--safari-version') },
        screenshot: { bytes: screenshotBytes(screenshot) },
        inspection: { by: flag(rest, '--by'), observation: flag(rest, '--observation') },
      }
      const problems = laneProblems(record, sha)
      if (!problems.length) {
        mkdirSync(out, { recursive: true })
        copyFileSync(listing, join(out, 'simulator-booted.txt'))
        copyFileSync(screenshot, join(out, 'simulator-safari.png'))
        writeFileSync(join(out, 'simulator-safari.json'), JSON.stringify(record, null, 2))
      }
      return finish(problems)
    }
  } catch (error) { return finish([error.message]) }
  return finish(['usage: verify|simulator'])
}
