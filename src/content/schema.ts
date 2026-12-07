export class ContractValidationError extends Error {
  readonly field: string
  constructor(field: string, reason: string) { super(`${field}: ${reason}`); this.name = 'ContractValidationError'; this.field = field }
}

export const HAKI_CATEGORY_KEYS = Object.freeze(['armament', 'observation', 'conqueror'] as const)
export type HakiCategoryKey = (typeof HAKI_CATEGORY_KEYS)[number]
export const BOUNTY_LADDER = Object.freeze(['30M', '100M', '300M', '400M', '500M', '1.5B', '3B'] as const)
export type BountyRung = (typeof BOUNTY_LADDER)[number]
export function isHakiCategoryKey(value: string): value is HakiCategoryKey { return (HAKI_CATEGORY_KEYS as readonly string[]).includes(value) }

export function requireText(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) throw new ContractValidationError(field, 'required text')
  return value.trim()
}
/** Absent optional fields must be omitted (`undefined`), never blank strings. */
export function optionalText(value: string | undefined, field: string): string | undefined { return value === undefined ? undefined : requireText(value, field) }
function requireTextList(values: readonly string[] | undefined, field: string): readonly string[] {
  if (!Array.isArray(values) || values.length === 0) throw new ContractValidationError(field, 'at least one entry required')
  return Object.freeze(values.map((entry, index) => requireText(entry, `${field}[${index}]`)))
}
function hasControlOrSpace(value: string): boolean {
  for (const char of value) { const code = char.charCodeAt(0); if (code <= 0x20 || code === 0x7f) return true }
  return false
}

/** Allows `https:` URLs (no credentials) and root-relative `/…` asset paths (excluding `//`, `/public`, `.`, `..`). */
export function validateSafeHref(value: string, field: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new ContractValidationError(field, 'href required')
  if (hasControlOrSpace(value)) throw new ContractValidationError(field, 'href contains whitespace or control characters')
  if (value.startsWith('/')) {
    const segments = value.slice(1).split('/')
    if (segments[0] === 'public' || segments.some((part) => part === '.' || part === '..' || !/^[A-Za-z0-9._-]+$/.test(part))) {
      throw new ContractValidationError(field, 'invalid root-relative asset path')
    }
    return value
  }
  let parsed: URL
  try { parsed = new URL(value) } catch { throw new ContractValidationError(field, 'invalid URL') }
  if (parsed.protocol !== 'https:') throw new ContractValidationError(field, `unsafe href scheme "${parsed.protocol}"`)
  if (!value.toLowerCase().startsWith('https://') || value[8] === '/' || value.includes('\\')) throw new ContractValidationError(field, 'invalid URL')
  if (parsed.username.length > 0 || parsed.password.length > 0) throw new ContractValidationError(field, 'URL credentials not allowed')
  return value
}
export function optionalSafeHref(value: string | undefined, field: string): string | undefined { return value === undefined ? undefined : validateSafeHref(value, field) }
function validateExternalHref(value: string, field: string): string {
  const href = validateSafeHref(value, field)
  if (href.startsWith('/')) throw new ContractValidationError(field, 'external https URL required')
  return href
}
function requireUniqueCollection<T extends { readonly id: string }>(items: readonly T[], collection: string): readonly T[] {
  if (!Array.isArray(items) || items.length === 0) throw new ContractValidationError(collection, 'at least one entry required')
  const seen = new Set<string>()
  items.forEach((item, index) => {
    const id = requireText(item.id, `${collection}[${index}].id`)
    if (seen.has(id)) throw new ContractValidationError(`${collection}[${index}].id`, `duplicate id "${id}"`)
    seen.add(id)
  })
  return items
}

export interface EducationBackground {
  readonly hometown: string; readonly firstGenerationStudent: boolean; readonly university: string
  readonly major: string; readonly gpa: string; readonly expectedGraduation: string; readonly featuredProjectExample: string
}
export interface IdentityLinks { readonly resume: string; readonly github: string; readonly linkedin: string }
export interface PublicIdentity {
  readonly name: string; readonly pitch: string; readonly pitchIsEditorialDraft: boolean
  readonly targetRoles: readonly string[]; readonly background: Readonly<EducationBackground>; readonly email: string; readonly links: Readonly<IdentityLinks>
}
export function defineIdentity(input: PublicIdentity): Readonly<PublicIdentity> {
  const email = requireText(input.email, 'identity.email')
  const at = email.indexOf('@')
  if (at <= 0 || email.indexOf('.', at + 2) === -1 || email.endsWith('.') || hasControlOrSpace(email)) throw new ContractValidationError('identity.email', 'invalid email')
  const resume = validateSafeHref(input.links.resume, 'identity.links.resume')
  if (!resume.startsWith('/') || !resume.endsWith('.pdf')) throw new ContractValidationError('identity.links.resume', 'resume must be a root-relative .pdf path')
  return Object.freeze({
    name: requireText(input.name, 'identity.name'), pitch: requireText(input.pitch, 'identity.pitch'),
    pitchIsEditorialDraft: input.pitchIsEditorialDraft, targetRoles: requireTextList(input.targetRoles, 'identity.targetRoles'),
    background: Object.freeze({
      hometown: requireText(input.background.hometown, 'identity.background.hometown'), firstGenerationStudent: input.background.firstGenerationStudent,
      university: requireText(input.background.university, 'identity.background.university'), major: requireText(input.background.major, 'identity.background.major'),
      gpa: requireText(input.background.gpa, 'identity.background.gpa'), expectedGraduation: requireText(input.background.expectedGraduation, 'identity.background.expectedGraduation'),
      featuredProjectExample: requireText(input.background.featuredProjectExample, 'identity.background.featuredProjectExample'),
    }),
    email,
    links: Object.freeze({ resume, github: validateExternalHref(input.links.github, 'identity.links.github'), linkedin: validateExternalHref(input.links.linkedin, 'identity.links.linkedin') }),
  })
}

