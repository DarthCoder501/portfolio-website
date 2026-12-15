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
  emit<K extends keyof VoyageEventMap>(type: K, detail: VoyageEventMap[K]): number
  clear(): void
}
export interface EnhancementContext { readonly key: EnhancementKey; readonly root: ParentNode; readonly events: VoyageEventBus }
export interface EnhancementHandle { readonly cancel?: (cause: CancelCause) => void; readonly dispose?: () => void }
export interface EnhancementModule { readonly mount: (ctx: EnhancementContext) => EnhancementHandle | void }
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
      const set = listeners.get(type)
      if (!set) return 0
      let errors = 0
      for (const listener of [...set]) {
        if (listeners.get(type) !== set || !set.has(listener)) continue
        try { (listener as (payload: typeof detail) => void)(detail) } catch { errors += 1 }
      }
      return errors
    },
    clear() { listeners.clear() },
  }
}

export function getEnhancementEntryPaths(): Readonly<Record<EnhancementKey, string>> {
  return Object.freeze({
    nav: '../navigation/pose.ts', dialog: '../navigation/map-dialog.ts', history: '../navigation/history.ts',
    runtime: '../motion/runtime.ts', hat: './hat.ts', 'project-cylinder': './project-cylinder.ts',
    'project-flip': './project-flip.ts', 'project-gesture': './project-gesture.ts',
  })
}
const DISCOVERED_LOADERS = import.meta.glob([
  '../navigation/{pose,map-dialog,history}.ts', '../motion/runtime.ts', './{hat,project-cylinder,project-flip,project-gesture}.ts',
]) as Readonly<Record<string, EnhancementLoader>>

export function createDefaultEnhancements(loaders: Readonly<Record<string, EnhancementLoader>> = DISCOVERED_LOADERS): EnhancementRegistry {
  const paths = getEnhancementEntryPaths()
  const registry: Partial<Record<EnhancementKey, EnhancementLoader>> = {}
  for (const key of ENHANCEMENT_KEYS) {
    const loader = loaders[paths[key]]
    if (loader) registry[key] = loader
  }
  return Object.freeze(registry)
}

export function collectRequestedKeys(root: ParentNode, explicitKeys?: readonly string[]) {
  const raw = explicitKeys ? [...explicitKeys] : [...getDocumentEnhancementKeys(), ...[...root.querySelectorAll('[data-enhance]')].flatMap((el) => el.getAttribute('data-enhance')!.split(/\s/))]
  const known: EnhancementKey[] = []; const unknown: string[] = []; const seen = new Set<string>()
  for (const token of raw) {
    if (!token || seen.has(token)) continue
    seen.add(token)
    if (isEnhancementKey(token)) known.push(token)
    else unknown.push(token)
  }
  return { known, unknown }
}

/** Load independently. Cancel and dispose handles in reverse mount order. */
export async function mountEnhancements(
  root: ParentNode,
  registry: EnhancementRegistry = createDefaultEnhancements(),
  options: { readonly keys?: readonly string[]; readonly events?: VoyageEventBus } = {},
): Promise<EnhancementSession> {
  const events = options.events ?? createVoyageEvents()
  const { known, unknown } = collectRequestedKeys(root, options.keys)
  const mounted: EnhancementKey[] = []; const failed: EnhancementKey[] = []; const handles = new Set<EnhancementHandle>(); const releases: Array<() => void> = []
  await Promise.allSettled(
    known.map(async (key) => {
      const loader = registry[key]
      if (!loader) return
      const unsubs = new Set<() => void>()
      const release = () => { for (const off of [...unsubs]) { unsubs.delete(off); try { off() } catch { /* keep releasing */ } } }
      let dead = false; const close = () => { dead = true; release() }; releases.push(close)
      const scopedEvents: VoyageEventBus = {
        // The wrapper gives each mount its own listener identity, so rollback never removes another module's callback.
        on(type, listener) { if (dead) return () => {}; const off = events.on(type, (detail) => listener(detail)); unsubs.add(off); return () => { if (unsubs.delete(off)) off() } },
        emit: (type, detail) => (dead ? 0 : events.emit(type, detail)),
        clear: release,
      }
      try {
        const mod = await loader()
        const handle = mod.mount({ key, root, events: scopedEvents })
        mounted.push(key)
        if (handle) handles.add(handle)
      } catch {
        failed.push(key)
        close()
      }
    }),
  )

  let disposed = false; let cancelling = false
  const runCancel = (cause: CancelCause): number => {
    const disposing = disposed
    cancelling = true
    let errors = 0
    try { errors += events.emit('effect:cancel', { cause }) } catch { errors += 1 }
    for (const handle of [...handles].reverse()) {
      if (disposed !== disposing) break
      try { handle.cancel?.(cause) } catch { errors += 1 }
    }
    cancelling = false
    return errors
  }
  const cancel = (cause: CancelCause): number => (disposed || cancelling ? 0 : runCancel(cause))
  const dispose = (): number => {
    if (disposed) return 0
    disposed = true
    let errors = runCancel('dispose')
    for (const handle of [...handles].reverse()) { try { handle.dispose?.() } catch { errors += 1 } }
    for (const close of releases) close()
    if (!options.events) events.clear() // a caller-supplied bus keeps its own listeners
    return errors
  }
  return { mounted, failed, ignored: unknown, events, cancel, dispose }
}
