import { expect, test } from 'vitest'
import * as gates from '../../scripts/quality/gates.js'

const zero = { killed: 0, survived: 0, timeout: 0, noCoverage: 0, ignored: 0, other: 0 }

test('P02-1+ classifies logic, empty diffs, and tool pins', () => {
  for (const [path, changed] of [
    ['src/Shell.tsx', true], ['src/foo.ts', true], ['scripts/render.tsx', true], ['scripts/quality/gates.js', true],
    ['scripts/quality/run.js', true], ['src\\entry.tsx', true], ['tests/tooling/gates.test.ts', false],
    ['src/components/tests/skip.ts', false], ['notes.ts', false], ['src/styles/base.css', false], ['README.md', false],
  ] as const) expect(gates.isChangedLogic(path), path).toBe(changed)
  expect(gates.isMutatedLogic('scripts/quality/gates.js')).toBe(true)
  expect(gates.isMutatedLogic('scripts/quality/run.js')).toBe(false)
  expect(gates.normalize('./src/a.ts')).toBe('src/a.ts')
  expect(gates.normalize('src/./a.ts')).toBe('src/./a.ts')
  expect(gates.emptyChangedReport([])).toBe('N/A\n')
  expect(gates.emptyChangedReport(['README.md'])).toBe('N/A\nREADME.md\n')
  expect(gates.unionChanged([[' src/a.ts ', ''], ['src\\a.ts', 'README.md']])).toEqual(['src/a.ts', 'README.md'])
  expect(gates.commandPlan(['mutate:changed', '--base', 'abc'])).toEqual({ exit: 0, stdout: 'N/A\n' })
  expect(gates.commandPlan(['mutate:changed', '--base', 'abc'], ['README.md', 'scripts/quality/run.js'])).toEqual({
    exit: 0, stdout: 'N/A\nREADME.md\nscripts/quality/run.js\n',
  })
  expect(gates.commandPlan(['mutate:changed', '--base', 'abc'], ['scripts/quality/gates.js'])).toEqual({
    kind: 'mutate', files: ['scripts/quality/gates.js'],
  })
  const assets = [
    ['darwin', 'arm64', 'gitleaks_8.30.1_darwin_arm64.tar.gz'], ['darwin', 'x64', 'gitleaks_8.30.1_darwin_x64.tar.gz'],
    ['linux', 'x64', 'gitleaks_8.30.1_linux_x64.tar.gz'], ['linux', 'arm64', 'gitleaks_8.30.1_linux_arm64.tar.gz'],
    ['win32', 'x64', 'gitleaks_8.30.1_windows_x64.zip'], ['sunos', 'x64', ''], ['linux', 'ppc', ''],
  ] as const
  for (const [platform, arch, asset] of assets) expect(gates.gitleaksAsset(platform, arch, '8.30.1'), platform + arch).toBe(asset)
})

test('P02-1- plans, statuses, and live mutants fail closed', () => {
  expect(gates.commandPlan(['mutate:changed'])).toEqual({ exit: 1, stderr: 'mutate:changed requires --base <sha>\n' })
  expect(gates.commandPlan(['mutate'])).toEqual({ exit: 1, stderr: 'mutate requires --file\n' }); expect(gates.commandPlan(['mutate', '--file', 'a.js'])).toEqual({ kind: 'mutate', files: ['a.js'] })
  expect(gates.commandPlan(['scan'])).toEqual({ exit: 1, stderr: 'scan requires --root\n' }); expect(gates.commandPlan(['scan', '--root', '--file'])).toEqual({ exit: 1, stderr: 'scan requires --root\n' })
  expect(gates.commandPlan(['scan', '--root', 'tmp'])).toEqual({ kind: 'scan', root: 'tmp' }); expect(gates.commandPlan(['security'])).toEqual({ kind: 'security', root: '.' })
  expect(gates.commandPlan(['security', '--root', 'tmp'])).toEqual({ kind: 'security', root: 'tmp' })
  expect(gates.commandPlan(['mutate:core'])).toEqual({ kind: 'mutate', files: ['src/**/*.ts', 'src/**/*.tsx', 'scripts/render.tsx'] })
  expect(gates.commandPlan(['nope'])).toEqual({ exit: 1, stderr: 'unknown command\n' }); expect(gates.commandPlan([])).toEqual({ exit: 1, stderr: 'unknown command\n' })
  expect(gates.flag(['--base'], '--base')).toBeUndefined(); expect(gates.flag(['x', '--base', 'abc'], '--base')).toBe('abc'); expect(gates.flag(['value'], '--missing')).toBeUndefined()
  expect([gates.childStatus(0, null), gates.childStatus(2, null), gates.childStatus(0, 'SIGTERM'), gates.childStatus(null, null)]).toEqual([0, 2, 1, 1])
  expect([gates.mergeStatus([0, 0]), gates.mergeStatus([0, 2]), gates.mergeStatus([])]).toEqual([0, 2, 0])
  const counts = gates.countMutants({ files: { 'a.js': { mutants: [
    { status: 'Killed' }, { status: 'Survived' }, { status: 'Timeout' }, { status: 'NoCoverage' },
    { status: 'Ignored' }, { status: 'Pending' },
  ] } } })
  expect(counts).toEqual({ killed: 1, survived: 1, timeout: 1, noCoverage: 1, ignored: 1, other: 1 })
  const good = { ...zero, killed: 2 }
  const live = { ...zero, killed: 1, survived: 1 }
  expect(gates.mutationOk({ ...zero, killed: 2, ignored: 3 })).toBe(false)
  expect(gates.mutationExit(0, good)).toBe(0); expect(gates.mutationExit(2, live)).toBe(2); expect(gates.mutationExit(0, live)).toBe(1)
  expect(gates.missingReportExit(0)).toBe(1); expect(gates.missingReportExit(2)).toBe(2); expect(gates.missingReportExit(null)).toBe(1)
  expect(gates.checksumMatches('abc', 'abc')).toBe(true); expect(gates.checksumMatches('', '')).toBe(false); expect(gates.checksumMatches('abc', '')).toBe(false); expect(gates.checksumMatches('abc', 'abd')).toBe(false)
  expect(gates.mutationOk(zero)).toBe(false); expect(gates.mutationOk(live)).toBe(false)
  expect(gates.mutationOk({ ...zero, killed: 1, timeout: 1 })).toBe(false); expect(gates.mutationOk({ ...zero, killed: 1, noCoverage: 1 })).toBe(false); expect(gates.mutationOk({ ...zero, killed: 1, other: 1 })).toBe(false)
  expect(gates.mutationScore({ killed: 9, survived: 1, timeout: 0, noCoverage: 0 })).toBe(9 / 10)
  expect(gates.mutationScore({ killed: 1, survived: 0, timeout: 0, noCoverage: 1 })).toBe(1 / 2)
  expect(gates.countMutants({ files: { 'a.js': {} } })).toEqual(zero)
  expect(gates.mutationScore({ killed: 0, survived: 0, timeout: 1, noCoverage: 0 })).toBe(1)
  expect(gates.mutationScore(zero)).toBe(0)
})
