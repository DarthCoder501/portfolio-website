import { createVoyageRoute, isIslandId, type IslandId } from '../content/route'
import type { EnhancementContext, EnhancementHandle } from '../enhance/registry'
import '../styles/map-dialog.css'

const OPENER_ATTRS = ['role', 'aria-haspopup', 'aria-expanded', 'aria-controls'] as const

export function mount({ root, events }: EnhancementContext): EnhancementHandle {
  const doc = root instanceof Document ? root : root.ownerDocument!
  const route = createVoyageRoute()
  const svgNs = 'http://www.w3.org/2000/svg'
  const dialogId = 'voyage-map-dialog'
  const titleId = 'voyage-map-title'
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
    const node = doc.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  const backdrop = el('div', 'voyage-map-backdrop'); backdrop.hidden = true
  const dialog = el('div', 'voyage-map-dialog')
  dialog.id = dialogId; dialog.tabIndex = -1
  dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', titleId)

  const header = el('div', 'voyage-map-header')
  const title = el('h2', 'voyage-map-title', 'Grand Line Voyage Map'); title.id = titleId
  const closeBtn = el('button', 'voyage-map-close', 'Close')
  closeBtn.type = 'button'; closeBtn.setAttribute('aria-label', 'Close voyage map')
  header.append(title, closeBtn)

  const canvas = el('div', 'voyage-map-canvas')
  const svg = doc.createElementNS(svgNs, 'svg')
  svg.setAttribute('class', 'voyage-map-route'); svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true')
  const line = doc.createElementNS(svgNs, 'polyline')
  line.setAttribute('points', route.map(s => `${s.coordinates.x},${s.coordinates.y}`).join(' '))
  svg.append(line)

  let current: IslandId = 'intro', isOpen = false, opener: HTMLElement | null = null, boundOpener: HTMLElement | null = null
  let savedX = 0, savedY = 0
  const inerted = new Set<Element>(), priorAttrs = new Map<string, string | null>()
  const links = new Map<IslandId, { link: HTMLAnchorElement; badge: HTMLSpanElement }>()

  const setCurrent = (id: IslandId) => {
    current = id
    for (const [stopId, { link, badge }] of links) {
      const active = stopId === current
      if (active) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
      badge.hidden = !active
    }
  }

  const close = (restoreFocus: boolean, restoreScroll: boolean) => {
    if (!isOpen) return
    isOpen = false; backdrop.hidden = true
    delete doc.documentElement.dataset.mapOpen
    for (const node of inerted) node.removeAttribute('inert')
    inerted.clear()
    boundOpener!.setAttribute('aria-expanded', 'false')
    if (restoreScroll) window.scrollTo(savedX, savedY)
    if (restoreFocus && opener) opener.focus({ preventScroll: true })
  }

  const open = (trigger: HTMLElement) => {
    if (isOpen) return
    opener = trigger; savedX = window.scrollX; savedY = window.scrollY; isOpen = true
    doc.documentElement.dataset.mapOpen = 'true'
    for (const node of doc.body.children) {
      if (node !== backdrop && !node.hasAttribute('inert')) { node.setAttribute('inert', ''); inerted.add(node) }
    }
    backdrop.hidden = false
    trigger.setAttribute('aria-expanded', 'true')
    closeBtn.focus({ preventScroll: true })
  }

  const list = el('ol', 'voyage-map-stops')
  let lastLink!: HTMLAnchorElement
  for (const stop of route) {
    const item = el('li', 'voyage-map-item')
    item.style.setProperty('--stop-x', `${stop.coordinates.x}%`)
    item.style.setProperty('--stop-y', `${stop.coordinates.y}%`)
    const link = el('a', 'voyage-map-stop')
    link.href = stop.fragment; link.dataset.island = stop.id
    const marker = el('span', 'voyage-map-marker'); marker.setAttribute('aria-hidden', 'true')
    const badge = el('span', 'voyage-map-current', 'Current stop')
    link.append(marker, el('span', 'voyage-map-lore', stop.loreLabel), el('span', 'voyage-map-section', stop.sectionLabel), badge)
    link.addEventListener('click', e => {
      const isCurrent = stop.id === current
      close(isCurrent, isCurrent)
      events.emit('route:select', { islandId: stop.id, source: 'map' })
      if (isCurrent) { e.preventDefault(); return }
      const focusHeading = () => {
        const heading = root.querySelector<HTMLElement>(`#${stop.headingId}`)
        heading?.setAttribute('tabindex', '-1')
        heading?.focus({ preventScroll: true })
      }
      if (window.location.hash !== link.hash) window.addEventListener('hashchange', focusHeading, { once: true })
      setTimeout(focusHeading, 0)
    })
    item.append(link); list.append(item)
    links.set(stop.id, { link, badge }); lastLink = link
  }
  canvas.append(svg, list); dialog.append(header, canvas); backdrop.append(dialog); doc.body.append(backdrop)

  const onOpenerClick = (e: MouseEvent) => { e.preventDefault(); open(e.currentTarget as HTMLElement) }
  const onOpenerKey = (e: KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault(); open(e.currentTarget as HTMLElement)
  }

  const bindOpener = () => {
    const candidate = root.querySelector<HTMLElement>('.log-pose')
    if (!candidate || candidate === boundOpener) return
    boundOpener = candidate
    for (const name of OPENER_ATTRS) priorAttrs.set(name, candidate.getAttribute(name))
    candidate.setAttribute('role', 'button'); candidate.setAttribute('aria-haspopup', 'dialog')
    candidate.setAttribute('aria-expanded', 'false'); candidate.setAttribute('aria-controls', dialogId)
    candidate.addEventListener('click', onOpenerClick); candidate.addEventListener('keydown', onOpenerKey)
    const island = candidate.dataset.island
    if (island && isIslandId(island)) setCurrent(island)
  }

  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(true, true); return }
    if (e.key !== 'Tab') return
    const active = doc.activeElement
    if (e.shiftKey) {
      if (active === closeBtn || active === dialog) { e.preventDefault(); lastLink.focus() }
    } else if (active === lastLink) {
      e.preventDefault(); closeBtn.focus()
    }
  })
  closeBtn.addEventListener('click', () => close(true, true))
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(true, true) })

  setCurrent(current); bindOpener()
  const offIsland = events.on('island:change', ({ islandId }) => { bindOpener(); setCurrent(islandId) })

  return {
    cancel(cause) { close(cause !== 'dispose', false) },
    dispose() {
      close(false, false); offIsland()
      if (boundOpener) {
        boundOpener.removeEventListener('click', onOpenerClick); boundOpener.removeEventListener('keydown', onOpenerKey)
        for (const [name, value] of priorAttrs) {
          if (value === null) boundOpener.removeAttribute(name)
          else boundOpener.setAttribute(name, value)
        }
      }
      backdrop.remove()
    },
  }
}
