import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { release, tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { bootedIphone, laneProblems, main, required, verify } from '../../scripts/quality/platform-evidence.js'

const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const agent = {
  linux: 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/145.0',
  win32: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) HeadlessChrome/145.0',
  phone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1',
}
const lane = (name: string, platform: string, browser: string, userAgent: string, width: number) => ({
  schema: 1, lane: name, sha, runner: { platform, release: '10.0.26100' },
  browser: { name: browser, version: '145.0.1', userAgent }, page: { width },
})
const set = () => [
  lane('linux-chromium', 'linux', 'chromium', agent.linux, 1366),
  lane('linux-iphone', 'linux', 'webkit', agent.phone, 390),
  lane('windows-chromium', 'win32', 'chromium', agent.win32, 1366),
]
const simulator = (extra: object = {}) => ({
  schema: 1, lane: 'simulator-safari', sha, emulation: false, url: 'http://192.0.2.1:4181/',
  runner: { platform: 'darwin', release: '23.5.0' }, browser: { name: 'Safari', version: '18.10' },
  simulator: { device: 'iPhone 16', udid: 'U-1', state: 'Booted', runtime: 'iOS 18.10' },
  screenshot: { bytes: 10 }, inspection: { by: 'reviewer', observation: 'flag visible' }, ...extra,
})
const sim = (extra: object) => ({ ...simulator().simulator, ...extra })
const entries = (items: object[]) => items.map((data, index) => ({ file: `evidence/${index}.json`, data }))
const tmp = () => mkdtempSync(join(tmpdir(), 'p03-'))
const talk = () => { const out: string[] = []; return { out, say: (line: string) => { out.push(line) } } }
const folder = (items: object[], dir = tmp()) => {
  mkdirSync(join(dir, 'reports/evidence'), { recursive: true })
  items.forEach((item, index) => writeFileSync(join(dir, `reports/evidence/${index}.json`), JSON.stringify(item)))
  return dir
}
const verifyArgs = (mode: string, dir: string) => ['verify', '--require', mode, '--dir', dir, '--sha', sha]

test('P03-1− a platform label without matching runtime evidence is rejected', () => {
  const one = (data: object) => laneProblems(data, sha)
  expect(one(lane('windows-chromium', 'linux', 'chromium', agent.linux, 1366))).toEqual(['windows-chromium: ran on linux, expected win32', 'windows-chromium: user agent does not match the lane'])
  expect(one(lane('linux-iphone', 'linux', 'chromium', agent.linux, 1366))).toEqual(['linux-iphone: browser is chromium, expected webkit', 'linux-iphone: user agent does not match the lane', 'linux-iphone: viewport does not match the lane'])
  expect(one(lane('linux-chromium', 'linux', 'chromium', agent.win32, 1366))).toEqual(['linux-chromium: user agent does not match the lane'])
  expect(one(lane('linux-chromium', 'linux', 'chromium', agent.linux, 390))).toEqual(['linux-chromium: viewport does not match the lane'])
  expect(one({ ...set()[0], page: {} })).toEqual(['linux-chromium: viewport does not match the lane'])
  expect(one(lane('linux-iphone', 'linux', 'webkit', agent.phone, 430))).toEqual([])
  expect(one(lane('darwin-chromium', 'darwin', 'chromium', agent.linux, 1366))).toEqual(['darwin-chromium: unknown lane'])
  const thin = ['linux-chromium: runner release or browser version missing']
  expect(one({ ...set()[0], runner: { platform: 'linux', release: ' ' } })).toEqual(thin)
  expect(one({ ...set()[0], browser: { name: 'chromium', userAgent: agent.linux } })).toEqual(thin)
})

