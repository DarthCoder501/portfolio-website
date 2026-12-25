// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PROJECT_ENTRIES, defineProjectEntries, projectInputs } from '../../src/content/projects'
import { createVoyageRoute } from '../../src/content/route'
import { ContractValidationError, type ProjectRecord } from '../../src/content/schema'
import { GrandLine } from '../../src/sections/GrandLine'

const FIXTURE = [
  { title: 'TheOneRec', outcome: 'Find your next anime in under 8 seconds.',
    summary: 'Describe the mood, story, or vibe you want in plain English and get tailored picks from over 11,000 shows, without digging through endless lists.',
    fruit: 'Bekutoru Bekutoru no Mi', tech: 'BGE embeddings and vector search',
    haki: [['Armament · Infra', 'Modal', 'FastAPI', 'Supabase', 'Next.js'], ['Observation · Search', 'BGE', 'Cross-encoder'], ['Conqueror’s · AI', 'Gemini query filtering']],
    links: [['Try TheOneRec', 'https://the-one-rec-web.vercel.app'], ['Repository', 'https://github.com/DarthCoder501/theOneRec']] },
  { title: 'Rotation', outcome: 'Pick the right fragrance for today’s weather and plans.',
    summary: 'Tell it what the weather is like and what you’re doing, then swipe Wear or Skip so it learns your taste and picks from 24,000+ scents instantly on your device.',
    fruit: 'Nekusuto Nekusuto no Mi', tech: 'Next.js',
    haki: [['Armament · Infra', 'Next.js', 'Supabase', 'localStorage'], ['Observation · Search', 'pgvector'], ['Conqueror’s · AI', 'Gemini']],
    links: [['Try Rotation', 'https://rotation-two.vercel.app'], ['Repository', 'https://github.com/DarthCoder501/rotation']] },
  { title: 'JohnnyCheck', outcome: 'See Rate My Professors scores in real time as you register for classes.',
    summary: 'Adds professor ratings right next to instructor names on St. John’s class search so you never have to switch tabs. It never touches your student account.',
    notice: 'JohnnyCheck is unofficial and is not affiliated with, endorsed by or sponsored by St. John’s University, Rate My Professors or Ellucian.',
    fruit: 'Kakuchō Kakuchō no Mi', tech: 'browser extension',
    haki: [['Armament · Infra', 'Cloudflare Workers', 'Wrangler', 'Vitest', 'Playwright'], ['Observation · Search', 'Workers KV', 'Name matching']],
    links: [['Try JohnnyCheck', 'https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc'], ['Repository', 'https://github.com/DarthCoder501/JohnnyCheck']] },
] as const

function render() {
  document.body.innerHTML = renderToStaticMarkup(createElement(GrandLine, { stop: createVoyageRoute()[3] }))
  return [...document.querySelectorAll('article')]
}
const text = (el: Element | null | undefined) => el?.textContent ?? null

