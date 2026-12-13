import type { EnhancementContext, EnhancementHandle } from './registry'
import { getProjectCylinder } from './project-cylinder'
import { beginSideFlip, cancelSideFlip, finishSideFlip, selectFront, toggleFace } from '../motion/project-flip'
import type { ProjectSelectionChange } from '../motion/project-selection'
import '../styles/flip.css'

const controllers = new WeakMap<Element, { suppressNextClick(): void }>()
export function getProjectFlip(list: Element) { return controllers.get(list) }

export function mount({ root, events }: EnhancementContext): EnhancementHandle | undefined {
  const list = root.querySelector<HTMLOListElement>('[data-project-list]')
  const section = list?.closest('section')
  if (!list || !section || controllers.has(list)) return
  const doc = list.ownerDocument
  const listeners = new AbortController()
  let state = selectFront(0)
  let token = 0
  let suppressed = false
  let restore = () => {}
  const cancel = () => { state = cancelSideFlip(state) }
  const mapOpen = () => doc.documentElement.hasAttribute('data-map-open')
  // WebKit can cancel the CSS transition before its media-query listener runs.
  const reducedMotion = () => getComputedStyle(list).getPropertyValue('--project-flip-reduced') === '1'
  const observer = new MutationObserver(() => {
    if (controllers.has(list)) cancel()
    else attach(list, section)
  })

  function attach(list: HTMLOListElement, section: HTMLElement) {
    const cylinder = getProjectCylinder(list)
    const toolbar = section.querySelector('[data-cylinder-controls]')
    if (!cylinder || !toolbar || controllers.has(list)) return
    observer.disconnect()
    const panels = Array.from(list.children)
    const group = doc.createElement('div')
    const buttons = ['Flip to Devil Fruit card', 'Show overview'].map(label => {
      const button = doc.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.addEventListener('click', toggle, listeners)
      group.append(button)
      return button
    })
    toolbar.lastElementChild!.before(group)
    const cards = panels.map(panel => {
      const front = panel.querySelector<HTMLElement>('.project-front')!
      const back = panel.querySelector<HTMLElement>('.project-back')!
      const title = front.querySelector('h3')!.textContent
      const turn = doc.createElement('div')
      turn.dataset.projectTurn = 'front'
      front.before(turn)
      turn.append(front, back)
      return { turn, front, back, title }
    })

    function render(focus?: FocusOptions) {
      const [visible, hidden] = state.face === 'front' ? buttons : [buttons[1], buttons[0]]
      const { title } = cards[state.activeIndex]
      buttons[0].setAttribute('aria-label', `Flip to Devil Fruit card for ${title}`)
      buttons[1].setAttribute('aria-label', `Show overview for ${title}`)
      visible.hidden = false
      if (focus || group.contains(doc.activeElement)) visible.focus(focus ?? { preventScroll: true })
      hidden.hidden = true
      cards.forEach(({ turn, front, back }, index) => {
        const active = index === state.activeIndex
        const face = active ? state.face : 'front'
        turn.dataset.projectTurn = face
        for (const [name, element] of [['front', front], ['back', back]] as const) {
          const hidden = !active || name !== face
          element.inert = hidden
          element.setAttribute('aria-hidden', String(hidden))
        }
      })
    }
    function toggle(event?: Event) {
      state = toggleFace(state)
      render({ preventScroll: event?.currentTarget !== list })
    }
    const select = (event: Event) => {
      const { nextIndex, trigger } = (event as CustomEvent<ProjectSelectionChange>).detail
      if (trigger === 'side' && nextIndex === state.activeIndex) return
      state = selectFront(nextIndex)
      render()
    }
    list.addEventListener('cylinder:selection-change', select, listeners)
    list.addEventListener('pointerdown', () => { suppressed = false }, listeners)
    list.addEventListener('click', event => {
      if (suppressed) { suppressed = false; return }
      if (!(event.target instanceof Element) || event.target.closest('a, button') || mapOpen()) return
      const index = panels.findIndex(panel => panel.contains(event.target as Element))
      if (index < 0) return
      if (index === state.activeIndex) {
        if (state.pendingSideFlipToken === null) toggle(event)
        else cancel()
        return
      }
      const request = ++token
      const reduced = reducedMotion()
      state = beginSideFlip(index, request, reduced)
      cylinder.rotateTo(index, { trigger: 'side', targetFace: 'back', onSettled: () => {
        if (mapOpen() || reducedMotion() !== reduced) return
        const next = finishSideFlip(state, request)
        if (next === state) return
        state = next
        render()
      } })
      render({ preventScroll: false })
    }, listeners)
    doc.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || mapOpen()) return
      cancel()
      if (state.face === 'back' && section.contains(event.target as Node)) {
        event.preventDefault()
        toggle()
      }
    }, listeners)
    observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-map-open'] })
    controllers.set(list, { suppressNextClick() { cancel(); suppressed = true } })
    state = selectFront(panels.findIndex(panel => panel.getAttribute('data-cylinder-role') === 'active'))
    list.dataset.projectFlip = ''
    render()
    restore = () => {
      controllers.delete(list)
      delete list.dataset.projectFlip
      if (group.contains(doc.activeElement)) toolbar.querySelector('button')?.focus({ preventScroll: true })
      group.remove()
      for (const { turn, front, back } of cards) {
        for (const face of [front, back]) {
          face.inert = false
          face.removeAttribute('aria-hidden')
        }
        turn.replaceWith(front, back)
      }
    }
  }

  observer.observe(list, { attributes: true, attributeFilter: ['data-cylinder'] })
  attach(list, section)
  const off = [
    events.on('route:select', cancel),
    events.on('island:change', ({ islandId }) => { if (islandId !== 'projects') cancel() }),
    events.on('visibility:change', ({ hidden }) => { if (hidden) cancel() }),
    events.on('motion:change', cancel),
  ]
  return {
    cancel,
    dispose() {
      cancel()
      listeners.abort()
      observer.disconnect()
      off.forEach(unsubscribe => unsubscribe())
      restore()
    },
  }
}
