import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const node = process.execPath
const report = join(root, 'reports/mutation/stryker.json')
const show = (result: { stdout?: string | null, stderr?: string | null }) => `${result.stdout ?? ''}${result.stderr ?? ''}`
function run(args: string[], timeout = 60000) {
  return spawnSync(node, [join(root, 'scripts/quality/run.js'), ...args], {
    cwd: root, encoding: 'utf8', timeout, env: { ...process.env, NO_COLOR: '1' },
  })
}

test('P02-1+ a killed conditional names the fixture in the report', () => {
  rmSync(report, { force: true })
  const result = run(['mutate', '--file', 'tests/tooling/fixtures/good/branch.js'], 180000)
  const body = readFileSync(report, 'utf8')
  expect(result.status, show(result)).toBe(0)
  expect(body).toContain('"status":"Killed"')
  expect(body).toContain('tests/tooling/fixtures/good/branch.js')
  expect(body).not.toContain('"dist/')
}, 180000)

test('P02-1- a failing assertion, zero tests, a live mutant, and an invalid type turn gates red', () => {
  const vitestBin = join(root, 'node_modules/vitest/vitest.mjs')
  const writeConfig = (dir: string, include: string) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'vitest.config.ts'), `import { defineConfig } from 'vitest/config'\nexport default defineConfig({ root: ${JSON.stringify(root)}, test: { include: ${JSON.stringify([include])}, passWithNoTests: false } })\n`)
  }
  const failDir = join(root, 'test-results/fail')
  writeConfig(failDir, 'test-results/fail/fail.test.ts')
  writeFileSync(join(failDir, 'fail.test.ts'), "import { expect, test } from 'vitest'\ntest('P02-1- failing assertion', () => { expect(1).toBe(2) })\n")
  const failed = spawnSync(node, [vitestBin, 'run', '--config', join(failDir, 'vitest.config.ts')], { cwd: root, encoding: 'utf8' })
  expect(failed.status, show(failed)).not.toBe(0)
  const noneDir = join(root, 'test-results/none')
  writeConfig(noneDir, 'test-results/none/**/*.test.ts')
  const empty = spawnSync(node, [vitestBin, 'run', '--config', join(noneDir, 'vitest.config.ts')], { cwd: root, encoding: 'utf8' })
  expect(empty.status, show(empty)).not.toBe(0)
  expect(show(empty)).toMatch(/no test files/i)
  rmSync(report, { force: true })
  const lived = run(['mutate', '--file', 'tests/tooling/fixtures/weak/branch.js'], 180000)
  expect(lived.status, show(lived)).not.toBe(0)
  expect(readFileSync(report, 'utf8')).toContain('"status":"Survived"')
  const tsc = join(root, 'node_modules/typescript/bin/tsc')
  const typecheck = () => spawnSync(node, [tsc, '--noEmit', '--pretty', 'false'], { cwd: root, encoding: 'utf8' })
  expect(typecheck().status, 'clean typecheck').toBe(0)
  const invalid = join(root, 'scripts/quality/invalid.ts')
  writeFileSync(invalid, 'export const name: string = 42\n')
  try {
    const bad = typecheck()
    expect(bad.status, show(bad)).toBe(2)
    expect(show(bad)).toMatch(/invalid\.ts/)
  } finally { rmSync(invalid, { force: true }) }
}, 180000)

test('P02-1- scanner marker and empty changed logic keep the wrapper honest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'p02-scan-'))
  writeFileSync(join(dir, 'note.txt'), `token ${'quality-scan-canary:'}${'deadbeef'}\n`)
  const leaked = run(['scan', '--root', dir])
  expect(leaked.status, show(leaked)).not.toBe(0)
  writeFileSync(join(dir, 'note.txt'), 'hello\n')
  const clean = run(['scan', '--root', dir])
  expect(clean.status, show(clean)).toBe(0)
  const repo = mkdtempSync(join(tmpdir(), 'p02-git-'))
  const git = (args: string[]) => {
    const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
    expect(result.status, result.stderr).toBe(0)
    return result.stdout
  }
  git(['init'])
  writeFileSync(join(repo, 'README.md'), 'a\n')
  git(['add', 'README.md'])
  git(['-c', 'user.email=p02@example.com', '-c', 'user.name=p02', 'commit', '-m', 'base'])
  const base = git(['rev-parse', 'HEAD']).trim()
  writeFileSync(join(repo, 'README.md'), 'b\n')
  git(['add', 'README.md'])
  git(['-c', 'user.email=p02@example.com', '-c', 'user.name=p02', 'commit', '-m', 'next'])
  const empty = run(['mutate:changed', '--base', base, '--cwd', repo])
  expect(empty.status, show(empty)).toBe(0)
  expect(empty.stdout).toBe('N/A\nREADME.md\n'); expect(run(['mutate:changed']).status).not.toBe(0)
  rmSync(repo, { recursive: true, force: true })
})
