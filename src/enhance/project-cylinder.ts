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
const controllers = new WeakMap<Element, { rotateTo: RotateTo }>()
// Selection changes bubble from the list as 'cylinder:selection-change'.
export const getProjectCylinder = (list: Element) => controllers.get(list)
export function mount(ctx: EnhancementContext): EnhancementHandle | undefined {
  const list = ctx.root.querySelector<HTMLOListElement>('[data-project-list]')
  if (!list || controllers.has(list) || !list.getAnimations || !globalThis.CSS?.supports('rotate: calc(sin(0deg) * 1deg)')) return
  const panels = Array.from(list.children) as HTMLElement[]
  const articles = panels.map(panel => panel.querySelector<HTMLElement>(':scope > [data-project]')!)
  const titles = articles.map(article => article?.querySelector('h3')?.textContent)
  if (panels.length !== PANEL_COUNT || titles.some(title => !title)) return
  const doc = list.ownerDocument
  const stage = doc.createElement('div')
  const controls = doc.createElement('div')
  const status = doc.createElement('output')
  const [previous, next] = ['Previous', 'Next'].map(text => {
    const button = doc.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', `${text} project`)
    button.textContent = text
    return button
  })
  stage.dataset.cylinderStage = ''
  controls.dataset.cylinderControls = ''
  status.setAttribute('aria-live', 'polite')
  controls.append(previous, status, next)
  const listeners = new AbortController()
  let reduced = globalThis.matchMedia(getReducedMotionQuery()).matches
  let selection = { index: 0, angle: 0 }
  let token = 0
  let pending: (() => void) | undefined
  const render = () => {
    const { index, angle } = selection
    if (articles.some((article, i) => i !== index && article.contains(doc.activeElement))) next.focus({ preventScroll: true })
    list.style.setProperty('--cylinder-angle', `${angle}deg`)
    panels.forEach((panel, i) => {
      panel.dataset.cylinderRole = i === index ? 'active' : 'side'
      articles[i].toggleAttribute('inert', i !== index)
    })
    status.textContent = `${titles[index]} · ${index + 1} of ${PANEL_COUNT}`
  }
  const cancel = () => { pending = undefined; delete list.dataset.cylinderMoving }
  const rotateTo: RotateTo = (index, options = {}) => {
    if (listeners.signal.aborted) return
    const target = selectProject(selection, index)
    if (!target) return
    const previousIndex = selection.index
    const transitionToken = ++token
    const finish = () => {
      if (pending !== finish) return
      pending = undefined
      delete list.dataset.cylinderMoving
      options.onSettled?.()
    }
    pending = finish
    if (index !== previousIndex) {
      selection = target
      if (!reduced) list.dataset.cylinderMoving = ''
      render()
      list.dispatchEvent(new CustomEvent<ProjectSelectionChange>('cylinder:selection-change', {
        bubbles: true,
        detail: { previousIndex, nextIndex: index, trigger: options.trigger ?? 'api',
          targetFace: options.targetFace ?? 'front', transitionToken },
      }))
    }
    if (pending !== finish) return
    const animation = reduced ? undefined : list.getAnimations().find(
      item => 'transitionProperty' in item && item.transitionProperty === '--cylinder-angle',
    )
    if (!animation) finish()
    else void animation.finished.then(finish, finish)
  }
  previous.addEventListener('click', () => rotateTo((selection.index + PANEL_COUNT - 1) % PANEL_COUNT, { trigger: 'previous' }), listeners)
  next.addEventListener('click', () => rotateTo((selection.index + 1) % PANEL_COUNT, { trigger: 'next' }), listeners)
  const off = [
    ctx.events.on('motion:change', event => {
      reduced = event.reduced
      if (reduced && pending) queueMicrotask(pending)
    }),
    ctx.events.on('route:select', cancel),
    ctx.events.on('island:change', event => { if (event.islandId !== 'projects') cancel() }),
    ctx.events.on('visibility:change', event => { if (event.hidden) cancel() }),
  ]
  list.before(controls, stage)
  const perspective = doc.createElement('div')
  stage.append(perspective)
  perspective.append(list)
  panels.forEach((panel, i) => panel.style.setProperty('--panel-angle', `${i * PANEL_ANGLE}deg`))
  list.dataset.cylinder = ''
  render()
  controllers.set(list, { rotateTo })
  return {
    cancel,
    dispose() {
      if (!controllers.delete(list)) return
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
      controls.remove()
    },
  }
}