test('P03-1− stale, missing, unreadable or mislabeled evidence leaves the gate red', () => {
  const stale = ['linux-chromium: evidence is not for the checked commit']
  expect(laneProblems({ ...set()[0], sha: 'b'.repeat(40) }, sha)).toEqual(stale)
  for (const junk of ['a'.repeat(39), `${sha}0`, `x${sha}`, `${sha}\n`, 'A'.repeat(40), undefined]) expect(laneProblems({ ...set()[0], sha: junk }, junk as string)).toEqual(stale)
  expect(verify(entries([{ ...set()[0], sha: 'c'.repeat(40) }]), ['linux-chromium', 'linux-iphone'], sha)).toEqual([...stale, 'linux-iphone: required evidence missing'])
  const dir = folder(set().slice(0, 2))
  writeFileSync(join(dir, 'reports/evidence/bad.json'), '{')
  writeFileSync(join(dir, 'reports/other.json'), '{')
  const log = talk()
  expect(main(verifyArgs('pr', dir), log.say)).toBe(1)
  expect(log.out.filter(line => line.startsWith('FAIL '))).toEqual([expect.stringContaining(`FAIL ${join('reports/evidence/bad.json')}:`), 'FAIL windows-chromium: required evidence missing'])
  const refuse = (args: string[], message: RegExp) => { const t = talk(); expect(main(args, t.say), String(message)).toBe(1); expect(t.out.at(-1)).toMatch(message) }
  refuse(verifyArgs('pr', join(dir, 'nowhere')), /ENOENT/)
  refuse(verifyArgs('all', dir), /^FAIL --require must be pr or wave$/)
  refuse(['verify', '--require', 'pr', '--dir', folder(set())], /^FAIL (linux|windows)-\w+: evidence is not for the checked commit$/)
  refuse(['nope'], /^FAIL usage: verify\|simulator$/)
})

test('P03-1− emulation or a missing booted Simulator session cannot close the wave gate', () => {
  expect(verify(entries(set()), required('wave')!, sha)).toEqual(['simulator-safari: required evidence missing'])
  const emulated = { ...lane('simulator-safari', 'linux', 'webkit', agent.phone, 390), emulation: true }
  expect(laneProblems(emulated, sha)).toEqual(['simulator-safari: not Safari on a macOS host', 'simulator-safari: no booted Simulator session', 'simulator-safari: device, runtime or URL missing', 'simulator-safari: screenshot not inspected'])
  const bad = (extra: object, message: string) => expect(laneProblems(simulator(extra), sha)).toEqual([`simulator-safari: ${message}`])
  const host = 'not Safari on a macOS host', booted = 'no booted Simulator session', named = 'device, runtime or URL missing', seen = 'screenshot not inspected'
  bad({ runner: { platform: 'linux', release: '1' } }, host); bad({ browser: { name: 'webkit', version: '18.0' } }, host)
  bad({ emulation: true }, booted); bad({ emulation: undefined }, booted)
  bad({ simulator: sim({ state: 'Shutdown' }) }, booted); bad({ simulator: sim({ udid: '' }) }, booted)
  for (const runtime of ['iOS 18', 'xiOS 18.0', 'iOS 18.0.1', 'iOS .0', 'iOS 18.', undefined]) bad({ simulator: sim({ runtime }) }, named)
  bad({ simulator: sim({ device: '' }) }, named); bad({ url: '' }, named)
  bad({ screenshot: { bytes: 0 } }, seen); bad({ inspection: { by: '', observation: 'seen' } }, seen); bad({ inspection: { by: 'me', observation: ' ' } }, seen)
})

