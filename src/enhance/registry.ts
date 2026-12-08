import type { IslandId } from '../content/route'

export const ENHANCEMENT_KEYS = Object.freeze([
  'nav', 'dialog', 'history', 'runtime', 'hat', 'project-cylinder', 'project-flip', 'project-gesture',
] as const)
export type EnhancementKey = (typeof ENHANCEMENT_KEYS)[number]
export type CancelCause = 'skip' | 'route' | 'reduced-motion' | 'hidden' | 'dispose'

export interface VoyageEventMap {
  readonly 'island:change': { readonly islandId: IslandId }
  readonly 'route:select': { readonly islandId: IslandId; readonly source: 'map' | 'hash' | 'skip' | 'history' }
  readonly 'effect:cancel': { readonly cause: CancelCause; readonly islandId?: IslandId }
  readonly 'motion:change': { readonly reduced: boolean }
  readonly 'visibility:change': { readonly hidden: boolean }
}
export interface VoyageEventBus {
  on<K extends keyof VoyageEventMap>(type: K, listener: (detail: VoyageEventMap[K]) => void): () => void
  emit<K extends keyof VoyageEventMap>(type: K, detail: VoyageEventMap[K]): void
  clear(): void
}
export interface EnhancementContext { readonly key: EnhancementKey; readonly root: ParentNode; readonly events: VoyageEventBus }
export interface EnhancementHandle { readonly cancel?: (cause: CancelCause) => void; readonly dispose?: () => void }
export interface EnhancementModule { readonly mount?: (ctx: EnhancementContext) => EnhancementHandle | void }
export type EnhancementLoader = () => Promise<EnhancementModule>
export type EnhancementRegistry = Partial<Record<EnhancementKey, EnhancementLoader>>
export interface EnhancementSession {
  readonly mounted: readonly EnhancementKey[]; readonly failed: readonly EnhancementKey[]; readonly ignored: readonly string[]
  readonly events: VoyageEventBus; cancel(cause: CancelCause): number; dispose(): number
}

export function getDocumentEnhancementKeys(): readonly EnhancementKey[] { return ENHANCEMENT_KEYS.slice(0, 5) }
export function isEnhancementKey(value: string): value is EnhancementKey { return (ENHANCEMENT_KEYS as readonly string[]).includes(value) }

export function createVoyageEvents(): VoyageEventBus {
  const listeners = new Map<keyof VoyageEventMap, Set<(detail: never) => void>>()
  return {
    on(type, listener) {
      let set = listeners.get(type)
      if (!set) { set = new Set(); listeners.set(type, set) }
      set.add(listener as (detail: never) => void)
      return () => { set.delete(listener as (detail: never) => void) }
    },
    emit(type, detail) {
      for (const listener of [...(listeners.get(type) ?? [])]) (listener as (payload: typeof detail) => void)(detail)
    },
    clear() { listeners.clear() },
  }
}

export function createDefaultEnhancements(): EnhancementRegistry {
  const noop: EnhancementLoader = async () => ({})
  return Object.freeze({
    nav: noop, dialog: noop, history: noop, runtime: noop,
    hat: noop, 'project-cylinder': noop, 'project-flip': noop, 'project-gesture': noop,
  })
}

export function collectRequestedKeys(root: ParentNode, explicitKeys?: readonly string[]) {
  const raw: string[] = explicitKeys ? [...explicitKeys] : [...getDocumentEnhancementKeys()]
  if (!explicitKeys) {
    for (const el of root.querySelectorAll('[data-enhance]')) raw.push(...el.getAttribute('data-enhance')!.split(/\s/))
  }
  const known: EnhancementKey[] = []
  const unknown: string[] = []
  const seen = new Set<string>()
  for (const token of raw) {
    if (!token || seen.has(token)) continue
    seen.add(token)
    if (isEnhancementKey(token)) known.push(token)
    else unknown.push(token)
  }
  return { known, unknown }
}

/**
 * Lifecycle order:
 * 1. Mount: each known key loads independently and mounts at most once; one failure never blocks others.
 * 2. Cancel: emits `effect:cancel` and invokes `handle.cancel(cause)` in reverse mount order (LIFO).
 * 3. Dispose: runs `cancel('dispose')`, then `handle.dispose()` in reverse mount order, then clears events.
 */
export async function mountEnhancements(
  root: ParentNode,
  registry: EnhancementRegistry = createDefaultEnhancements(),
  options: { readonly keys?: readonly string[]; readonly events?: VoyageEventBus } = {},
): Promise<EnhancementSession> {
  const events = options.events ?? createVoyageEvents()
  const { known, unknown } = collectRequestedKeys(root, options.keys)
  const mounted: EnhancementKey[] = []
  const failed: EnhancementKey[] = []
  const results = await Promise.allSettled(
    known.map(async (key) => {
      const loader = registry[key]
      if (!loader) return undefined
      const mod = await loader()
      return mod.mount?.({ key, root, events }) ?? undefined
    }),
  )
  const handles = results
    .map((result, index) => {
      const key = known[index]
      if (result.status === 'fulfilled') { mounted.push(key); return result.value }
      failed.push(key)
      return undefined
    })
    .filter((handle): handle is EnhancementHandle => handle !== undefined)

  let disposed = false
  const cancel = (cause: CancelCause): number => {
    if (disposed) return 0
    events.emit('effect:cancel', { cause })
    let errors = 0
    for (const handle of [...handles].reverse()) { try { handle.cancel?.(cause) } catch { errors += 1 } }
    return errors
  }
  const dispose = (): number => {
    if (disposed) return 0
    let errors = cancel('dispose')
    disposed = true
    for (const handle of [...handles].reverse()) { try { handle.dispose?.() } catch { errors += 1 } }
    events.clear()
    return errors
  }
  return { mounted, failed, ignored: unknown, events, cancel, dispose }
}
