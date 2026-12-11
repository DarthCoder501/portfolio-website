import type { IslandId } from '../content/route'
import { createVoyageEvents, type CancelCause, type EnhancementContext, type EnhancementHandle, type VoyageEventBus } from '../enhance/registry'
import {
  createBrowserClock,
  createDocumentVisibility,
  createMediaQueryPreference,
  type ClockAdapter,
  type MotionPreferenceAdapter,
  type VisibilityAdapter,
} from './preferences'

export type FallbackReason = 'reduced-motion' | 'init-error' | 'context-loss'

export interface EffectContext {
  readonly id: string
  readonly islandId?: IslandId
  readonly clock: ClockAdapter
  scheduleFrame(callback: (timestamp: number) => void): () => void
  scheduleTimeout(callback: () => void, ms: number): () => void
  reportContextLoss(): void
}

export interface MotionEffectDefinition {
  readonly id: string
  readonly islandId?: IslandId
  readonly allowReducedMotion?: boolean
  readonly start: (ctx: EffectContext) => void | (() => void)
  readonly fallback?: (reason: FallbackReason) => void
}

export interface EffectHandle {
  setVisible(visible: boolean): void
  activate(): boolean
  cancel(cause?: CancelCause): void
  dispose(): void
}

export interface MotionRuntimeOptions {
  readonly events?: VoyageEventBus
  readonly preferences?: MotionPreferenceAdapter
  readonly visibility?: VisibilityAdapter
  readonly clock?: ClockAdapter
  readonly root?: ParentNode
}

export interface MotionRuntime {
  isReducedMotion(): boolean
  isPageHidden(): boolean
  getActiveEffectId(): string | null
  register(effect: MotionEffectDefinition, options?: { readonly visible?: boolean }): EffectHandle
  cancel(cause: CancelCause): void
  dispose(): void
}

interface ManagedEffect {
  readonly def: MotionEffectDefinition
  visible: boolean
  running: boolean
  failed: boolean
  disposed: boolean
  teardown?: () => void
  readonly frames: Set<number>
  readonly timers: Set<number>
}

function syncMotionAttribute(root: ParentNode | undefined, reduced: boolean): void {
  if (!root) return
  const el = 'documentElement' in root ? (root as Document).documentElement : (root as HTMLElement)
  el.setAttribute('data-motion', reduced ? 'reduced' : 'full')
}

export function createMotionRuntime(options: MotionRuntimeOptions = {}): MotionRuntime {
  const events = options.events ?? createVoyageEvents()
  const preferences = options.preferences ?? createMediaQueryPreference()
  const visibility = options.visibility ?? createDocumentVisibility()
  const clock = options.clock ?? createBrowserClock()
  let active: ManagedEffect | null = null
  let disposed = false

  syncMotionAttribute(options.root, preferences.isReduced())

  const runFallback = (entry: ManagedEffect, reason: FallbackReason) => {
    try { entry.def.fallback?.(reason) } catch { /* keep runtime alive */ }
  }

  const stopEntry = (entry: ManagedEffect) => {
    if (!entry.running) return
    entry.running = false
    active = null
    for (const id of entry.frames) clock.cancelAnimationFrame(id)
    entry.frames.clear()
    for (const id of entry.timers) clock.clearTimeout(id)
    entry.timers.clear()
    const teardown = entry.teardown
    entry.teardown = undefined
    try { teardown?.() } catch { /* silent cleanup */ }
  }

  const startEntry = (entry: ManagedEffect): boolean => {
    if (entry.running) return true
    if (disposed || entry.disposed || entry.failed || !entry.visible || visibility.isHidden()) return false
    if (preferences.isReduced() && !entry.def.allowReducedMotion) {
      runFallback(entry, 'reduced-motion')
      return false
    }
    if (active) stopEntry(active)
    entry.running = true
    active = entry

    const ctx: EffectContext = {
      id: entry.def.id,
      islandId: entry.def.islandId,
      clock,
      scheduleFrame(cb) {
        if (!entry.running) return () => {}
        const id = clock.requestAnimationFrame((ts) => { entry.frames.delete(id); cb(ts) })
        entry.frames.add(id)
        return () => { if (entry.frames.delete(id)) clock.cancelAnimationFrame(id) }
      },
      scheduleTimeout(cb, ms) {
        if (!entry.running) return () => {}
        const id = clock.setTimeout(() => { entry.timers.delete(id); cb() }, ms)
        entry.timers.add(id)
        return () => { if (entry.timers.delete(id)) clock.clearTimeout(id) }
      },
      reportContextLoss() {
        if (entry.failed) return
        entry.failed = true
        stopEntry(entry)
        runFallback(entry, 'context-loss')
      },
    }

    try {
      const cleanup = entry.def.start(ctx)
      if (!entry.running) return false
      if (typeof cleanup === 'function') entry.teardown = cleanup
      return true
    } catch {
      entry.failed = true
      stopEntry(entry)
      runFallback(entry, 'init-error')
      return false
    }
  }

  const cancel = () => { if (active) stopEntry(active) }
  const offPref = preferences.subscribe((reduced) => {
    syncMotionAttribute(options.root, reduced)
    events.emit('motion:change', { reduced })
    if (reduced && active && !active.def.allowReducedMotion) {
      const stopped = active
      stopEntry(stopped)
      runFallback(stopped, 'reduced-motion')
    }
  })
  const offVis = visibility.subscribe((hidden) => {
    events.emit('visibility:change', { hidden })
    if (hidden && active) stopEntry(active)
  })
  const offRoute = events.on('route:select', cancel)
  const offCancel = events.on('effect:cancel', cancel)

  return {
    isReducedMotion: () => preferences.isReduced(),
    isPageHidden: () => visibility.isHidden(),
    getActiveEffectId: () => active?.def.id ?? null,
    register(def, regOptions) {
      const entry: ManagedEffect = {
        def, visible: Boolean(regOptions?.visible), running: false, failed: false, disposed: false,
        frames: new Set(), timers: new Set(),
      }
      if (entry.visible) startEntry(entry)
      return {
        setVisible(visible) {
          if (disposed || entry.disposed) return
          entry.visible = visible
          if (visible) startEntry(entry)
          else stopEntry(entry)
        },
        activate: () => startEntry(entry),
        cancel: () => stopEntry(entry),
        dispose() { entry.disposed = true; stopEntry(entry) },
      }
    },
    cancel,
    dispose() {
      disposed = true
      if (active) stopEntry(active)
      offPref(); offVis(); offRoute(); offCancel()
      if (!options.preferences) preferences.dispose()
      if (!options.visibility) visibility.dispose()
    },
  }
}

export function mount(ctx: EnhancementContext): EnhancementHandle {
  const runtime = createMotionRuntime({ events: ctx.events, root: ctx.root })
  return { cancel: runtime.cancel, dispose: runtime.dispose }
}