describe('C03-1+ static project fronts', () => {
  it('renders three ordered projects matching the independent fixture', () => {
    const articles = render()
    expect(articles.map((a) => text(a.querySelector('h3')))).toEqual(FIXTURE.map((f) => f.title))
    FIXTURE.forEach((f, i) => {
      const front = articles[i].querySelector('.project-front')
      expect(text(front?.querySelector('[data-project-outcome]'))).toBe(f.outcome)
      expect(text(front?.querySelector('[data-project-summary]'))).toBe(f.summary)
      expect(text(front?.querySelector('[data-project-notice]'))).toBe('notice' in f ? f.notice : null)
      expect([...articles[i].querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual(f.links)
    })
    expect(document.querySelectorAll('h2').length).toBe(1)
  })
})

describe('C03-1− static readability and links', () => {
  it('shows both faces without JS, live and Repository links for JohnnyCheck and no placeholder links', () => {
    const articles = render()
    articles.forEach((a) => { expect(a.querySelector('.project-front')).not.toBeNull(); expect(a.querySelector('.project-back')).not.toBeNull(); expect(a.querySelector('[hidden]')).toBeNull() })
    const jc = articles[2]
    expect([...jc.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Try JohnnyCheck', 'Repository'])
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href')).toMatch(/^https:\/\/[^/]/)
    expect(jc.textContent).not.toMatch(/demo|recording|TypeScript/i)
    expect(document.querySelectorAll('script').length).toBe(0)
    expect(document.querySelectorAll('button[data-fruit-trigger]').length).toBe(3)
    expect(document.querySelectorAll('button:not([data-fruit-trigger], [data-preview], dialog button)').length).toBe(0)
  })
})

describe('C03-2+ fruit, plain label and Haki', () => {
  it('matches the settled fruit, label and Haki groups per project', () => {
    const articles = render()
    FIXTURE.forEach((f, i) => {
      const back = articles[i].querySelector('.project-back')
      expect(text(back?.querySelector('[data-fruit-name]'))).toBe(f.fruit)
      const name = back?.querySelector('[data-fruit-name]')
      expect(name?.nextElementSibling?.matches('[data-fruit-tech]')).toBe(true)
      expect(text(name?.nextElementSibling)).toBe(f.tech)
      expect([...(back?.querySelectorAll('[data-haki-list] li') ?? [])].map((li) => [...li.children].map(text))).toEqual(f.haki)
    })
    expect(PROJECT_ENTRIES.map((e) => e.fruit.name)).toEqual(FIXTURE.map((f) => f.fruit))
  })
})

describe('C03-2− mutated project fixtures fail validation or structure', () => {
  const clone = (): ProjectRecord[] => structuredClone(projectInputs()) as ProjectRecord[]
  const rejects = (inputs: ProjectRecord[], message: RegExp, field?: string) => {
    let caught: unknown
    try { defineProjectEntries(inputs) } catch (error) { caught = error }
    expect(caught).toBeInstanceOf(ContractValidationError)
    expect((caught as ContractValidationError).message).toMatch(message)
    if (field !== undefined) expect((caught as ContractValidationError).field).toBe(field)
  }
  it('accepts the clean fixture and keeps validated record, fruit and Haki', () => {
    const entries = defineProjectEntries(projectInputs())
    expect(entries.map((e) => [e.record.id, e.fruit.name, e.haki.length])).toEqual([['theonerec', 'Bekutoru Bekutoru no Mi', 3], ['rotation', 'Nekusuto Nekusuto no Mi', 3], ['johnnycheck', 'Kakuchō Kakuchō no Mi', 2]])
    expect(entries[2].record.nonAffiliation).toBe(FIXTURE[2].notice)
  })
  it('rejects a second fruit, a non-glossary fruit, a blank plain label, wrong panel count and wrong order', () => {
    const two = clone(); (two[0].devilFruit as unknown) = [two[0].devilFruit, two[0].devilFruit]; expect(() => defineProjectEntries(two)).toThrow()
    const canon = clone(); canon[0] = { ...canon[0], devilFruit: { name: 'Kumo Kumo no Mi', plainTech: 'x' } }; rejects(canon, /canon fruit name/, 'fruits[0].name')
    const unlisted = clone(); unlisted[0] = { ...unlisted[0], devilFruit: { name: 'Zubo Zubo no Mi', plainTech: 'x' } }; rejects(unlisted, /not in glossary/, 'projects[0].devilFruit.name')
    const blank = clone(); blank[1] = { ...blank[1], devilFruit: { name: 'Nekusuto Nekusuto no Mi', plainTech: ' ' } }; rejects(blank, /plainTech/)
    rejects(clone().slice(0, 2), /expected 3 panels/, 'projects')
    rejects(clone().reverse(), /expected "theonerec"/, 'projects[0].id')
  })
  it('rejects KV placed under Armament', () => {
    const kv = clone(); kv[2] = { ...kv[2], haki: { armament: ['Cloudflare Workers', 'KV'], observation: ['matching and caching layers'] } }
    rejects(kv, /KV belongs under Observation/, 'projects[2].haki.armament')
    for (const tool of ['Workers KV', 'KV']) { const m = clone(); m[2] = { ...m[2], haki: { armament: [tool], observation: ['caching'] } }; rejects(m, /KV belongs/) }
  })
  it('rendered links never nest inside a button or the flip faces', () => {
    render()
    expect(document.querySelectorAll('button a, a button').length).toBe(0)
    expect(document.querySelectorAll('.project-front a, .project-back a').length).toBe(0)
  })
})

it('pairs every project with its own screenshot and directional compass icons', () => {
  const articles = render()
  const headings = ['Plain-English anime finder', 'Personal fragrance picker', 'Class registration extension']
  articles.forEach((article, index) => {
    const title = FIXTURE[index].title
    expect(text(article.querySelector('h4'))).toBe(headings[index])
    expect(article.querySelector('dialog')?.ariaLabel).toBe(title + ' preview')
    const image = article.querySelector('dialog img')!
    expect(image.getAttribute('src')).toBe('/art/projects/' + title.toLowerCase() + '.jpg')
    expect(image.getAttribute('alt')).toBe(headings[index] + ' interface')
    expect([...article.querySelectorAll('.btn-log-pose g')].map(g => g.getAttribute('transform')))
      .toEqual(['rotate(-38 16 14.2)', 'rotate(-38 16 14.2)', 'rotate(0 16 14.2)'])
  })
})
