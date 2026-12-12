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
  failed: boolean
  disposed: boolean
}

interface Activation {
  readonly entry: ManagedEffect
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
  let active: Activation | null = null
  let settling = false
  let disposed = false

  syncMotionAttribute(options.root, preferences.isReduced())

  const noop = () => {}
  const runFallback = (entry: ManagedEffect, reason: FallbackReason) => {
    try { (entry.def.fallback ?? noop)(reason) } catch { /* keep runtime alive */ }
  }

  const cleanup = (dispose: (() => void) | void) => {
    const wasSettling = settling
    settling = true
    try { (dispose ?? noop)() } catch { /* silent cleanup */ }
    settling = wasSettling
  }

  const stopEntry = (entry: ManagedEffect) => {
    const run = active
    if (run?.entry !== entry) return
    active = null
    for (const id of run.frames) clock.cancelAnimationFrame(id)
    run.frames.clear()
    for (const id of run.timers) clock.clearTimeout(id)
    run.timers.clear()
    cleanup(run.teardown)
  }

  const canStart = (entry: ManagedEffect): boolean => {
    if (settling || disposed || entry.disposed || entry.failed || !entry.visible || visibility.isHidden()) return false
    if (preferences.isReduced() && !entry.def.allowReducedMotion) {
      runFallback(entry, 'reduced-motion')
      return false
    }
    return true
  }

  const startEntry = (entry: ManagedEffect): boolean => {
    if (active?.entry === entry) return true
    if (!canStart(entry)) return false
    if (active) {
      stopEntry(active.entry)
      // Outgoing cleanup can change visibility, preferences or dispose the runtime.
      if (!canStart(entry)) return false
    }
    const run: Activation = { entry, frames: new Set(), timers: new Set() }
    active = run

    const fail = (reason: FallbackReason) => {
      if (active !== run) return
      entry.failed = true
      stopEntry(entry)
      runFallback(entry, reason)
    }

    const ctx: EffectContext = {
      id: entry.def.id,
      islandId: entry.def.islandId,
      clock,
      scheduleFrame(cb) {
        if (active !== run) return noop
        const id = clock.requestAnimationFrame((ts) => { run.frames.delete(id); cb(ts) })
        run.frames.add(id)
        return () => { if (run.frames.delete(id)) clock.cancelAnimationFrame(id) }
      },
      scheduleTimeout(cb, ms) {
        if (active !== run) return noop
        const id = clock.setTimeout(() => { run.timers.delete(id); cb() }, ms)
        run.timers.add(id)
        return () => { if (run.timers.delete(id)) clock.clearTimeout(id) }
      },
      reportContextLoss: () => fail('context-loss'),
    }

    try {
      const dispose = entry.def.start(ctx)
      if (active !== run) {
        cleanup(dispose)
        return false
      }
      run.teardown = dispose ?? undefined
      return true
    } catch {
      fail('init-error')
      return false
    }
  }

  const cancel = () => { if (active) stopEntry(active.entry) }
  const offPref = preferences.subscribe((reduced) => {
    syncMotionAttribute(options.root, reduced)
    events.emit('motion:change', { reduced })
    if (reduced && active && !active.entry.def.allowReducedMotion) {
      const stopped = active.entry
      stopEntry(stopped)
      runFallback(stopped, 'reduced-motion')
    }
  })
  const offVis = visibility.subscribe((hidden) => {
    events.emit('visibility:change', { hidden })
    if (hidden && active) stopEntry(active.entry)
  })
  const offRoute = events.on('route:select', cancel)
  const offCancel = events.on('effect:cancel', cancel)

  return {
    isReducedMotion: () => preferences.isReduced(),
    isPageHidden: () => visibility.isHidden(),
    getActiveEffectId: () => active?.entry.def.id ?? null,
    register(def, regOptions) {
      const entry: ManagedEffect = {
        def, visible: Boolean(regOptions?.visible), failed: false, disposed: false,
      }
      startEntry(entry)
      return {
        setVisible(visible) {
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
      if (active) stopEntry(active.entry)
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