export interface RoleRecord {
  readonly id: string; readonly employer: string; readonly role: string; readonly dates: string
  readonly epithet: string; readonly bounty: BountyRung; readonly highlights: readonly string[]
}
export function defineRoles(roles: readonly RoleRecord[]): readonly Readonly<RoleRecord>[] {
  return Object.freeze(requireUniqueCollection(roles, 'roles').map((entry, index) => {
    const prefix = `roles[${index}]`
    if (!(BOUNTY_LADDER as readonly string[]).includes(entry.bounty)) throw new ContractValidationError(`${prefix}.bounty`, `unknown bounty rung "${String(entry.bounty)}"`)
    return Object.freeze({
      id: entry.id.trim(), employer: requireText(entry.employer, `${prefix}.employer`), role: requireText(entry.role, `${prefix}.role`),
      dates: requireText(entry.dates, `${prefix}.dates`), epithet: requireText(entry.epithet, `${prefix}.epithet`),
      bounty: entry.bounty, highlights: requireTextList(entry.highlights, `${prefix}.highlights`),
    })
  }))
}

export interface AwardRecord { readonly id: string; readonly title: string; readonly distinction: string; readonly date?: string }
export function defineAwards(awards: readonly AwardRecord[]): readonly Readonly<AwardRecord>[] {
  return Object.freeze(requireUniqueCollection(awards, 'awards').map((entry, index) => {
    const prefix = `awards[${index}]`
    const date = optionalText(entry.date, `${prefix}.date`)
    return Object.freeze({ id: entry.id.trim(), title: requireText(entry.title, `${prefix}.title`), distinction: requireText(entry.distinction, `${prefix}.distinction`), ...(date === undefined ? {} : { date }) })
  }))
}

export interface ProjectLinks { readonly repo: string; readonly demo?: string; readonly recording?: string }
export interface ProjectDevilFruit { readonly name: string; readonly plainTech: string }
export type ProjectHakiMap = Readonly<Partial<Record<HakiCategoryKey, readonly string[]>>>
export interface ProjectRecord {
  readonly id: string; readonly title: string; readonly summary: string; readonly outcome: string
  readonly devilFruit: Readonly<ProjectDevilFruit>; readonly haki: ProjectHakiMap; readonly links: Readonly<ProjectLinks>; readonly nonAffiliation?: string
}
export function validateProject(project: ProjectRecord, field = 'project'): Readonly<ProjectRecord> {
  const haki: Partial<Record<HakiCategoryKey, readonly string[]>> = {}
  for (const key of Object.keys(project.haki)) {
    if (!isHakiCategoryKey(key)) throw new ContractValidationError(`${field}.haki.${key}`, 'unknown Haki category')
    const tools = project.haki[key]
    if (tools !== undefined) haki[key] = requireTextList(tools, `${field}.haki.${key}`)
  }
  if (Object.keys(haki).length === 0) throw new ContractValidationError(`${field}.haki`, 'at least one Haki category required')
  const repo = validateExternalHref(project.links.repo, `${field}.links.repo`)
  const demo = optionalSafeHref(project.links.demo, `${field}.links.demo`)
  const recording = optionalSafeHref(project.links.recording, `${field}.links.recording`)
  const nonAffiliation = optionalText(project.nonAffiliation, `${field}.nonAffiliation`)
  return Object.freeze({
    id: requireText(project.id, `${field}.id`), title: requireText(project.title, `${field}.title`),
    summary: requireText(project.summary, `${field}.summary`), outcome: requireText(project.outcome, `${field}.outcome`),
    devilFruit: Object.freeze({ name: requireText(project.devilFruit.name, `${field}.devilFruit.name`), plainTech: requireText(project.devilFruit.plainTech, `${field}.devilFruit.plainTech`) }),
    haki: Object.freeze(haki), links: Object.freeze({ repo, ...(demo === undefined ? {} : { demo }), ...(recording === undefined ? {} : { recording }) }),
    ...(nonAffiliation === undefined ? {} : { nonAffiliation }),
  })
}
export function defineProjects(projects: readonly ProjectRecord[]): readonly Readonly<ProjectRecord>[] {
  return Object.freeze(requireUniqueCollection(projects, 'projects').map((project, index) => validateProject(project, `projects[${index}]`)))
}
