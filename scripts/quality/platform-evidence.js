import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { release } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { flag } from './gates.js'

export function lanes() {
  return {
    'linux-chromium': { platform: 'linux', browser: 'chromium', agent: 'Linux', phone: false },
    'linux-iphone': { platform: 'linux', browser: 'webkit', agent: 'iPhone OS', phone: true },
    'windows-chromium': { platform: 'win32', browser: 'chromium', agent: 'Windows NT', phone: false },
  }
}
export function required(mode) {
  const names = Object.keys(lanes())
  return { pr: names, wave: [...names, 'simulator-safari'] }[mode]
}
/** @param {(file: string, args: readonly string[], options: { encoding: 'utf8' }) => string} [run] */
export function listBooted(run = execFileSync) {
  return JSON.parse(run('xcrun', ['simctl', 'list', 'devices', 'booted', '--json'], { encoding: 'utf8' }))
}
let bound
export function simulatorApi() {
  bound ??= { listBooted }
  return bound
}
function filled(value) {
  return typeof value === 'string' && value.trim() !== ''
}
function screenshotInfo(path) {
  const png = readFileSync(path)
  const { width, height } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle').PNG.sync.read(png)
  return { bytes: png.length, width, height }
}
function usable(shot) {
  return Boolean(shot) && shot.bytes > 0 && shot.width >= 320 && shot.height >= 480
}

export function laneProblems(data, sha) {
  const { lane, runner = {}, browser = {}, page = {}, simulator = {}, screenshot = {}, inspection = {} } = data
  const spec = lanes()[lane], out = []
  const need = (ok, message) => { if (!ok) out.push(`${lane}: ${message}`) }
  need(/^[0-9a-f]{40}$/.test(sha) && data.sha === sha, 'evidence is not for the checked commit')
  need(filled(runner.release) && filled(browser.version), 'runner release or browser version missing')
  if (lane === 'simulator-safari') {
    need(runner.platform === 'darwin' && browser.name === 'Safari', 'not Safari on a macOS host')
    need(data.emulation === false && simulator.state === 'Booted' && filled(simulator.udid), 'no booted Simulator session')
    need(/^iOS \d+[.]\d+$/.test(simulator.runtime) && filled(simulator.device) && filled(data.url), 'device, runtime or URL missing')
    need(usable(screenshot) && filled(inspection.by) && filled(inspection.observation), 'screenshot not inspected')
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
  return readdirSync(dir, { recursive: true }).filter(name => name.endsWith('.json') && dirname(name).split(sep).includes('evidence')).map(file => {
    try {
      const data = JSON.parse(readFileSync(join(dir, file)))
      if (data.lane === 'simulator-safari') {
        const artifacts = join(dir, dirname(file))
        const listed = bootedIphone(JSON.parse(readFileSync(join(artifacts, 'simulator-booted.txt'))), data.simulator.device)
        const shot = screenshotInfo(join(artifacts, 'simulator-safari.png'))
        const live = process.platform === 'darwin' ? bootedIphone(simulatorApi().listBooted(), data.simulator.device) : data.simulator
        if (!usable(shot) || !isDeepStrictEqual(shot, data.screenshot) || !isDeepStrictEqual(listed, data.simulator) || !isDeepStrictEqual(live, data.simulator)) {
          throw new Error('Simulator artifacts do not match')
        }
      }
      return { file, data }
    } catch (error) { return { file, error: error.message } }
  })
}

export function main(argv, say) {
  const [cmd, ...rest] = argv, sha = flag(rest, '--sha')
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
      const listingPath = flag(rest, '--booted'), device = flag(rest, '--device'), out = flag(rest, '--out'), shotPath = flag(rest, '--screenshot')
      const live = bootedIphone(simulatorApi().listBooted(), device)
      const listed = bootedIphone(JSON.parse(readFileSync(listingPath)), device)
      if (!live || !isDeepStrictEqual(live, listed)) return finish(['simulator-safari: booted listing is not live simctl output'])
      const shot = screenshotInfo(shotPath)
      const record = {
        schema: 1, lane: 'simulator-safari', sha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
        emulation: false, simulator: live, url: flag(rest, '--url'), runner: { platform: process.platform, release: release() },
        browser: { name: 'Safari', version: flag(rest, '--safari-version') }, screenshot: shot,
        inspection: { by: flag(rest, '--by'), observation: flag(rest, '--observation') },
      }
      const problems = laneProblems(record, sha)
      if (!problems.length) {
        mkdirSync(out, { recursive: true })
        copyFileSync(listingPath, join(out, 'simulator-booted.txt'))
        copyFileSync(shotPath, join(out, 'simulator-safari.png'))
        writeFileSync(join(out, 'simulator-safari.json'), JSON.stringify(record, null, 2))
      }
      return finish(problems)
    }
  } catch (error) { return finish([error.message]) }
  return finish(['usage: verify|simulator'])
}
