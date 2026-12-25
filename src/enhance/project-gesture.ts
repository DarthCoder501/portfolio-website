import type { EnhancementContext, EnhancementHandle } from './registry'
import { getProjectCylinder } from './project-cylinder'
import { getProjectFlip } from './project-flip'

const SWIPE_THRESHOLD_PX = 36
const WHEEL_TRIGGER_PX = 24
const WHEEL_IDLE_RESET_MS = 140
const WHEEL_MIN_REPEAT_MS = 460

/**
 * Infinite Pokémon-starter left/right drag, touch swipe, and horizontal trackpad wheel
 * controller for the 3D Devil Fruit turntable.
 * Latches trackpad momentum tails so one swipe always rotates by exactly one Devil Fruit.
 */
export function mount({ root, events }: EnhancementContext): EnhancementHandle | undefined {
  const list = root.querySelector<HTMLOListElement>('[data-project-list]')
  if (!list) return
  const doc = list.ownerDocument
  let active: { listeners: AbortController; stage: HTMLElement; touchAction: string } | undefined

  const detach = () => {
    if (!active) return
    active.listeners.abort()
    active.stage.style.touchAction = active.touchAction
    active = undefined
  }

  function attach() {
    const cylinder = getProjectCylinder(list!)
    const stage = list!.closest<HTMLElement>('[data-cylinder-stage]')
    if (!cylinder || !stage || active) return
    const listeners = new AbortController()
    const gestureArea = stage.closest<HTMLElement>('#projects') ?? stage
    const touchAction = gestureArea.style.touchAction
    gestureArea.style.touchAction = 'pan-y'

    let pointerId: number | null = null
    let startX = 0
    let startY = 0
    let lastX = 0
    let lastTime = 0
    let velocity = 0
    let dragged = false
    let lockedVertical = false

    // Momentum-aware horizontal wheel latch: 1 trackpad swipe = 1 Devil Fruit
    let wheelDirection = 0
    let wheelDistance = 0
    let wheelLastEventAt = -Infinity
    let wheelLastStepAt = -Infinity
    let wheelPrevAbs = 0
    let wheelLatched = false

    const isOverProjects = (target: Element) =>
      gestureArea.contains(target) ||
      (gestureArea.hasAttribute('data-stage-active') &&
        target.closest('[data-voyage-viewport]') !== null)

    const resetDrag = () => {
      pointerId = null
      dragged = false
      lockedVertical = false
      cylinder.setPreviewAngle(null)
    }

    const onPointerDown = (event: PointerEvent) => {
      if (pointerId !== null) { resetDrag(); return }
      if (doc.documentElement.hasAttribute('data-map-open')) return
      if (event.button > 0) return
      const target = event.target
      if (!(target instanceof Element) || !isOverProjects(target) || target.closest('a, button:not([data-fruit-trigger]), dialog')) return
      pointerId = event.pointerId
      startX = lastX = event.clientX
      lastTime = event.timeStamp
      velocity = 0
      startY = event.clientY
      dragged = false
      lockedVertical = false
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== pointerId || lockedVertical) return
      const dx = event.clientX - startX
      const dy = event.clientY - startY
      if (!dragged) {
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
          lockedVertical = true
          return
        }
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          dragged = true
        }
      }
      if (dragged) {
        velocity = (event.clientX - lastX) / Math.max(1, event.timeStamp - lastTime)
        lastX = event.clientX
        lastTime = event.timeStamp
        const radius = Math.min(stage!.clientWidth * 0.4, 304)
        cylinder.setPreviewAngle(-Math.atan2(dx, radius) * 180 / Math.PI)
      }
    }

    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return
      const dx = event.clientX - startX
      const wasDragged = dragged && !lockedVertical
      resetDrag()
      if (!wasDragged) return
      getProjectFlip(list!)?.suppressNextClick()
      const projected = dx + (event.timeStamp - lastTime < 70 ? velocity * 45 : 0)
      if (Math.abs(projected) >= SWIPE_THRESHOLD_PX) {
        cylinder.stepBy(projected < 0 ? 1 : -1, 'swipe')
      }
    }

    const onWheel = (event: WheelEvent) => {
      if (doc.documentElement.hasAttribute('data-map-open')) return
      if (!(event.target instanceof Element) || !isOverProjects(event.target)) return
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      event.preventDefault()

      const now = performance.now()
      const direction = Math.sign(event.deltaX)
      const absDelta = Math.abs(event.deltaX) * (event.deltaMode === 0 ? 1 : 20)
      const idleGap = now - wheelLastEventAt > WHEEL_IDLE_RESET_MS
      const reversed = direction !== wheelDirection
      const freshFlick = wheelLatched && now - wheelLastStepAt >= WHEEL_MIN_REPEAT_MS && absDelta > wheelPrevAbs * 2.2 + 12

      if (idleGap || reversed || freshFlick) {
        wheelLatched = false
        wheelDistance = 0
      }

      wheelDirection = direction
      wheelLastEventAt = now
      wheelPrevAbs = absDelta

      if (wheelLatched) return

      wheelDistance += absDelta
      if (wheelDistance < WHEEL_TRIGGER_PX) return

      wheelLatched = true
      wheelDistance = 0
      wheelLastStepAt = now
      cylinder.stepBy(direction, 'swipe')
    }

    doc.addEventListener('pointerdown', onPointerDown, { signal: listeners.signal })
    doc.addEventListener('pointermove', onPointerMove, { signal: listeners.signal })
    doc.addEventListener('pointerup', onPointerUp, { signal: listeners.signal })
    doc.addEventListener('pointercancel', resetDrag, { signal: listeners.signal })
    doc.addEventListener('wheel', onWheel, { passive: false, signal: listeners.signal })

    active = { listeners, stage: gestureArea, touchAction }
  }

  const observer = new MutationObserver(() => {
    if (list.hasAttribute('data-cylinder')) attach()
    else detach()
  })
  observer.observe(list, { attributes: true, attributeFilter: ['data-cylinder'] })
  attach()

  const off = (['route:select', 'island:change', 'visibility:change', 'motion:change'] as const)
    .map(type => events.on(type, () => {
      if (active) getProjectCylinder(list)?.setPreviewAngle(null)
    }))

  return {
    cancel() { getProjectCylinder(list)?.setPreviewAngle(null) },
    dispose() {
      observer.disconnect()
      off.forEach(unsubscribe => unsubscribe())
      detach()
    },
  }
}
