import type { EnhancementContext, EnhancementHandle } from './registry'
import { getProjectCylinder } from './project-cylinder'
import { getProjectFlip } from './project-flip'
import { gestureCancel, gestureEnd, gestureMove, gestureStart, idleGesture, type GestureStep } from '../motion/project-gesture'

export function mount({ root, events }: EnhancementContext): EnhancementHandle | undefined {
  const list = root.querySelector<HTMLOListElement>('[data-project-list]')
  if (!list) return
  const doc = list.ownerDocument
  let gesture = idleGesture()
  let active: { listeners: AbortController; stage: HTMLElement; touchAction: string } | undefined
  const reset = () => { gesture = idleGesture() }
  const detach = () => {
    if (!active) return
    active.listeners.abort()
    active.stage.style.touchAction = active.touchAction
    active = undefined
    reset()
  }

  function attach() {
    const cylinder = getProjectCylinder(list!)
    const stage = list!.closest<HTMLElement>('[data-cylinder-stage]')
    if (!cylinder || !stage || active) return
    const listeners = new AbortController()
    const touchAction = stage.style.touchAction
    // Native vertical panning stays with the browser; no listener calls preventDefault.
    stage.style.touchAction = 'pan-y'
    const swipe = (step: GestureStep) => {
      const panels = Array.from(list!.children)
      const index = panels.findIndex(panel => panel.getAttribute('data-cylinder-role') === 'active')
      if (index < 0) return
      getProjectFlip(list!)?.suppressNextClick()
      cylinder.rotateTo((index + (step === 'next' ? 1 : panels.length - 1)) % panels.length, { trigger: 'swipe', targetFace: 'front' })
    }
    const handlers: ReadonlyArray<readonly ['pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', (event: PointerEvent) => void]> = [
      ['pointerdown', event => {
        if (event.pointerType === 'mouse') return
        if (!stage.contains(event.target as Node) && gesture.activeIds.length === 0) return
        const blocked = doc.documentElement.hasAttribute('data-map-open') || !!(event.target as Element).closest('a, button')
        gesture = gestureStart(gesture, event.pointerId, event.clientX, event.clientY, blocked)
      }],
      ['pointermove', event => { gesture = gestureMove(gesture, event.pointerId, event.clientX, event.clientY) }],
      ['pointerup', event => {
        const result = gestureEnd(gesture, event.pointerId, event.clientX, event.clientY)
        gesture = result.state
        if (result.step) swipe(result.step)
      }],
      ['pointercancel', event => { gesture = gestureCancel(gesture, event.pointerId) }],
    ]
    for (const [type, handler] of handlers) doc.addEventListener(type, handler, { signal: listeners.signal })
    active = { listeners, stage, touchAction }
  }

  const observer = new MutationObserver(() => {
    if (list.hasAttribute('data-cylinder')) attach()
    else detach()
  })
  observer.observe(list, { attributes: true, attributeFilter: ['data-cylinder'] })
  attach()
  const off = (['route:select', 'island:change', 'visibility:change', 'motion:change'] as const).map(type => events.on(type, reset))
  return {
    cancel: reset,
    dispose() { observer.disconnect(); off.forEach(unsubscribe => unsubscribe()); detach() },
  }
}
