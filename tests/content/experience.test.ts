// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { awards, crews, roles } from '../../src/content/experience'
import { createVoyageRoute } from '../../src/content/route'
import { BountyBoard } from '../../src/sections/BountyBoard'

// Independently transcribed from SPEC-portfolio-content.md; deliberately not imported from src.
const SOURCE = [
  ['St. John’s · Software Engineering Intern', 'Dec 2024–May 2026', 'The Scholar’s Shipwright', '30M', ['400+ users, answering in under 12 seconds', '80% Vitest coverage']],
  ['St. John’s · Machine Learning Researcher', 'Jun–Aug 2025', 'The Doctor of Data', '100M', ['F1 from 68% to 94%', 'recall rose from 28% to 44%']],
  ['ACM · Treasurer', 'May 2026', 'The Quartermaster', '300M', ['budget 60%', '15% increase in repeat attendance']],
  ['GDG · President', 'May 2026', 'The Chapter Captain', '400M', ['GDG North America chapter status']],
  ['Guardian Life · AI/ML Engineering Intern', 'May–Aug 2026', 'The Risk Classifier', '1.5B', ['Improved F1 by 10% on', 'about 150 engineering hours a year']],
] as const
const FULL_BOUNTIES = ['30,000,000', '100,000,000', '300,000,000', '400,000,000', '1,500,000,000']
const AWARD_TEXT = [
  'FBLA Nationals: 3rd of 30+ teams in the Technology and CS Case Competition (June 2026)',
  'FBLA State: 2nd (March 2026)',
  'Queens College Databricks Hackathon: First place for “The 311 Blind Spot”',
  'GitHire: 3rd in the Headstarter AI track and Fan Favorite at St. John’s Hacks (February 2026)',
]

function render() {
  document.body.innerHTML = renderToStaticMarkup(createElement(BountyBoard, { stop: createVoyageRoute()[2] }))
  return document.body
}

test('C02-1+ five posters match the source in order with bounties, epithets, dates and qualifiers', () => {
  const posters = [...render().querySelectorAll('[data-poster]')]
  expect(posters).toHaveLength(5)
  posters.forEach((poster, i) => {
    const [title, dates, epithet, , evidence] = SOURCE[i]
    const text = poster.textContent ?? ''
    expect([poster.querySelector('h3')?.textContent, text.includes(dates), text.includes(epithet), poster.querySelector('data')?.textContent, text.includes('WANTED'), text.includes('DEAD OR ALIVE'), text.includes('Wanted for:')]).toEqual([title, true, true, FULL_BOUNTIES[i], true, true, true])
    const id = poster.getAttribute('data-poster')
    expect([...poster.querySelectorAll('img')].map(img => img.getAttribute('src'))).toEqual([
      `/art/posters/${id}-sketch.svg`, `/art/posters/${id}-color.svg`,
    ])
    evidence.forEach((e) => expect(text).toContain(e))
    expect([poster.querySelector('[data-poster-portrait]')?.getAttribute('data-poster-portrait'), poster.querySelector('[data-poster-reveal]')?.getAttribute('data-poster-reveal')]).toEqual([poster.getAttribute('data-poster'), poster.getAttribute('data-poster')])
  })
  expect(posters.map((p) => p.querySelector('data')?.getAttribute('value'))).toEqual(['30M', '100M', '300M', '400M', '1.5B'])
  expect(posters.map((p) => p.getAttribute('data-poster'))).toEqual(['sju-swe', 'sju-ml', 'acm', 'gdg', 'guardian'])
  expect(render().textContent).toContain('saved about 150 engineering hours a year')
})

test('C02-1− static markup has no sixth poster, reserved rungs, Capital One, or hidden details', () => {
  const body = render()
  expect(body.querySelectorAll('[data-poster]')).toHaveLength(5)
  expect(body.textContent).not.toMatch(/500M|3B|Capital One|Richmond/)
  expect(body.querySelectorAll('[hidden], [aria-hidden="true"] [data-poster] , details')).toHaveLength(0)
  body.querySelectorAll('[data-poster]').forEach((p) => expect((p.querySelector('ul li')?.textContent ?? '').length).toBeGreaterThan(10))
})

test('C02-2+ and C02-2− four awards and six crew flags are all present as text, GitHire distinctions together', () => {
  const body = render()
  const strip = body.querySelector('[data-strip="recognition"]')
  const [awards, crews] = [...(strip?.querySelectorAll('ul') ?? [])]
  expect([...awards.children].map((li) => li.textContent)).toEqual(AWARD_TEXT)
  expect([...crews.children].map((li) => li.textContent)).toEqual(['ColorStack', 'SHPE', 'ALPFA', 'HSF', 'MLT', 'FBLA'])
  expect(awards.children[3].querySelectorAll('img, [aria-hidden]')).toHaveLength(0)
  expect(strip?.querySelector('h3')?.textContent).toBe('Recent Hauls')
})

// Stryker cannot re-evaluate module-level constants, so exercise the factories directly.
test('C02-3 content factories return the full source records', () => {
  expect(roles().map((r) => [r.id, `${r.employer} · ${r.role}`, r.dates, r.epithet, r.bounty, r.highlights.length])).toEqual([
    ['sju-swe', ...SOURCE[0].slice(0, 4), 2], ['sju-ml', ...SOURCE[1].slice(0, 4), 2], ['acm', ...SOURCE[2].slice(0, 4), 2],
    ['gdg', ...SOURCE[3].slice(0, 4), 1], ['guardian', ...SOURCE[4].slice(0, 4), 2],
  ])
  roles().forEach((r, i) => SOURCE[i][4].forEach((e) => expect(r.highlights.join(' ')).toContain(e)))
  expect(awards()).toEqual([
    { id: 'fbla-nationals', title: 'FBLA Nationals', distinction: '3rd of 30+ teams in the Technology and CS Case Competition', date: 'June 2026' },
    { id: 'fbla-state', title: 'FBLA State', distinction: '2nd', date: 'March 2026' },
    { id: 'databricks', title: 'Queens College Databricks Hackathon', distinction: 'First place for “The 311 Blind Spot”' },
    { id: 'githire', title: 'GitHire', distinction: '3rd in the Headstarter AI track and Fan Favorite at St. John’s Hacks', date: 'February 2026' },
  ])
  expect(crews()).toEqual(['ColorStack', 'SHPE', 'ALPFA', 'HSF', 'MLT', 'FBLA'])
})
