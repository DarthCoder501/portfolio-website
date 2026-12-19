import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url))
const sources = read('docs/release/sources.md').toString()
const assets = read('docs/release/asset-review.md').toString()
const document = new JSDOM(read('dist/index.html').toString()).window.document

function row(manifest, name) {
  const line = manifest.split('\n').find((entry) => entry.startsWith(`| ${name} | `))
  assert.ok(line, `Missing evidence row for ${name}`)
  return line.split(' | ').slice(1).map((cell) => cell.replace(/ \|$/, '').trim())
}

test('L01-1+ ties the rendered contacts to the supplied Fall 2026 résumé', () => {
  const path = '/joshua-peguero-resume.pdf'
  const hash = '6e918338bbfa87e2affcaee8322e52eabeb4f89d13a4fef69282d5574bbd8fa8'
  const pdf = read(`dist${path}`)
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
  assert.equal(createHash('sha256').update(pdf).digest('hex'), hash)
  assert.ok(sources.includes(hash))
  for (const section of ['intro', 'contact']) {
    const links = [...document.querySelectorAll(`#${section} a[href]`)].map((link) => link.getAttribute('href'))
    for (const destination of [path, 'https://github.com/DarthCoder501', 'https://www.linkedin.com/in/joshua-peguero/']) {
      assert.ok(links.includes(destination), `${section} must link to ${destination}`)
    }
  }
  assert.equal(document.querySelector('#contact-address').textContent, 'joshua.peguero24@my.stjohns.edu')
  assert.equal(document.querySelectorAll('[data-poster-portrait]').length, 7)
  assert.match(document.querySelector('#experience').textContent, /Improved F1 by 10% on a production XGBOrdinal model across 4,000\+ annual underwriting cases/)
  assert.match(row(sources, 'Guardian Life')[0], /F1 improved by 10%/)
  assert.match(row(sources, 'MS Transverse')[0], /Incoming Data Engineering Intern, Jan\. 2027 – May\. 2027 · New York, NY/)
  assert.match(row(sources, 'Capital One')[0], /Incoming Software Engineering Intern, Jun\. 2027 – Aug\. 2027 · Richmond, VA/)
})

test('L01-1− rejects unsupported cost scope and stale KV placement in built copy', () => {
  const projects = document.querySelector('#projects')
  const costClaims = projects.textContent.match(/zero server cost(?: for ranking)?/gi)
  assert.deepEqual(costClaims, ['zero server cost for ranking', 'zero server cost for ranking'])
  assert.match(row(sources, 'Rotation')[0], /zero server cost for ranking/)
  const johnny = projects.querySelector('[data-project="johnnycheck"]')
  assert.equal(johnny.querySelector('h3').textContent, 'JohnnyCheck')
  assert.match(johnny.querySelector('[data-haki="observation"]').textContent, /\bKV\b/)
  assert.doesNotMatch(johnny.querySelector('[data-haki="armament"]').textContent, /\bKV\b/)
  assert.match(row(sources, 'JohnnyCheck')[0], /Observation[^.]*\bKV\b/)
  assert.deepEqual([...johnny.querySelectorAll('a')].map((link) => link.href), [
    'https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc',
    'https://github.com/DarthCoder501/JohnnyCheck',
  ])
})

test('L01-1− keeps unconfirmed awards and credits open and optional items deferred', () => {
  for (const name of ['FBLA Nationals', 'FBLA State', 'Queens College Databricks Hackathon', 'GitHire']) {
    const [claim, evidence, status] = row(sources, name)
    assert.ok(claim)
    assert.match(evidence, /Content spec/)
    assert.equal(status, 'Pending Joshua confirmation')
  }
  for (const name of ['JohnnyCheck recording', 'C06 / M10', 'L03']) {
    const [owner, prerequisite, status] = row(sources, name)
    assert.equal(owner, 'Joshua')
    assert.ok(prerequisite)
    assert.equal(status, 'Deferred')
  }
  for (const [name, file, attribution] of [
    ['Poster portraits', 'poster-credits.md', /Eiichiro Oda.*Shueisha.*Toei Animation/],
    ['Island portraits', 'island-credits.md', /Eiichiro Oda.*Shueisha.*Toei Animation/],
    ['Thousand Sunny', 'voyage-inventory.md', /Thousand Sunny.*Eiichiro Oda/],
    ['Chart and Log Pose', 'voyage-inventory.md', /ONE PIECE, volume 12, chapter 105/],
    ['Hat and fruit', 'island-credits.md', /Luffy’s straw hat/],
  ]) {
    const [credit, status] = row(assets, name)
    assert.ok(credit.includes(`](../art/${file})`), `${name} credit must link to ${file}`)
    assert.match(read(`docs/art/${file}`).toString(), attribution, `${name} attribution is required`)
    assert.equal(status, 'Pending Joshua confirmation')
  }
})
