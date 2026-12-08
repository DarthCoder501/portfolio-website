import { expect, test } from 'vitest'
import { AUTHORITATIVE_RESUME_PATH, createPublicIdentity } from '../../src/content/identity'
import { ISLAND_IDS, createVoyageRoute, defineRoute, formatStopLabel, getIslandLink, getNextRouteStop, getNextStopBearing, getRouteStop, isIslandId, islandFragment, islandHeadingId, parseIslandFragment, type IslandId } from '../../src/content/route'
import { BOUNTY_LADDER, ContractValidationError, HAKI_CATEGORY_KEYS, defineAwards, defineIdentity, defineProjects, defineRoles, isHakiCategoryKey, optionalSafeHref, optionalText, requireText, validateProject, validateSafeHref } from '../../src/content/schema'
import { arePointsCoincident, bearingDegrees, createChartCoordinates, validateChartPoint, validateRouteCoordinates } from '../../src/navigation/coordinates'

function expectErr(fn: () => unknown, field: string, messagePart: string) {
  let caught: unknown
  try { fn() } catch (error) { caught = error }
  expect(caught).toBeInstanceOf(ContractValidationError)
  const err = caught as ContractValidationError
  expect([err.name, err.field, err.message.includes(`${field}: `), err.message.includes(messagePart)]).toEqual(['ContractValidationError', field, true, true])
}

test('P04-1+ single-source route maps five ordered stops with distinct bearings and link helpers', () => {
  const CHART_COORDINATES = createChartCoordinates()
  const VOYAGE_ROUTE = createVoyageRoute()
  const expectedRoute = [
    { id: 'intro', index: 0, loreLabel: 'Departure', sectionLabel: 'Intro', label: 'Departure · Intro', fragment: '#intro', headingId: 'intro-heading', coordinates: { x: 12, y: 82 }, nextIslandId: 'about' },
    { id: 'about', index: 1, loreLabel: 'East Blue', sectionLabel: 'About', label: 'East Blue · About', fragment: '#about', headingId: 'about-heading', coordinates: { x: 30, y: 64 }, nextIslandId: 'experience' },
    { id: 'experience', index: 2, loreLabel: 'Bounty Board', sectionLabel: 'Experience', label: 'Bounty Board · Experience', fragment: '#experience', headingId: 'experience-heading', coordinates: { x: 52, y: 72 }, nextIslandId: 'projects' },
    { id: 'projects', index: 3, loreLabel: 'Grand Line', sectionLabel: 'Projects', label: 'Grand Line · Projects', fragment: '#projects', headingId: 'projects-heading', coordinates: { x: 74, y: 42 }, nextIslandId: 'contact' },
    { id: 'contact', index: 4, loreLabel: 'Raftel', sectionLabel: 'Contact', label: 'Raftel · Contact', fragment: '#contact', headingId: 'contact-heading', coordinates: { x: 92, y: 28 }, nextIslandId: null },
  ]
  expect([ISLAND_IDS, Object.isFrozen(ISLAND_IDS), Object.isFrozen(CHART_COORDINATES), Object.isFrozen(VOYAGE_ROUTE), createChartCoordinates(), createVoyageRoute(), VOYAGE_ROUTE]).toEqual([['intro', 'about', 'experience', 'projects', 'contact'], true, true, true, CHART_COORDINATES, expectedRoute, expectedRoute])
  for (const stop of VOYAGE_ROUTE) {
    const link = getIslandLink(stop.id)
    expect([Object.isFrozen(stop), Object.isFrozen(stop.coordinates), isIslandId(stop.id), getRouteStop(stop.id), parseIslandFragment(stop.fragment), Object.isFrozen(link), link]).toEqual([true, true, true, stop, stop.id, true, { id: stop.id, href: stop.fragment, label: stop.label, loreLabel: stop.loreLabel, sectionLabel: stop.sectionLabel, headingId: stop.headingId }])
  }
  expect([formatStopLabel('Bounty Board', 'Experience'), islandFragment('projects'), islandHeadingId('projects'), getNextRouteStop('intro')?.id, getNextRouteStop('contact'), getNextStopBearing('contact')]).toEqual(['Bounty Board · Experience', '#projects', 'projects-heading', 'about', null, null])
  const bearings = (['intro', 'about', 'experience', 'projects'] as const).map((id) => getNextStopBearing(id))
  expect([bearings.every((a) => typeof a === 'number' && Number.isFinite(a)), new Set(bearings.map((a) => a?.toFixed(4))).size]).toEqual([true, 4])
  expect(bearings[0]).toBeCloseTo(-45, 5)
  expect(bearings[1]).toBeCloseTo(Math.atan2(8, 22) * (180 / Math.PI), 5)
  expect([bearingDegrees({ x: 10, y: 20 }, { x: 10, y: 30 }), bearingDegrees({ x: 10, y: 20 }, { x: 30, y: 20 }), arePointsCoincident({ x: 1, y: 2 }, { x: 1, y: 3 }), arePointsCoincident({ x: 1, y: 2 }, { x: 2, y: 2 }), arePointsCoincident({ x: 2, y: 2 }, { x: 2, y: 2 })]).toEqual([90, 0, false, false, true])
})

