export function getReducedMotionQuery(): string {
  return '(prefers-reduced-motion: reduce)'
}

export interface MediaQueryListLike {
  readonly matches: boolean
  addEventListener: (type: 'change', listener: (event: { readonly matches: boolean }) => void) => void
  removeEventListener: (type: 'change', listener: (event: { readonly matches: boolean }) => void) => void
}
export interface VisibilityDocumentLike {
  readonly hidden: boolean
  addEventListener: (type: 'visibilitychange', listener: () => void) => void
  removeEventListener: (type: 'visibilitychange', listener: () => void) => void
}
export interface MotionPreferenceAdapter {
  isReduced(): boolean
  subscribe(listener: (reduced: boolean) => void): () => void
  dispose(): void
}
export interface VisibilityAdapter {
  isHidden(): boolean
  subscribe(listener: (hidden: boolean) => void): () => void
  dispose(): void
}
export interface ClockAdapter {
  now(): number
  setTimeout(callback: () => void, ms: number): number
  clearTimeout(id: number): void
  requestAnimationFrame(callback: (timestamp: number) => void): number
  cancelAnimationFrame(id: number): void
}

export function createBrowserClock(): ClockAdapter {
  return {
    now: () => Date.now(),
    setTimeout: (cb, ms) => Number(globalThis.setTimeout(cb, ms)),
    clearTimeout: (id) => globalThis.clearTimeout(id),
    requestAnimationFrame: (cb) => globalThis.requestAnimationFrame(cb),
    cancelAnimationFrame: (id) => globalThis.cancelAnimationFrame(id),
  }
}

function createSignalAdapter(initial: boolean, bind: (emit: (next: boolean) => void) => () => void) {
  let value = initial
  const listeners = new Set<(next: boolean) => void>()
  const unbind = bind((next) => {
    if (next === value) return
    value = next
    for (const listener of [...listeners]) listener(value)
  })
  return {
    get: () => value,
    subscribe(listener: (next: boolean) => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    dispose() { unbind() },
  }
}

export function createMediaQueryPreference(
  matchMediaFn: (query: string) => MediaQueryListLike | null = (q) => globalThis.matchMedia(q),
): MotionPreferenceAdapter {
  let mql: MediaQueryListLike | null = null
  try { mql = matchMediaFn(getReducedMotionQuery()) } catch { /* default non-reduced */ }
  const signal = createSignalAdapter(Boolean(mql?.matches), (emit) => {
    if (!mql) return () => {}
    const onChange = (event: { readonly matches: boolean }) => emit(Boolean(event.matches))
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  })
  return { isReduced: signal.get, subscribe: signal.subscribe, dispose: signal.dispose }
}

export function createDocumentVisibility(
  target: VisibilityDocumentLike | undefined = typeof document === 'undefined' ? undefined : document,
): VisibilityAdapter {
  const signal = createSignalAdapter(Boolean(target?.hidden), (emit) => {
    if (!target) return () => {}
    const onChange = () => emit(Boolean(target.hidden))
    target.addEventListener('visibilitychange', onChange)
    return () => target.removeEventListener('visibilitychange', onChange)
  })
  return { isHidden: signal.get, subscribe: signal.subscribe, dispose: signal.dispose }
}
