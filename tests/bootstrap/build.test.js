import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'

test('P01-1+ the build emits readable HTML and local browser assets', async () => {
  const html = await readFile('dist/index.html', 'utf8')
  assert.match(html, /^<!doctype html>/i)
  assert.match(html, /<html lang="en">/)
  assert.match(html, /<h1[^>]*>Joshua Peguero<\/h1>/)
  assert.match(html, /<main>[\s\S]*<a href="https:\/\/github.com\/DarthCoder501"/)
  assert.match(html, /<meta charSet="utf-8"/)
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/)
  assert.match(html, /<title>Joshua Peguero · Software projects<\/title>/)
  assert.match(html, /<p[^>]*>I’m Joshua, a computer science student building machine learning systems and software people use\.<\/p>/)
  assert.match(html, />Explore my projects on GitHub<\/a>/)
  for (const pattern of [/src="([^"]+\.js)"/, /href="([^"]+\.css)"/]) {
    const match = html.match(pattern)
    assert.ok(match, 'missing built asset in HTML')
    assert.match(match[1], /^\.\/assets\//)
    const asset = await readFile(join('dist', match[1]), 'utf8')
    assert.ok(asset.trim(), 'empty built asset')
  }
})

test('P01-1− the project typecheck rejects a type error in application source', async () => {
  const fixture = await mkdtemp(join('src', 'bootstrap-types-'))
  try {
    await writeFile(join(fixture, 'invalid.ts'), 'export const name: string = 42\n')
    const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'typecheck'], {
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1' },
      cwd: process.cwd(),
      stdio: 'pipe',
    })
    assert.ifError(result.error)
    assert.equal(result.status, 2, result.stdout + result.stderr)
    assert.match(result.stdout, /invalid\.ts.*error TS2322/)
  } finally {
    await rm(fixture, { recursive: true, force: true })
  }
})
