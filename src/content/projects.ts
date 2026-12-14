import { DEVIL_FRUIT_GLOSSARY } from './devil-fruits'
import { validateProjectLore, type ValidatedFruit, type ValidatedHakiGroup } from './lore-rules'
import { ContractValidationError, defineProjects, type ProjectRecord } from './schema'

export const PROJECT_IDS = Object.freeze(['theonerec', 'rotation', 'johnnycheck'] as const)

export function projectInputs(): readonly ProjectRecord[] {
  const NON_AFFILIATION = 'JohnnyCheck is unofficial and is not affiliated with, endorsed by or sponsored by St. John’s University, Rate My Professors or Ellucian.'
  return [
    {
      id: 'theonerec', title: 'TheOneRec',
      outcome: 'Anime recommendations over 11K titles, ranked end to end in under 8 s.',
      summary: 'Natural-language anime recommendations over 11K titles, ranked end to end in under 8 s. Chunked search cut peak production RAM 25%, from 800 MB to 600 MB, to fit Modal’s memory limit.',
      devilFruit: { name: 'Bekutoru Bekutoru no Mi', plainTech: 'BGE embeddings and vector search' },
      haki: { conqueror: ['Gemini query filtering'], observation: ['cross-encoder reranker'], armament: ['Modal', 'FastAPI', 'Supabase', 'Next.js'] },
      links: { demo: 'https://the-one-rec-web.vercel.app', repo: 'https://github.com/DarthCoder501/theOneRec' },
    },
    {
      id: 'rotation', title: 'Rotation',
      outcome: 'Fragrance ranking over 24K titles in under 38 ms at zero server cost for ranking.',
      summary: 'In-browser fragrance ranker over 24K titles, using live weather, activity and a 32-dimensional Wear/Skip preference vector. Ranking takes under 1 ms for a personal collection and under 38 ms for the catalog at zero server cost for ranking. Cross-device sync stores model weights in localStorage and Supabase with 1.5-second debounced writes and last-write-wins timestamps.',
      devilFruit: { name: 'Nekusuto Nekusuto no Mi', plainTech: 'Next.js' },
      haki: { observation: ['pgvector'], armament: ['Supabase and localStorage sync'], conqueror: ['Gemini'] },
      links: { demo: 'https://rotation-two.vercel.app', repo: 'https://github.com/DarthCoder501/rotation' },
    },
    {
      id: 'johnnycheck', title: 'JohnnyCheck',
      outcome: 'Unofficial Chrome extension that shows Rate My Professors scores on St. John’s Banner 9.',
      summary: 'Unofficial Chrome extension showing Rate My Professors scores beside instructor names on St. John’s Banner 9 class results. A Cloudflare Worker matches, caches and rate-limits requests. The extension displays the result without reading session cookies or student records.',
      devilFruit: { name: 'Kakuchō Kakuchō no Mi', plainTech: 'browser extension' },
      haki: { armament: ['Cloudflare Workers', 'Wrangler', 'Vitest', 'Playwright'], observation: ['KV, matching and caching layers'] },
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
