import { expect, test } from 'vitest'
import { DEVIL_FRUIT_GLOSSARY, FRUIT_CLASSES, devilFruitGlossary, fruitClasses } from '../../src/content/devil-fruits'
import { HAKI_TAXONOMY, hakiTaxonomy, validateProjectLore } from '../../src/content/lore-rules'
import { ContractValidationError } from '../../src/content/schema'

const FIXTURE = [
  { key: 'python', name: 'Hebi Hebi no Mi, Model: Python', plainTech: 'Python', note: 'hebi = snake; Model: Python avoids bare canon Hebi Hebi' },
  { key: 'typescript', name: 'Taipu Taipu no Mi', plainTech: 'TypeScript' },
  { key: 'react', name: 'Reakuto Reakuto no Mi', plainTech: 'React' },
  { key: 'nextjs', name: 'Nekusuto Nekusuto no Mi', plainTech: 'Next.js', note: 'Used on Rotation' },
  { key: 'fastapi', name: 'Haya Haya no Mi', plainTech: 'FastAPI', note: 'haya = fast' },
  { key: 'tailwind', name: 'Oikaze Oikaze no Mi', plainTech: 'Tailwind CSS', note: 'oikaze = tailwind' },
  { key: 'pytorch', name: 'Taimatsu Taimatsu no Mi', plainTech: 'PyTorch', note: 'taimatsu = torch' },
  { key: 'pinecone', name: 'Matsu Matsu no Mi', plainTech: 'Pinecone', note: 'matsu = pine' },
  { key: 'gemini', name: 'Futago Futago no Mi', plainTech: 'Gemini', note: 'futago = twins' },
  { key: 'embeddings', name: 'Bekutoru Bekutoru no Mi', plainTech: 'Embeddings / vectors', note: 'Used on TheOneRec' },
  { key: 'pyspark', name: 'Hibana Hibana no Mi', plainTech: 'PySpark', note: 'hibana = spark' },
  { key: 'databricks', name: 'Renga Renga no Mi', plainTech: 'Databricks', note: 'renga = brick' },
  { key: 'docker', name: 'Kontena Kontena no Mi', plainTech: 'Docker', note: 'kontena = container' },
  { key: 'cloud', name: 'Kuraudo Kuraudo no Mi', plainTech: 'Cloud (AWS, Cloudflare)', note: 'Avoids canon Kumo Kumo' },
  { key: 'transformers', name: 'Henshin Henshin no Mi', plainTech: 'Transformers', note: 'henshin = transform' },
  { key: 'browser-extension', name: 'Kakuchō Kakuchō no Mi', plainTech: 'Browser extension', note: 'kakuchō = extension; used on JohnnyCheck' },
]

function expectErr(fn: () => unknown, field: string, messagePart: string) {
  let caught: unknown
  try { fn() } catch (error) { caught = error }
  expect(caught).toBeInstanceOf(ContractValidationError)
  const err = caught as ContractValidationError
  expect([err.field, err.message.includes(`${field}: `), err.message.includes(messagePart)]).toEqual([field, true, true])
}

const haki = { armament: ['Vitest'] }

test('C05-1+ glossary matches the sixteen-row fixture, macrons, Model: Python, meanings, and class definitions', () => {
  const glossary = devilFruitGlossary()
  const classes = fruitClasses()
  expect([glossary, DEVIL_FRUIT_GLOSSARY, classes, FRUIT_CLASSES]).toEqual([FIXTURE, FIXTURE, { Logia: 'infrastructure & data', Zoan: 'models & animals', Paramecia: 'tools' }, { Logia: 'infrastructure & data', Zoan: 'models & animals', Paramecia: 'tools' }])
  expect([glossary.find((row) => row.key === 'python')?.name, glossary.find((row) => row.key === 'browser-extension')?.name]).toEqual(['Hebi Hebi no Mi, Model: Python', 'Kakuchō Kakuchō no Mi'])
  expect(glossary.filter((row) => row.note !== undefined).map((row) => row.key)).toEqual(['python', 'nextjs', 'fastapi', 'tailwind', 'pytorch', 'pinecone', 'gemini', 'embeddings', 'pyspark', 'databricks', 'docker', 'cloud', 'transformers', 'browser-extension'])
  expect(glossary.filter((row) => !('note' in row)).map((row) => row.key)).toEqual(['typescript', 'react'])
  expect([Object.isFrozen(glossary), Object.isFrozen(classes), glossary.every((row) => Object.isFrozen(row) && !('fruitClass' in row))]).toEqual([true, true, true])
  for (const row of FIXTURE) {
    const lore = validateProjectLore({ fruits: [{ name: ` ${row.name} `, plainTech: ` ${row.plainTech} ` }], haki })
    expect([lore.fruit.name, lore.fruit.plainTech, 'fruitClass' in lore.fruit]).toEqual([row.name, row.plainTech, false])
  }
})

