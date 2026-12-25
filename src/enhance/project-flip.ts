import type { EnhancementContext, EnhancementHandle } from './registry'
import { getProjectCylinder } from './project-cylinder'
import { selectFront, toggleFace } from '../motion/project-flip'
import type { ProjectSelectionChange } from '../motion/project-selection'
import '../styles/flip.css'

const controllers = new WeakMap<Element, { suppressNextClick(): void }>()
export function getProjectFlip(list: Element) { return controllers.get(list) }

/**
 * Hand-drawn 3D Devil Fruit Starter Selection & Parchment Card Reveal.
 * Clicking/tapping ANY Devil Fruit immediately spins it to center with a playful
 * 3D hop-spin and opens its hand-inked parchment project card.
 */
export function mount({ root, events }: EnhancementContext): EnhancementHandle | undefined {
  const list = root.querySelector<HTMLOListElement>('[data-project-list]')
  const section = list?.closest('section')
  if (!list || !section || controllers.has(list)) return
  const doc = list.ownerDocument
  const listeners = new AbortController()
  let state = selectFront(0)
  let suppressedUntil = 0
  let restore: (() => void) | undefined
  const cancel = () => { suppressedUntil = 0 }
  const mapOpen = () => doc.documentElement.hasAttribute('data-map-open')
  const reducedMotion = () => getComputedStyle(list).getPropertyValue('--project-flip-reduced') === '1'

  const observer = new MutationObserver(() => {
    if (!controllers.has(list)) attach(list, section)
  })

  function attach(list: HTMLOListElement, section: HTMLElement) {
    const cylinder = getProjectCylinder(list)
    const stage = section.querySelector<HTMLElement>('[data-cylinder-stage]')
    if (!cylinder || !stage || controllers.has(list)) return
    observer.disconnect()

    const panels = Array.from(list.children) as HTMLElement[]
    const triggers = panels.map(panel => panel.querySelector<HTMLButtonElement>('[data-fruit-trigger]'))
    const articles = panels.map(panel => panel.querySelector<HTMLElement>(':scope > [data-project]')!)
    const homeParents = articles.map(article => article.parentElement!)

    // Hand-inked parchment showcase panel right below the 3D turntable
    const showcase = doc.createElement('div')
    showcase.className = 'fruit-project-showcase'
    showcase.dataset.fruitShowcase = 'closed'

    const closeBtn = doc.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'fruit-showcase-close'
    closeBtn.setAttribute('aria-label', 'Close project card')
    closeBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5.5 6.2c4.2 3.8 8.6 8 13 12.1M18.4 5.8c-4.3 4.2-8.5 8.4-12.7 12.4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>'

    const showcaseSlot = doc.createElement('div')
    showcaseSlot.className = 'fruit-showcase-body'
    showcase.append(closeBtn, showcaseSlot)
    stage.after(showcase)
    showcase.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('[data-preview]')) {
        showcase.querySelector('dialog')?.showModal()
      }
    }, listeners)

    function triggerFruitSpin(index: number) {
      const orb = triggers[index]?.querySelector<HTMLElement>('.devil-fruit-3d')
      if (!orb || reducedMotion()) return
      delete orb.dataset.fruitSpinning
      void orb.offsetWidth
      orb.dataset.fruitSpinning = 'true'
    }

    function render() {
      const open = state.face === 'back'
      showcase.dataset.fruitShowcase = open ? 'open' : 'closed'
      showcase.hidden = !open
      cylinder?.pauseAutoSpin(open)

      panels.forEach((panel, index) => {
        const active = index === state.activeIndex
        const expanded = active && open
        panel.dataset.fruitExpanded = expanded ? 'true' : 'false'
        const trigger = triggers[index]
        if (trigger) trigger.setAttribute('aria-expanded', String(expanded))

        const article = articles[index]
        if (expanded) {
          if (article.parentElement !== showcaseSlot) showcaseSlot.append(article)
          article.removeAttribute('inert')
          article.removeAttribute('aria-hidden')
          article.hidden = false
        } else {
          if (article.parentElement !== homeParents[index]) homeParents[index].append(article)
          article.hidden = true
          article.inert = true
          article.setAttribute('aria-hidden', 'true')
        }
      })
    }

    function openFruit(index: number) {
      if (index === state.activeIndex) {
        state = toggleFace(state)
      } else {
        state = { activeIndex: index, face: 'back', pendingSideFlipToken: null }
        cylinder?.rotateTo(index, { trigger: 'side', targetFace: 'back' })
      }
      triggerFruitSpin(index)
      render()
    }

    function closeShowcase() {
      if (state.face === 'front') return
      state = selectFront(state.activeIndex)
      render()
      triggers[state.activeIndex]?.focus({ preventScroll: true })
    }

    closeBtn.addEventListener('click', closeShowcase, listeners)

    // Sync showcase whenever the turntable rotates via swipe, wheel, drag, or arrows
    const select = (event: Event) => {
      const { nextIndex, trigger } = (event as CustomEvent<ProjectSelectionChange>).detail
      if (trigger === 'side') return
      const wasOpen = state.face === 'back'
      state = wasOpen
        ? { activeIndex: nextIndex, face: 'back', pendingSideFlipToken: null }
        : selectFront(nextIndex)
      if (wasOpen) triggerFruitSpin(nextIndex)
      render()
    }

    list.addEventListener('cylinder:selection-change', select, listeners)

    // Bind directly to each Devil Fruit trigger button so click/tap NEVER gets missed
    triggers.forEach((trigger, index) => {
      if (!trigger) return
      trigger.addEventListener('click', event => {
        if (performance.now() < suppressedUntil) {
          suppressedUntil = 0
          event.preventDefault()
          return
        }
        if (mapOpen()) return
        openFruit(index)
      }, listeners)
    })

    doc.addEventListener('keydown', event => {
      if (showcase.querySelector('dialog[open]')) return
      if (event.key !== 'Escape' || event.defaultPrevented || mapOpen()) return
      if (state.face === 'back' && section.contains(event.target as Node)) {
        event.preventDefault()
        closeShowcase()
      }
    }, listeners)

    controllers.set(list, { suppressNextClick() { suppressedUntil = performance.now() + 90 } })
    const activeIndex = Math.max(0, panels.findIndex(panel => panel.getAttribute('data-cylinder-role') === 'active'))
    state = { activeIndex, face: 'back', pendingSideFlipToken: null }
    list.dataset.projectFlip = ''
    render()

    restore = () => {
      controllers.delete(list)
      delete list.dataset.projectFlip
      cylinder?.pauseAutoSpin(false)
      panels.forEach((panel, index) => {
        delete panel.dataset.fruitExpanded
        const article = articles[index]
        if (article.parentElement !== homeParents[index]) homeParents[index].append(article)
        article.hidden = false
        article.inert = false
        article.removeAttribute('aria-hidden')
      })
      showcase.remove()
    }
  }

  observer.observe(list, { attributes: true, attributeFilter: ['data-cylinder'] })
  attach(list, section)
  const off = [
    events.on('route:select', cancel),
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
      restore?.()
    },
  }
}
