import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { release } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { flag } from './gates.js'

export const lanes = () => ({
  'linux-chromium': { platform: 'linux', browser: 'chromium', agent: 'Linux', phone: false },
  'linux-iphone': { platform: 'linux', browser: 'webkit', agent: 'iPhone OS', phone: true },
  'windows-chromium': { platform: 'win32', browser: 'chromium', agent: 'Windows NT', phone: false },
})
export const required = mode => ({ pr: Object.keys(lanes()), wave: [...Object.keys(lanes()), 'simulator-safari'] })[mode]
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
  const seen = new Set()
  const out = []
  for (const { file, data, error } of entries) {
    if (error) { out.push(`${file}: ${error}`); continue }
    seen.add(data.lane)
    out.push(...laneProblems(data, sha))
  }
  for (const lane of wanted) if (!seen.has(lane)) out.push(`${lane}: required evidence missing`)
  return out
}

export function bootedIphone(listing, name) {
  for (const [id, devices] of Object.entries(listing.devices ?? {})) {
    const version = /SimRuntime[.]iOS-(\d+)-(\d+)$/.exec(id)
    const found = version && devices.find(device => device.name === name && device.state === 'Booted')
    if (found) return { device: name, udid: found.udid, state: found.state, runtime: `iOS ${version[1]}.${version[2]}` }
  }
  return undefined
}

function readEntries(dir) {
  const entries = []
  for (const file of readdirSync(dir, { recursive: true }).filter(name => name.endsWith('.json') && dirname(name).split(sep).includes('evidence'))) {
    try { entries.push({ file, data: JSON.parse(readFileSync(join(dir, file))) }) }
    catch { entries.push({ file, error: 'unreadable evidence' }) }
  }
  return entries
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
      const simulator = bootedIphone(JSON.parse(readFileSync(flag(rest, '--booted'))), flag(rest, '--device'))
      const record = {
        schema: 1, lane: 'simulator-safari', sha, emulation: false, simulator, url: flag(rest, '--url'),
        runner: { platform: process.platform, release: release() }, browser: { name: 'Safari', version: flag(rest, '--safari-version') },
        screenshot: { path: flag(rest, '--screenshot'), bytes: statSync(flag(rest, '--screenshot')).size },
        inspection: { by: flag(rest, '--by'), observation: flag(rest, '--observation') },
      }
      const problems = laneProblems(record, sha)
      if (!problems.length) {
        mkdirSync(flag(rest, '--out'), { recursive: true })
        writeFileSync(join(flag(rest, '--out'), 'simulator-safari.json'), JSON.stringify(record, null, 2))
      }
      return finish(problems)
    }
  } catch (error) { return finish([error.message]) }
  return finish(['usage: verify|simulator'])
}
