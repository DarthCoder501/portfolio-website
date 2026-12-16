import type { EnhancementContext, EnhancementHandle } from './registry'
import { getReducedMotionQuery } from '../motion/preferences'
import { PANEL_ANGLE, PANEL_COUNT, selectProject, type ProjectSelectionChange } from '../motion/project-selection'
import '../styles/cylinder.css'

interface RotateOptions {
  readonly trigger?: ProjectSelectionChange['trigger']
  readonly targetFace?: ProjectSelectionChange['targetFace']
  readonly onSettled?: () => void
}
type RotateTo = (index: number, options?: RotateOptions) => void

export interface ProjectCylinderController {
  rotateTo: RotateTo
  stepBy(deltaSteps: number, trigger?: ProjectSelectionChange['trigger']): void
  setPreviewAngle(deltaDeg: number | null): void
  getSelectedIndex(): number
  pauseAutoSpin(paused: boolean): void
}

const controllers = new WeakMap<Element, ProjectCylinderController>()
export function getProjectCylinder(list: Element) { return controllers.get(list) }

/**
 * Infinite Pokémon-starter-style 3D Devil Fruit Turntable.
 * - Supports infinite left/right stepping (angle grows/shrinks continuously without jumping).
 * - Gentle ambient auto-orbit when idle (pauses on hover, drag, focus, or opened project).
 * - Zero toolbar buttons (no Previous / 1 of 3 / Flip / Next).
 */
