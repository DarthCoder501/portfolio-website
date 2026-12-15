export function normalize(path) {
  return path.replaceAll('\\', '/').replace(/^\.\//, '')
}
export function isChangedLogic(path) {
  const file = normalize(path)
  if (!file.endsWith('.js') && !file.endsWith('.ts') && !file.endsWith('.tsx')) return false
  if (file.includes('/tests/')) return false
  return file.startsWith('src/') || file.startsWith('scripts/')
}
export function isMutatedLogic(path) {
  return isChangedLogic(path) && normalize(path) !== 'scripts/quality/run.js'
}
export function unionChanged(groups) {
  const seen = new Set()
  const out = []
  for (const group of groups) for (const entry of group) {
    const path = normalize(entry.trim())
    if (!path || seen.has(path)) continue
    seen.add(path)
    out.push(path)
  }
  return out
}
export function emptyChangedReport(paths) {
  return ['N/A', ...paths, ''].join('\n')
}
export function childStatus(code, signal) {
  if (signal) return 1
  if (typeof code !== 'number') return 1
  return code
}
export function mergeStatus(codes) {
  for (const code of codes) if (code !== 0) return code
  return 0
}
export function flag(argv, name) {
  const index = argv.indexOf(name)
  if (index === -1 || index + 1 >= argv.length) return undefined
  const value = argv[index + 1]
  return value.startsWith('--') ? undefined : value
}
export function gitleaksAsset(platform, arch, version) {
  const os = platform === 'win32' ? 'windows' : platform === 'darwin' ? 'darwin' : platform === 'linux' ? 'linux' : ''
  const cpu = arch === 'arm64' ? 'arm64' : arch === 'x64' ? 'x64' : ''
  if (!os || !cpu) return ''
  return `gitleaks_${version}_${os}_${cpu}.${platform === 'win32' ? 'zip' : 'tar.gz'}`
}
export function countMutants(report) {
  const status = { Killed: 'killed', Survived: 'survived', Timeout: 'timeout', NoCoverage: 'noCoverage', Ignored: 'ignored' }
  const counts = { killed: 0, survived: 0, timeout: 0, noCoverage: 0, ignored: 0, other: 0 }
  for (const file of Object.values(report.files ?? {})) {
    for (const mutant of file.mutants ?? []) counts[status[mutant.status] ?? 'other'] += 1
  }
  return counts
}
export function mutationOk(counts) {
  return counts.killed > 0 && counts.survived === 0 && counts.timeout === 0 && counts.noCoverage === 0 && counts.ignored === 0 && counts.other === 0
}
export function mutationExit(code, counts) {
  return code !== 0 ? code : mutationOk(counts) ? 0 : 1
}
export function missingReportExit(code) { return code ? code : 1 }
export function checksumMatches(actual, expected) {
  return actual === expected && expected !== ''
}
export function mutationScore(counts) {
  const denom = counts.killed + counts.survived + counts.timeout + counts.noCoverage
  return denom === 0 ? 0 : (counts.killed + counts.timeout) / denom
}
export function commandPlan(argv, changed = []) {
  const [cmd, ...rest] = argv
  if (cmd === 'security') return { kind: 'security', root: flag(rest, '--root') ?? '.' }
  if (cmd === 'scan') {
    const scanRoot = flag(rest, '--root')
    return scanRoot ? { kind: 'scan', root: scanRoot } : { exit: 1, stderr: 'scan requires --root\n' }
  }
  if (cmd === 'mutate') {
    const file = flag(rest, '--file')
    return file ? { kind: 'mutate', files: [file] } : { exit: 1, stderr: 'mutate requires --file\n' }
  }
  if (cmd === 'mutate:core') return { kind: 'mutate', files: ['src/**/*.ts', 'src/**/*.tsx', 'scripts/render.tsx'] }
  if (cmd === 'mutate:changed') {
    const base = flag(rest, '--base')
    if (!base) return { exit: 1, stderr: 'mutate:changed requires --base <sha>\n' }
    const files = changed.filter(isMutatedLogic)
    return files.length === 0 ? { exit: 0, stdout: emptyChangedReport(changed) } : { kind: 'mutate', files }
  }
  return { exit: 1, stderr: 'unknown command\n' }
}
