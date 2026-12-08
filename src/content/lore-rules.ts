import { fruitClasses, type FruitClass } from './devil-fruits'
import { ContractValidationError, HAKI_CATEGORY_KEYS, isHakiCategoryKey, requireText, type HakiCategoryKey } from './schema'

export function hakiTaxonomy() {
  return Object.freeze({
    armament: Object.freeze({ lore: 'Busoshoku', functional: 'Armament Haki', scope: 'infrastructure, hosting, hardening and testing' }),
    observation: Object.freeze({ lore: 'Kenbunshoku', functional: 'Observation Haki', scope: 'search, retrieval, matching and caching' }),
    conqueror: Object.freeze({ lore: 'Haoshoku', functional: 'Conqueror’s Haki', scope: 'LLMs' }),
  })
}
export const HAKI_TAXONOMY = hakiTaxonomy()

export interface LoreFruitInput {
  readonly name: string
  readonly plainTech: string
  readonly fruitClass?: string
}
export interface ProjectLoreInput {
  readonly fruits: readonly LoreFruitInput[]
  readonly haki: Readonly<Partial<Record<string, readonly string[]>>>
}
export interface ValidatedFruit {
  readonly name: string
  readonly plainTech: string
  readonly fruitClass?: FruitClass
}
export interface ValidatedHakiGroup {
  readonly key: HakiCategoryKey
  readonly lore: string
  readonly functional: string
  readonly tools: readonly string[]
}

export function isFruitClass(value: string): value is FruitClass {
  return (Object.keys(fruitClasses()) as readonly string[]).includes(value)
}

export function validateFruitName(name: string, field: string): string {
  const doubled = /^(\p{L}+) \1 no Mi(?:, Model: \p{L}+)?$/u
  const value = requireText(name, field)
  if (value === 'Kumo Kumo no Mi' || value === 'Hebi Hebi no Mi') throw new ContractValidationError(field, 'canon fruit name')
  if (!doubled.test(value)) throw new ContractValidationError(field, 'doubled word and no Mi required')
  return value
}

function optionalClass(value: string | undefined, field: string): FruitClass | undefined {
  if (value === undefined) return undefined
  if (!isFruitClass(value)) throw new ContractValidationError(field, 'unknown fruit class')
  return value
}

/** One core fruit, optional class, and Haki tools with both lore and plain labels. */
export function validateProjectLore(input: ProjectLoreInput): { readonly fruit: ValidatedFruit; readonly haki: readonly ValidatedHakiGroup[] } {
  if (input.fruits.length !== 1) throw new ContractValidationError('fruits', 'exactly one Devil Fruit required')
  const source = input.fruits[0]
  const plainTech = requireText(source.plainTech, 'fruits[0].plainTech')
  const fruitClass = optionalClass(source.fruitClass, 'fruits[0].fruitClass')
  const fruit = Object.freeze({
    name: validateFruitName(source.name, 'fruits[0].name'),
    plainTech,
    ...(fruitClass === undefined ? {} : { fruitClass }),
  })
  for (const key of Object.keys(input.haki)) {
    if (!isHakiCategoryKey(key)) throw new ContractValidationError(`haki.${key}`, 'unknown Haki category')
  }
  const seen = new Set<string>()
  const haki: ValidatedHakiGroup[] = []
  const taxonomy = hakiTaxonomy()
  for (const key of HAKI_CATEGORY_KEYS) {
    const tools = input.haki[key]
    if (tools === undefined) continue
    if (tools.length === 0) throw new ContractValidationError(`haki.${key}`, 'at least one tool required')
    const tax = taxonomy[key]
    haki.push(Object.freeze({
      key,
      lore: tax.lore,
      functional: tax.functional,
      tools: Object.freeze(tools.map((tool, index) => {
        const text = requireText(tool, `haki.${key}[${index}]`)
        if (text === plainTech || seen.has(text)) throw new ContractValidationError(`haki.${key}[${index}]`, 'duplicate tool')
        seen.add(text)
        return text
      })),
    }))
  }
  return Object.freeze({ fruit, haki: Object.freeze(haki) })
}