test('P04-1+ validates public identity, roles, awards, Haki keys and repo-only projects', () => {
  const PUBLIC_IDENTITY = createPublicIdentity()
  const expectedIdentity = {
    name: 'Joshua Peguero', pitch: 'I’m Joshua, a computer science student building machine learning systems and software people use.',
    pitchIsEditorialDraft: true, targetRoles: ['AI/ML Engineering', 'Software Engineering'],
    background: { hometown: 'Queens, New York', firstGenerationStudent: true, university: 'St. John’s University', major: 'Computer Science', gpa: '3.98', expectedGraduation: 'December 2027', featuredProjectExample: 'TheOneRec' },
    email: 'joshua.peguero24@my.stjohns.edu', links: { resume: '/joshua-peguero-resume.pdf', github: 'https://github.com/DarthCoder501', linkedin: 'https://www.linkedin.com/in/joshua-peguero/' },
  }
  expect([AUTHORITATIVE_RESUME_PATH, HAKI_CATEGORY_KEYS, BOUNTY_LADDER, isHakiCategoryKey('observation'), isHakiCategoryKey('unknown'), 'phone' in PUBLIC_IDENTITY, Object.isFrozen(PUBLIC_IDENTITY), Object.isFrozen(PUBLIC_IDENTITY.background), Object.isFrozen(PUBLIC_IDENTITY.links), createPublicIdentity(), PUBLIC_IDENTITY]).toEqual(['/joshua-peguero-resume.pdf', ['armament', 'observation', 'conqueror'], ['30M', '100M', '300M', '400M', '500M', '1.5B', '3B'], true, false, false, true, true, true, expectedIdentity, expectedIdentity])
  const roles = defineRoles([{ id: ' guardian ', employer: ' Guardian Life ', role: 'AI/ML Engineering Intern', dates: 'May–Aug 2026', epithet: 'The Risk Classifier', bounty: '1.5B', highlights: [' Improved F1 by 10% '] }])
  expect(roles[0]).toEqual({ id: 'guardian', employer: 'Guardian Life', role: 'AI/ML Engineering Intern', dates: 'May–Aug 2026', epithet: 'The Risk Classifier', bounty: '1.5B', highlights: ['Improved F1 by 10%'] })
  const awards = defineAwards([{ id: ' fbla ', title: 'FBLA Nationals', distinction: '3rd of 30+ teams', date: ' June 2026 ' }, { id: 'databricks', title: 'Queens College Databricks Hackathon', distinction: '1st place · The 311 Blind Spot' }])
  expect([awards[0].id, awards[0].date, 'date' in awards[1]]).toEqual(['fbla', 'June 2026', false])
  const projects = defineProjects([
    { id: 'the-one-rec', title: 'TheOneRec', summary: 'Anime recommendations over 11K titles', outcome: 'Ranked under 8 s', devilFruit: { name: 'Bekutoru Bekutoru no Mi', plainTech: 'BGE embeddings and vector search' }, haki: { observation: ['cross-encoder reranker'], conqueror: ['Gemini query filtering'], armament: ['Modal', 'FastAPI'] }, links: { repo: 'https://github.com/DarthCoder501/theOneRec', demo: 'https://the-one-rec-web.vercel.app', recording: '/demos/UPPER_lower-09.mp4' } },
    { id: 'johnnycheck', title: 'JohnnyCheck', summary: 'Banner 9 Rate My Professors extension', outcome: 'Zero session cookie access', devilFruit: { name: 'Kakuchō Kakuchō no Mi', plainTech: 'browser extension' }, haki: { armament: ['Cloudflare Workers', 'Wrangler', 'Vitest', 'Playwright'], observation: ['KV', 'matching', 'caching'], conqueror: undefined }, links: { repo: 'https://github.com/DarthCoder501/JohnnyCheck' }, nonAffiliation: ' Unaffiliated with St. John’s, Rate My Professors, or Ellucian. ' },
  ])
  expect([projects[0].links.demo, projects[0].links.recording, 'demo' in projects[1].links, 'recording' in projects[1].links, 'conqueror' in projects[1].haki, 'nonAffiliation' in projects[0], projects[1].nonAffiliation, optionalText(undefined, 'opt'), optionalSafeHref(undefined, 'opt')]).toEqual(['https://the-one-rec-web.vercel.app', '/demos/UPPER_lower-09.mp4', false, false, false, false, 'Unaffiliated with St. John’s, Rate My Professors, or Ellucian.', undefined, undefined])
})

