import { DEVIL_FRUIT_GLOSSARY } from './devil-fruits'
import { validateProjectLore, type ValidatedFruit, type ValidatedHakiGroup } from './lore-rules'
import { ContractValidationError, defineProjects, type ProjectRecord } from './schema'

export const PROJECT_IDS = Object.freeze(['theonerec', 'rotation', 'johnnycheck'] as const)

export function projectInputs(): readonly ProjectRecord[] {
  const NON_AFFILIATION = 'JohnnyCheck is unofficial and is not affiliated with, endorsed by or sponsored by St. John’s University, Rate My Professors or Ellucian.'
  return [
    {
      id: 'theonerec', title: 'TheOneRec',
      outcome: 'Find your next anime in under 8 seconds.',
      summary: 'Describe the mood, story, or vibe you want in plain English and get tailored picks from over 11,000 shows, without digging through endless lists.',
      devilFruit: { name: 'Bekutoru Bekutoru no Mi', plainTech: 'BGE embeddings and vector search' },
      haki: { conqueror: ['Gemini query filtering'], observation: ['BGE', 'Cross-encoder'], armament: ['Modal', 'FastAPI', 'Supabase', 'Next.js'] },
      links: { demo: 'https://the-one-rec-web.vercel.app', repo: 'https://github.com/DarthCoder501/theOneRec' },
    },
    {
      id: 'rotation', title: 'Rotation',
      outcome: 'Pick the right fragrance for today’s weather and plans.',
      summary: 'Tell it what the weather is like and what you’re doing, then swipe Wear or Skip so it learns your taste and picks from 24,000+ scents instantly on your device.',
      devilFruit: { name: 'Nekusuto Nekusuto no Mi', plainTech: 'Next.js' },
      haki: { observation: ['pgvector'], armament: ['Supabase', 'localStorage'], conqueror: ['Gemini'] },
      links: { demo: 'https://rotation-two.vercel.app', repo: 'https://github.com/DarthCoder501/rotation' },
    },
    {
      id: 'johnnycheck', title: 'JohnnyCheck',
      outcome: 'See Rate My Professors scores in real time as you register for classes.',
      summary: 'Adds professor ratings right next to instructor names on St. John’s class search so you never have to switch tabs. It never touches your student account.',
      devilFruit: { name: 'Kakuchō Kakuchō no Mi', plainTech: 'browser extension' },
      haki: { armament: ['Cloudflare Workers', 'Wrangler', 'Vitest', 'Playwright'], observation: ['Workers KV', 'Name matching'] },
      links: {
        demo: 'https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc',
        repo: 'https://github.com/DarthCoder501/JohnnyCheck',
      },
      nonAffiliation: NON_AFFILIATION,
    },
  ]
}

export interface ProjectEntry { readonly record: Readonly<ProjectRecord>; readonly fruit: ValidatedFruit; readonly haki: readonly ValidatedHakiGroup[] }

/** Validates schema, one-fruit lore, glossary membership, order and panel count; any drift throws. */
export function defineProjectEntries(inputs: readonly ProjectRecord[]): readonly ProjectEntry[] {
  const records = defineProjects(inputs)
  if (records.length !== PROJECT_IDS.length) throw new ContractValidationError('projects', `expected ${PROJECT_IDS.length} panels`)
  return Object.freeze(records.map((record, index) => {
    if (record.id !== PROJECT_IDS[index]) throw new ContractValidationError(`projects[${index}].id`, `expected "${PROJECT_IDS[index]}"`)
    const { fruit, haki } = validateProjectLore({ fruits: [record.devilFruit], haki: record.haki })
    if (haki.some((group) => group.key === 'armament' && group.tools.some((tool) => /\bKV\b/.test(tool)))) throw new ContractValidationError(`projects[${index}].haki.armament`, 'KV belongs under Observation')
    if (!DEVIL_FRUIT_GLOSSARY.some((entry) => entry.name === fruit.name)) throw new ContractValidationError(`projects[${index}].devilFruit.name`, 'fruit not in glossary')
    return Object.freeze({ record, fruit, haki })
  }))
}
export const PROJECT_ENTRIES = defineProjectEntries(projectInputs())