test('C05-1− rejects canon names, a non-doubled name, a blank technology label, and an unknown class', () => {
  const fruit = { name: 'Taipu Taipu no Mi', plainTech: 'TypeScript' }
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: '  Kumo Kumo no Mi  ' }], haki }), 'fruits[0].name', 'canon fruit name')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: ' Hebi Hebi no Mi ' }], haki }), 'fruits[0].name', 'canon fruit name')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'hebi hebi no Mi' }], haki }), 'fruits[0].name', 'canon fruit name')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'Kumo Kumo no Mi, Model: Cloud' }], haki }), 'fruits[0].name', 'canon fruit name')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'Kumo Kumo no Mi , Model: Cloud' }], haki }), 'fruits[0].name', 'canon fruit name')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'Reakuto Reakuto' }], haki }), 'fruits[0].name', 'doubled word and no Mi required')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'xTaipu Taipu no Mi' }], haki }), 'fruits[0].name', 'doubled word and no Mi required')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, name: 'Taipu Taipu no Mi extra' }], haki }), 'fruits[0].name', 'doubled word and no Mi required')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, plainTech: '   ' }], haki }), 'fruits[0].plainTech', 'required text')
  expectErr(() => validateProjectLore({ fruits: [{ ...fruit, fruitClass: 'Ancient' }], haki }), 'fruits[0].fruitClass', 'unknown fruit class')
})

test('C05-2+ returns lore and plain Haki labels for three categories and for only two', () => {
  const taxonomy = hakiTaxonomy()
  expect([taxonomy, HAKI_TAXONOMY]).toEqual([{
    armament: { lore: 'Busoshoku', functional: 'Armament Haki', scope: 'infrastructure, hosting, hardening and testing' },
    observation: { lore: 'Kenbunshoku', functional: 'Observation Haki', scope: 'search, retrieval, matching and caching' },
    conqueror: { lore: 'Haoshoku', functional: 'Conqueror’s Haki', scope: 'LLMs' },
  }, taxonomy])
  const three = validateProjectLore({
    fruits: [{ name: 'Bekutoru Bekutoru no Mi', plainTech: ' Embeddings / vectors ', fruitClass: 'Logia' }],
    haki: { conqueror: [' Gemini '], observation: ['cross-encoder reranker'], armament: ['Modal', 'FastAPI'] },
  })
  expect(three).toEqual({
    fruit: { name: 'Bekutoru Bekutoru no Mi', plainTech: 'Embeddings / vectors', fruitClass: 'Logia' },
    haki: [
      { key: 'armament', lore: 'Busoshoku', functional: 'Armament Haki', tools: ['Modal', 'FastAPI'] },
      { key: 'observation', lore: 'Kenbunshoku', functional: 'Observation Haki', tools: ['cross-encoder reranker'] },
      { key: 'conqueror', lore: 'Haoshoku', functional: 'Conqueror’s Haki', tools: ['Gemini'] },
    ],
  })
  const two = validateProjectLore({
    fruits: [{ name: 'Kakuchō Kakuchō no Mi', plainTech: 'browser extension', fruitClass: 'Paramecia' }],
    haki: { armament: ['Cloudflare Workers'], observation: ['KV'] },
  })
  expect([two.haki.map((group) => [group.key, group.lore, group.functional]), two.fruit.fruitClass, Object.isFrozen(two), Object.isFrozen(two.fruit), Object.isFrozen(two.haki), two.haki.every((group) => Object.isFrozen(group) && Object.isFrozen(group.tools))]).toEqual([[['armament', 'Busoshoku', 'Armament Haki'], ['observation', 'Kenbunshoku', 'Observation Haki']], 'Paramecia', true, true, true, true])
  expect([Object.isFrozen(taxonomy), Object.isFrozen(taxonomy.armament), Object.isFrozen(taxonomy.observation), Object.isFrozen(taxonomy.conqueror)]).toEqual([true, true, true, true])
})

test('C05-2− rejects zero fruits, two fruits, an empty tool list, a duplicate tool, and an unknown Haki category', () => {
  const fruit = { name: 'Nekusuto Nekusuto no Mi', plainTech: 'Next.js' }
  const other = { name: 'Taipu Taipu no Mi', plainTech: 'TypeScript' }
  expectErr(() => validateProjectLore({ fruits: [], haki }), 'fruits', 'exactly one Devil Fruit required')
  expectErr(() => validateProjectLore({ fruits: [fruit, other], haki }), 'fruits', 'exactly one Devil Fruit required')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { armament: [] } }), 'haki.armament', 'at least one tool required')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { armament: ['Vitest'], observation: ['Vitest'] } }), 'haki.observation[0]', 'duplicate tool')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { nope: ['Vitest'] } }), 'haki.nope', 'unknown Haki category')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { armament: ['Next.js'] } }), 'haki.armament[0]', 'duplicate tool')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { armament: ['  '] } }), 'haki.armament[0]', 'required text')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: {} }), 'haki', 'at least one Haki category required')
  expectErr(() => validateProjectLore({ fruits: [fruit], haki: { armament: ['Vitest'], observation: ['vitest'] } }), 'haki.observation[0]', 'duplicate tool')
  expectErr(() => validateProjectLore({ fruits: [{ name: 'Hebi Hebi no Mi, Model: Python', plainTech: 'Python' }], haki: { armament: ['python'] } }), 'haki.armament[0]', 'duplicate tool')
})