test('P04-1- rejects duplicate IDs, coincident or non-finite coordinates, missing data and unsafe href schemes', () => {
  const VOYAGE_ROUTE = createVoyageRoute()
  const PUBLIC_IDENTITY = createPublicIdentity()
  expect([isIslandId('unknown'), parseIslandFragment('xintro'), parseIslandFragment('projects'), parseIslandFragment('#unknown'), parseIslandFragment('#'), parseIslandFragment('')]).toEqual([false, null, null, null, null, null])
  const stops = VOYAGE_ROUTE.map((s) => ({ id: s.id, loreLabel: s.loreLabel, sectionLabel: s.sectionLabel, coordinates: s.coordinates }))
  const baseProj = { id: 'p1', title: 'Proj', summary: 'Sum', outcome: 'Out', devilFruit: { name: 'Taipu Taipu no Mi', plainTech: 'TypeScript' }, haki: { armament: ['Vitest'] }, links: { repo: 'https://github.com/DarthCoder501/JohnnyCheck' } }
  const baseRole = { id: 'r1', employer: 'E', role: 'R', dates: 'D', epithet: 'Ep', bounty: '30M' as const, highlights: ['H'] }
  const baseAward = { id: 'a1', title: 'T', distinction: 'D' }
  for (const [fn, field, reason] of [
    [() => getRouteStop('atlantis' as IslandId), 'route.id', 'unknown island id "atlantis"'],
    [() => defineRoute([stops[0], { ...stops[1], id: 'intro' }, stops[2], stops[3], stops[4]]), 'route[1].id', 'duplicate island id "intro"'],
    [() => defineRoute([{ ...stops[0], id: '' as IslandId }, ...stops.slice(1)]), 'route[0].id', 'required text'],
    [() => defineRoute(stops.slice(0, 4)), 'route', 'expected 5 route stops'],
    [() => defineRoute([stops[1], stops[0], stops[2], stops[3], stops[4]]), 'route[0].id', 'expected "intro" at index 0'],
    [() => defineRoute([{ ...stops[0], loreLabel: ' ' }, ...stops.slice(1)]), 'route[0].loreLabel', 'required text'],
    [() => defineRoute([{ ...stops[0], sectionLabel: ' ' }, ...stops.slice(1)]), 'route[0].sectionLabel', 'required text'],
    [() => defineRoute([stops[0], { ...stops[1], coordinates: stops[0].coordinates }, ...stops.slice(2)]), 'route[1].coordinates', 'coincident with previous route point'],
    [() => validateRouteCoordinates([{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 3, y: 4 }]), 'route[2].coordinates', 'coincident with previous route point'],
    [() => validateRouteCoordinates([{ x: Number.NaN, y: 2 }]), 'route[0].coordinates.x', 'coordinate must be finite'],
    [() => validateChartPoint({ x: Number.NaN, y: 1 }, 'pt'), 'pt.x', 'coordinate must be finite'], [() => validateChartPoint({ x: 1, y: Number.POSITIVE_INFINITY }, 'pt'), 'pt.y', 'coordinate must be finite'],
    [() => bearingDegrees({ x: Number.NaN, y: 0 }, { x: 1, y: 1 }), 'coordinates.from.x', 'coordinate must be finite'], [() => bearingDegrees({ x: 0, y: 0 }, { x: 1, y: Number.NaN }), 'coordinates.to.y', 'coordinate must be finite'],
    [() => bearingDegrees({ x: 4, y: 4 }, { x: 4, y: 4 }), 'coordinates', 'adjacent points must not be coincident'],
    [() => requireText('', 'field'), 'field', 'required text'], [() => requireText(42 as unknown as string, 'field'), 'field', 'required text'], [() => optionalText(' ', 'opt'), 'opt', 'required text'],
    [() => validateProject({ ...baseProj, devilFruit: { ...baseProj.devilFruit, name: '' } }), 'project.devilFruit.name', 'required text'], [() => validateProject({ ...baseProj, devilFruit: { ...baseProj.devilFruit, plainTech: '' } }), 'project.devilFruit.plainTech', 'required text'],
    [() => validateProject({ ...baseProj, links: { ...baseProj.links, demo: 'javascript:alert(1)' } }), 'project.links.demo', 'unsafe href scheme "javascript:"'], [() => validateProject({ ...baseProj, links: { ...baseProj.links, recording: 'javascript:alert(1)' } }), 'project.links.recording', 'unsafe href scheme "javascript:"'],
    [() => validateProject({ ...baseProj, links: { repo: '/local/repo' } }), 'project.links.repo', 'external https URL required'],
    [() => validateProject({ ...baseProj, haki: {} }), 'project.haki', 'at least one Haki category required'], [() => validateProject({ ...baseProj, haki: { armament: undefined } }), 'project.haki', 'at least one Haki category required'],
    [() => validateProject({ ...baseProj, haki: { bogus: undefined } as never }), 'project.haki.bogus', 'unknown Haki category'],
    [() => validateProject({ ...baseProj, haki: { armament: [] } }), 'project.haki.armament', 'at least one entry required'], [() => validateProject({ ...baseProj, haki: { armament: [' '] } }), 'project.haki.armament[0]', 'required text'],
    [() => defineProjects([{ ...baseProj, links: { repo: 'javascript:alert(1)' } }]), 'projects[0].links.repo', 'unsafe href scheme "javascript:"'],
    [() => defineProjects([]), 'projects', 'at least one entry required'], [() => defineProjects(null as unknown as never[]), 'projects', 'at least one entry required'],
    [() => defineProjects([baseProj, baseProj]), 'projects[1].id', 'duplicate id "p1"'],
    [() => defineRoles([{ ...baseRole, highlights: [] }]), 'roles[0].highlights', 'at least one entry required'], [() => defineRoles([{ ...baseRole, bounty: '999M' as never }]), 'roles[0].bounty', 'unknown bounty rung "999M"'],
    [() => defineIdentity({ ...PUBLIC_IDENTITY, targetRoles: 'bad' as unknown as string[] }), 'identity.targetRoles', 'at least one entry required'],
    [() => defineIdentity({ ...PUBLIC_IDENTITY, links: { ...PUBLIC_IDENTITY.links, resume: 'javascript:alert(1)' } }), 'identity.links.resume', 'unsafe href scheme "javascript:"'], [() => defineIdentity({ ...PUBLIC_IDENTITY, links: { ...PUBLIC_IDENTITY.links, resume: 'https://example.com/resume.pdf' } }), 'identity.links.resume', 'resume must be a root-relative .pdf path'],
    [() => defineIdentity({ ...PUBLIC_IDENTITY, links: { ...PUBLIC_IDENTITY.links, resume: '/resume.txt' } }), 'identity.links.resume', 'resume must be a root-relative .pdf path'],
    [() => defineIdentity({ ...PUBLIC_IDENTITY, links: { ...PUBLIC_IDENTITY.links, github: '/local.pdf' } }), 'identity.links.github', 'external https URL required'], [() => defineIdentity({ ...PUBLIC_IDENTITY, links: { ...PUBLIC_IDENTITY.links, linkedin: '/local.pdf' } }), 'identity.links.linkedin', 'external https URL required'],
  ] as const) expectErr(fn, field, reason)
  for (const [badHref, reason] of [
    ['javascript:alert(1)', 'unsafe href scheme "javascript:"'], ['JAVASCRIPT:void(0)', 'unsafe href scheme "javascript:"'], ['data:text/html,hi', 'unsafe href scheme "data:"'],
    ['http://example.com', 'unsafe href scheme "http:"'], ['https://user@example.com', 'URL credentials not allowed'], ['https://:secret@example.com', 'URL credentials not allowed'],
    ['https://example.com/\u0020x', 'href contains whitespace or control characters'], ['\u0000https://example.com', 'href contains whitespace or control characters'],
    ['https://example.com/\u007f', 'href contains whitespace or control characters'], ['not-a-valid-url', 'invalid URL'], ['https:example.com', 'invalid URL'], ['https:/local/repo', 'invalid URL'],
    ['https:///example.com', 'invalid URL'], ['https:\\example.com', 'invalid URL'], ['https://example.com\\path', 'invalid URL'], ['', 'href required'], [null as unknown as string, 'href required'],
    ['/', 'invalid root-relative asset path'], ['/.', 'invalid root-relative asset path'], ['/demos/./a.mp4', 'invalid root-relative asset path'], ['/demos/', 'invalid root-relative asset path'],
    ['/demos//a.mp4', 'invalid root-relative asset path'], ['//evil.example/x', 'invalid root-relative asset path'], ['/public', 'invalid root-relative asset path'],
    ['/public/joshua-peguero-resume.pdf', 'invalid root-relative asset path'], ['/assets/../secret.pdf', 'invalid root-relative asset path'], ['/?bad', 'invalid root-relative asset path'], ['/bad?', 'invalid root-relative asset path'],
  ] as const) expectErr(() => validateSafeHref(badHref, 'projects[0].links.demo'), 'projects[0].links.demo', reason)
  expect([validateSafeHref('https://example.com/\u0021', 'href'), validateSafeHref('HTTPS://example.com/ok', 'href')]).toEqual(['https://example.com/!', 'HTTPS://example.com/ok'])
  for (const key of ['id', 'title', 'summary', 'outcome', 'nonAffiliation'] as const) expectErr(() => validateProject({ ...baseProj, [key]: ' ' }), `project.${key}`, 'required text')
  for (const key of ['id', 'employer', 'role', 'dates', 'epithet'] as const) expectErr(() => defineRoles([{ ...baseRole, [key]: '' }]), `roles[0].${key}`, 'required text')
  for (const key of ['id', 'title', 'distinction', 'date'] as const) expectErr(() => defineAwards([{ ...baseAward, [key]: '' }]), `awards[0].${key}`, 'required text')
  for (const key of ['name', 'pitch', 'email'] as const) expectErr(() => defineIdentity({ ...PUBLIC_IDENTITY, [key]: '' }), `identity.${key}`, 'required text')
  for (const key of ['hometown', 'university', 'major', 'gpa', 'expectedGraduation', 'featuredProjectExample'] as const) {
    expectErr(() => defineIdentity({ ...PUBLIC_IDENTITY, background: { ...PUBLIC_IDENTITY.background, [key]: '' } }), `identity.background.${key}`, 'required text')
  }
  for (const badEmail of ['@stjohns.edu', 'a@b', 'a@.edu', 'a@stjohns.', 'a b@stjohns.edu']) expectErr(() => defineIdentity({ ...PUBLIC_IDENTITY, email: badEmail }), 'identity.email', 'invalid email')
})