test('P03-1+ the simulator command records only a Simulator that simctl reports booted', () => {
  const listing = { devices: {
    'com.apple.CoreSimulator.SimRuntime.tvOS-18-0': [{ name: 'iPhone 16', udid: 'T', state: 'Booted' }],
    'com.apple.CoreSimulator.SimRuntime.iOS-17-0-beta': [{ name: 'iPhone 16', udid: 'B', state: 'Booted' }],
    'com.apple.CoreSimulator.SimRuntime.iOS-18-10': [{ name: 'iPhone 16', udid: 'U-1', state: 'Shutdown' }, { name: 'iPhone 16', udid: 'U-2', state: 'Booted' }],
  } }
  expect(bootedIphone({ devices: { 'x.SimRuntimeXiOS-18-10': [{ name: 'iPhone 16', udid: 'N', state: 'Booted' }] } }, 'iPhone 16')).toBeUndefined()
  const dir = tmp()
  writeFileSync(join(dir, 'booted.json'), JSON.stringify(listing)); writeFileSync(join(dir, 'shot.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4AWMAAQAABQABNtCI3QAAAABJRU5ErkJggg==', 'base64'))
  const options: Record<string, string> = {
    '--sha': sha, '--booted': join(dir, 'booted.json'), '--device': 'iPhone 16', '--url': 'http://192.0.2.1:4181/',
    '--screenshot': join(dir, 'shot.png'), '--safari-version': '18.4', '--by': 'reviewer', '--observation': 'flag visible', '--out': join(dir, 'reports/evidence'),
  }
  const args = (change: Record<string, string> = {}) => ['simulator', ...Object.entries({ ...options, ...change }).flat()]
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  try {
    expect(main(args(), talk().say)).toBe(0)
    const record = JSON.parse(readFileSync(join(dir, 'reports/evidence/simulator-safari.json'), 'utf8'))
    expect(record).toMatchObject({ lane: 'simulator-safari', sha, emulation: false, url: 'http://192.0.2.1:4181/', runner: { platform: 'darwin', release: release() }, browser: { name: 'Safari', version: '18.4' }, screenshot: { bytes: 67 }, inspection: { by: 'reviewer', observation: 'flag visible' } })
    expect(record.simulator).toEqual({ device: 'iPhone 16', udid: 'U-2', state: 'Booted', runtime: 'iOS 18.10' })
    folder(set(), dir)
    expect(main(verifyArgs('wave', dir), talk().say)).toBe(0)
    for (const [artifact, badContents, message] of [['simulator-booted.txt', '{"devices":{}}', 'Simulator artifacts do not match'], ['simulator-safari.png', '', 'unrecognised content at end of stream']]) {
      const path = join(dir, 'reports/evidence', artifact), good = readFileSync(path)
      writeFileSync(path, badContents || Buffer.alloc(good.length))
      const bad = talk()
      expect(main(verifyArgs('wave', dir), bad.say)).toBe(1)
      expect(bad.out).toContain(`FAIL ${join('reports/evidence/simulator-safari.json')}: ${message}`)
      writeFileSync(path, good)
    }
    const refuse = (args: string[], message: string | RegExp) => { const t = talk(); expect(main(args, t.say)).toBe(1); expect(t.out).toEqual(expect.arrayContaining([expect.stringMatching(message)])) }
    refuse(args({ '--device': 'iPhone 15', '--out': join(dir, 'never') }), /^FAIL simulator-safari: no booted Simulator session/)
    expect(existsSync(join(dir, 'never'))).toBe(false)
    refuse(args({ '--screenshot': join(dir, 'missing.png') }), /ENOENT/)
    refuse(args({ '--sha': 'b'.repeat(40) }), /^FAIL simulator-safari: evidence is not for the checked commit$/)
  } finally { Object.defineProperty(process, 'platform', platform) }
})

test('P03-1− the workflow restricts permissions, pins actions and has no soft failure', () => {
  const text = readFileSync(join(import.meta.dirname, '../../.github/workflows/quality.yml'), 'utf8').replaceAll('\r\n', '\n')
  expect(text).toMatch(/^permissions:\n {2}contents: read\n(?! )/m)
  expect(text).not.toMatch(/pull_request_target|secrets[.]|continue-on-error|:\s*write\b/)
  const actions = text.split('\n').map(line => line.trim()).filter(line => /^(- )?uses:/.test(line))
  expect(actions.every(line => /@[a-f0-9]{40}( #.*)?$/.test(line))).toBe(true)
  expect(text.match(/persist-credentials: false/g)).toHaveLength(actions.filter(line => line.includes('actions/checkout@')).length)
  expect(text.match(/ref: \$\{\{ github.event.pull_request.head.sha \|\| github.sha \}\}/g)).toHaveLength(2)
})

test('P03-1+ the command line entry exits with the verification status and prints each result', async () => {
  const run = async (args: string[]) => {
    vi.resetModules()
    const writes: string[] = []
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(chunk => { writes.push(String(chunk)); return true })
    const argv = process.argv
    process.argv = ['node', 'platform-cli.js', ...args]
    try { await import('../../scripts/quality/platform-cli.js'); return { code: process.exitCode, writes } }
    finally { process.argv = argv; process.exitCode = 0; spy.mockRestore() }
  }
  expect(required('pr')).toEqual(set().map(data => data.lane))
  expect(required('wave')).toEqual([...required('pr')!, 'simulator-safari'])
  const pass = await run(verifyArgs('pr', folder(set())))
  expect(pass.code).toBe(0)
  expect(pass.writes[0]).toBe(`linux-chromium ${JSON.stringify(set()[0].runner)} ${JSON.stringify(set()[0].browser)} ${sha}\n`)
  const fail = await run(verifyArgs('wave', folder(set())))
  expect(fail.code).toBe(1)
  expect(fail.writes.at(-1)).toBe('FAIL simulator-safari: required evidence missing\n')
})