export function mount(ctx: EnhancementContext): EnhancementHandle | undefined {
  const list = ctx.root.querySelector<HTMLOListElement>('[data-project-list]')
  if (!list || controllers.has(list) || !list.getAnimations || !globalThis.CSS?.supports('rotate: calc(sin(0deg) * 1deg)')) return
  const panels = Array.from(list.children) as HTMLElement[]
  const articles = panels.map(panel => panel.querySelector<HTMLElement>(':scope > [data-project]')!)
  const triggers = panels.map(panel => panel.querySelector<HTMLButtonElement>('[data-fruit-trigger]'))
  const titles = articles.map(article => article?.querySelector('h3')?.textContent)
  if (panels.length !== PANEL_COUNT || titles.some(title => !title)) return

  const doc = list.ownerDocument
  const win = doc.defaultView
  const stage = doc.createElement('div')
  stage.dataset.cylinderStage = ''

  const live = doc.createElement('output')
  live.className = 'sr-only'
  live.setAttribute('aria-live', 'polite')

  const listeners = new AbortController()
  let reduced = globalThis.matchMedia(getReducedMotionQuery()).matches
  let selection = { index: 0, angle: 0 }
  let previewOffset: number | null = null
  let token = 0
  let pending: (() => void) | undefined
  let hovering = false
  let externalPause = false
  let offscreen = false
  let autoTimer: number | undefined

  const render = () => {
    const { index, angle } = selection
    list.style.setProperty('--cylinder-angle', `${angle + (previewOffset ?? 0)}deg`)
    panels.forEach((panel, i) => {
      const isActive = i === index
      panel.dataset.cylinderRole = isActive ? 'active' : 'side'
      // Only mark article inert when it is still parked inside its panel
      if (panel.contains(articles[i])) {
        articles[i].toggleAttribute('inert', !isActive)
      }
    })
    live.textContent = `${titles[index]}`
  }

  const cancel = () => {
    pending = undefined
    previewOffset = null
    delete list.dataset.cylinderMoving
  }

  const commitTarget = (target: { index: number; angle: number }, options: RotateOptions = {}) => {
    if (listeners.signal.aborted) return
    const previousIndex = selection.index
    const transitionToken = ++token
    const finish = () => {
      if (pending !== finish) return
      pending = undefined
      delete list.dataset.cylinderMoving
      options.onSettled?.()
    }
    pending = finish
    previewOffset = null

    if (target.index !== previousIndex || target.angle !== selection.angle) {
      if (articles[previousIndex].contains(doc.activeElement)) {
        triggers[target.index]?.focus({ preventScroll: true })
        if (pending !== finish) return
      }
      selection = target
      if (!reduced) list.dataset.cylinderMoving = ''
      render()
      list.dispatchEvent(new CustomEvent<ProjectSelectionChange>('cylinder:selection-change', {
        bubbles: true,
        detail: {
          previousIndex,
          nextIndex: target.index,
          trigger: options.trigger ?? 'api',
          targetFace: options.targetFace ?? 'front',
          transitionToken,
        },
      }))
    } else {
      render()
    }

    if (pending !== finish) return
    const animation = reduced ? undefined : list.getAnimations().find(
      item => 'transitionProperty' in item && item.transitionProperty === '--cylinder-angle',
    )
    if (!animation) finish()
    else void animation.finished.then(finish, finish)
  }

  const rotateTo: RotateTo = (index, options = {}) => {
    const target = selectProject(selection, index)
    if (!target) return
    commitTarget(target, options)
  }

  // Infinite directional stepping (+1 right, -1 left) — angle never snaps backward at wrap!
  const stepBy = (deltaSteps: number, trigger: ProjectSelectionChange['trigger'] = 'swipe') => {
    if (!Number.isInteger(deltaSteps) || deltaSteps === 0) return
    const nextIndex = ((selection.index + deltaSteps) % PANEL_COUNT + PANEL_COUNT) % PANEL_COUNT
    const nextAngle = selection.angle + deltaSteps * PANEL_ANGLE
    commitTarget({ index: nextIndex, angle: nextAngle }, { trigger, targetFace: 'front' })
    if (trigger !== 'api') syncAutoSpin()
  }

  const setPreviewAngle = (deltaDeg: number | null) => {
    if (deltaDeg === null) {
      previewOffset = null
    } else {
      delete list.dataset.cylinderMoving
      previewOffset = deltaDeg
    }
    list.style.setProperty('--cylinder-angle', `${selection.angle + (previewOffset ?? 0)}deg`)
  }

  // Gentle Pokémon-starter auto-revolve when idle (pauses on hover, drag, focus, reduced motion, or open card)
  const stopAutoSpin = () => {
    if (autoTimer !== undefined && win) {
      win.clearInterval(autoTimer)
      autoTimer = undefined
    }
  }

  const syncAutoSpin = () => {
    stopAutoSpin()
    if (!win || reduced || hovering || externalPause || offscreen || listeners.signal.aborted) return
    autoTimer = win.setInterval(() => {
      if (previewOffset !== null || doc.hidden || doc.documentElement.hasAttribute('data-map-open') || stage.querySelector(':focus-visible')) return
      stepBy(1, 'api')
    }, 3400)
  }

  const gestureArea = stage.closest<HTMLElement>('#projects') ?? list.closest<HTMLElement>('#projects') ?? stage
  gestureArea.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return
    hovering = true
    stopAutoSpin()
  }, listeners)
  gestureArea.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return
    hovering = false
    syncAutoSpin()
  }, listeners)

  stage.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepBy(1, 'next')
      triggers[selection.index]?.focus({ preventScroll: true })
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      stepBy(-1, 'previous')
      triggers[selection.index]?.focus({ preventScroll: true })
    }
  }, listeners)

  const off = [
    ctx.events.on('motion:change', event => {
      reduced = event.reduced
      if (reduced && pending) queueMicrotask(pending)
      syncAutoSpin()
    }),
    ctx.events.on('route:select', cancel),
    ctx.events.on('island:change', event => { if (event.islandId !== 'projects') cancel() }),
    ctx.events.on('visibility:change', event => { if (event.hidden) cancel() }),
  ]

  list.before(stage)
  const perspective = stage.appendChild(doc.createElement('div'))
  perspective.className = 'cylinder-perspective'
  perspective.append(list)
  stage.append(live)

  panels.forEach((panel, i) => panel.style.setProperty('--panel-angle', `${i * PANEL_ANGLE}deg`))
  list.dataset.cylinder = ''
  render()

  let visibilityObserver: IntersectionObserver | undefined
  if (typeof IntersectionObserver !== 'undefined') {
    visibilityObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      if (!entry) return
      const nextOffscreen = !entry.isIntersecting
      if (nextOffscreen === offscreen) return
      offscreen = nextOffscreen
      if (offscreen) {
        stage.dataset.cylinderOffscreen = 'true'
        stopAutoSpin()
      } else {
        delete stage.dataset.cylinderOffscreen
        syncAutoSpin()
      }
    }, { threshold: 0.01 })
    visibilityObserver.observe(gestureArea)
  }

  syncAutoSpin()

  controllers.set(list, {
    rotateTo,
    stepBy,
    setPreviewAngle,
    getSelectedIndex: () => selection.index,
    pauseAutoSpin(paused: boolean) {
      externalPause = paused
      syncAutoSpin()
    },
  })

  return {
    cancel,
    dispose() {
      if (!controllers.delete(list)) return
      visibilityObserver?.disconnect()
      delete stage.dataset.cylinderOffscreen
      stopAutoSpin()
      cancel()
      listeners.abort()
      off.forEach(unsubscribe => unsubscribe())
      delete list.dataset.cylinder
      list.style.removeProperty('--cylinder-angle')
      panels.forEach((panel, i) => {
        delete panel.dataset.cylinderRole
        panel.style.removeProperty('--panel-angle')
        articles[i].removeAttribute('inert')
      })
      stage.before(list)
      stage.remove()
    },
  }
}
