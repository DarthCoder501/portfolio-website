import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as gates from './gates.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const GITLEAKS_VERSION = '8.30.1'
const MUTATION_REPORT = 'reports/mutation/stryker.json'
const SEMGREP_VERSION = '1.188.0'
const CHECKSUMS = {
  'gitleaks_8.30.1_darwin_arm64.tar.gz': 'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5',
  'gitleaks_8.30.1_linux_x64.tar.gz': '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
  'gitleaks_8.30.1_windows_x64.zip': 'd29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e',
}
const note = message => { process.stderr.write(message.endsWith('\n') ? message : `${message}\n`); return '' }
const reports = name => mkdirSync(join(root, 'reports', name), { recursive: true })
function finish(result, label) {
  if (result.stderr) process.stderr.write(result.stderr)
  const code = gates.childStatus(result.status, result.signal)
  process.stdout.write(`${label} exit ${code}\n`)
  return code
}
function gitPaths(base, cwd) {
  const effectiveBase = /^0+$/.test(base) ? 'HEAD' : base
  const groups = []
  for (const args of [
    ['diff', '--name-only', '--diff-filter=ACMR', `${effectiveBase}...HEAD`],
    ['diff', '--name-only', '--diff-filter=ACMR', 'HEAD'],
    ['ls-files', '--others', '--exclude-standard'],
  ]) {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
    if (result.status !== 0) return { error: result.stderr || 'git failed\n' }
    groups.push(result.stdout.split('\n'))
  }
  return { paths: gates.unionChanged(groups) }
}
function changedFor(argv) {
  if (argv[0] !== 'mutate:changed') return []
  const base = gates.flag(argv.slice(1), '--base')
  if (!base) return []
  const listed = gitPaths(base, gates.flag(argv.slice(1), '--cwd') ?? root)
  if (listed.error) { process.stderr.write(listed.error); process.exit(1) }
  return listed.paths
}
function audit() {
  reports('security')
  const result = spawnSync('npm', ['audit', '--audit-level=low', '--json'], {
    cwd: root, encoding: 'utf8', shell: process.platform === 'win32',
  })
  writeFileSync(join(root, 'reports/security/npm-audit.json'), result.stdout || '')
  return finish(result, 'npm-audit')
}
async function ensureGitleaks() {
  const asset = gates.gitleaksAsset(process.platform, process.arch, GITLEAKS_VERSION)
  const expected = CHECKSUMS[asset]
  const dir = join(root, 'test-results/tools/gitleaks', GITLEAKS_VERSION)
  const bin = join(dir, process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks')
  if (!asset || !expected) return note(`gitleaks unsupported on ${process.platform}/${process.arch}`)
  if (existsSync(bin)) return bin
  mkdirSync(dir, { recursive: true })
  const response = await fetch(`https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/${asset}`)
  if (!response.ok) return note(`gitleaks download failed: ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!gates.checksumMatches(createHash('sha256').update(bytes).digest('hex'), expected)) return note('gitleaks checksum mismatch')
  const archive = join(dir, asset)
  writeFileSync(archive, bytes)
  const extracted = spawnSync('tar', [asset.endsWith('.zip') ? '-xf' : '-xzf', archive, '-C', dir], { encoding: 'utf8' })
  if (extracted.status !== 0 || !existsSync(bin)) return note(extracted.stderr || 'gitleaks extract failed')
  if (process.platform !== 'win32') chmodSync(bin, 0o755)
  return bin
}
async function gitleaks(source) {
  const bin = await ensureGitleaks()
  if (!bin) return 1
  reports('security')
  return finish(spawnSync(bin, [
    'detect', '--no-git', '--no-banner', '--redact', '--source', source,
    '--config', join(root, 'scripts/quality/gitleaks.toml'),
    '--report-format', 'json', '--report-path', join(root, 'reports/security/gitleaks.json'),
  ], { cwd: root, encoding: 'utf8' }), 'gitleaks')
}
async function semgrep(source) {
  const bin = join(root, 'test-results/tools/semgrep', process.platform === 'win32' ? 'Scripts/semgrep.exe' : 'bin/semgrep')
  if (!existsSync(bin)) {
    const venv = join(root, 'test-results/tools/semgrep')
    const py = spawnSync('python3', ['-m', 'venv', venv], { encoding: 'utf8' })
    if (py.status !== 0) return note(py.stderr || 'python3 venv failed') || 1
    const pip = join(venv, process.platform === 'win32' ? 'Scripts/pip.exe' : 'bin/pip')
    const installed = spawnSync(pip, ['install', '--disable-pip-version-check', `semgrep==${SEMGREP_VERSION}`], { encoding: 'utf8' })
    if (installed.status !== 0 || !existsSync(bin)) return note(installed.stderr || installed.stdout || 'semgrep install failed') || 1
  }
  reports('security')
  return finish(spawnSync(bin, [
    'scan', '--metrics=off', '--error', '--no-git-ignore', '--config', 'p/typescript', '--config', 'p/react',
    '--config', join(root, 'scripts/quality/semgrep.yml'), '--exclude', 'node_modules', '--exclude', 'dist',
    '--exclude', 'test-results/tools', '--exclude', 'reports', '--exclude', '.stryker-tmp', '--exclude', 'test-results',
    '--json', '--output', join(root, 'reports/security/semgrep.json'), source,
  ], { cwd: root, encoding: 'utf8' }), 'semgrep')
}
function mutate(files, incremental) {
  reports('mutation')
  rmSync(join(root, MUTATION_REPORT), { force: true })
  const result = spawnSync(process.execPath, [
    join(root, 'node_modules/@stryker-mutator/core/bin/stryker.js'), 'run', '--mutate', files.join(','),
    ...(incremental ? ['--incremental'] : []),
  ], { cwd: root, encoding: 'utf8' })
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
  let counts
  try { counts = gates.countMutants(JSON.parse(readFileSync(join(root, MUTATION_REPORT), 'utf8'))) }
  catch (error) { note(String(error)); return gates.missingReportExit(gates.childStatus(result.status, result.signal)) }
  const code = gates.childStatus(result.status, result.signal)
  process.stdout.write(`killed=${counts.killed} survived=${counts.survived} timeout=${counts.timeout} noCoverage=${counts.noCoverage} ignored=${counts.ignored} other=${counts.other} score=${gates.mutationScore(counts)}\n`)
  return gates.mutationExit(code, counts)
}
async function main() {
  const argv = process.argv.slice(2)
  const plan = gates.commandPlan(argv, changedFor(argv))
  if (plan.exit !== undefined) {
    if (plan.stdout) process.stdout.write(plan.stdout)
    if (plan.stderr) process.stderr.write(plan.stderr)
    process.exit(plan.exit)
  }
  const codes = []
  if (plan.kind === 'security') codes.push(audit(), await gitleaks(plan.root), await semgrep(plan.root))
  else if (plan.kind === 'scan') codes.push(await gitleaks(plan.root))
  else if (plan.kind === 'mutate') codes.push(mutate(plan.files, argv[0] === 'mutate:changed'))
  else process.exit(1)
  process.exit(gates.mergeStatus(codes))
}
main().catch(error => { process.stderr.write(`${error}\n`); process.exit(1) })
