export function workflowProblems(source) {
  const text = source.replaceAll('\r\n', '\n')
  const lines = text.split('\n').map(line => line.trim())
  const out = ['pull_request_target', 'secrets.', 'continue-on-error', 'write'].filter(word => text.includes(word)).map(word => `forbidden: ${word}`)
  const uses = lines.filter(line => line.startsWith('- uses:') || line.startsWith('uses:'))
  for (const line of uses) if (!/@[0-9a-f]{40}( #.*)?$/.test(line)) out.push(`unpinned action: ${line}`)
  const checkouts = uses.filter(line => line.includes('actions/checkout@')).length
  if (lines.filter(line => line === 'persist-credentials: false').length !== checkouts) out.push('checkout keeps credentials')
  if (!/^permissions:\n {2}contents: read\n(?! )/m.test(text)) out.push('permissions must be contents: read only')
  return out
}
