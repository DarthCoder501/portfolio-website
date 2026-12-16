import { createVoyageRoute, getNextRouteStop, type IslandId } from '../content/route'
import type { EnhancementContext } from '../enhance/registry'
import type { ScrollDirection, VoyageProgressDetail } from '../motion/flythrough'
import { activeIsland } from './active'
import { poseState } from './bearing'
import '../styles/pose.css'

function buildHandDrawnLogPoseSvg(doc: Document): {
  svg: SVGSVGElement
  needleGroup: SVGGElement
  activeNeedle: SVGPathElement
  restBar: SVGPathElement
} {
  const host = doc.createElement('span')
  host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="68" height="68" class="log-pose-svg" aria-hidden="true"><path d="M5 34q27 8 54 0v16q-27 10-54 0zm4 8h2m42 0h2" fill="#ad3b35" stroke="#221e23" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="32" cy="42" rx="23" ry="8" fill="#c58b53" stroke="#221e23" stroke-width="2.2"/><path d="M11 40C11 5 53 5 53 40c-4 11-38 11-42 0Z" fill="#b3dcd4" stroke="#142d40" stroke-width="2.2"/><path d="M16 32q3-14 13-15m-8 26q11 4 22 0" fill="none" stroke="#faf1da" stroke-width="2.6" stroke-linecap="round"/><g class="log-pose-needle" aria-hidden="true"><path class="log-pose-arrow" d="M17 29 L29 22 L48 29 L29 36 L33 29 Z" fill="#932c30" stroke="#221e23" stroke-width="1.4" stroke-linejoin="round"/><path class="log-pose-rest-bar" d="M22 27h20v4H22z" fill="#80654d" stroke="#221e23" stroke-width="1.4" style="display:none"/></g><circle cx="32" cy="29" r="3.2" fill="#142d40" stroke="#faf1da" stroke-width="1"/></svg>'
  const svg = host.firstElementChild as SVGSVGElement
  const needleGroup = svg.querySelector('.log-pose-needle') as SVGGElement
  const activeNeedle = svg.querySelector('.log-pose-arrow') as SVGPathElement
  const restBar = svg.querySelector('.log-pose-rest-bar') as SVGPathElement
  return { svg, needleGroup, activeNeedle, restBar }
}

function directionArrow(direction: ScrollDirection | null): string {
  const arrows: Record<ScrollDirection, string> = {
    right: '→',
    left: '←',
    down: '↓',
  }
  return direction ? arrows[direction] : ''
}

export function mount({ root, events }: EnhancementContext) {
  const nav = root.querySelector<HTMLElement>('header nav[aria-label="Voyage route"]')
  if (!nav) return
  const doc = nav.ownerDocument
  const route = createVoyageRoute()
  const routeById = new Map(route.map(s => [s.id, s]))
  const stops = route.map(({ id, headingId }) => {
    const heading = root.querySelector('#' + headingId)
    if (!heading) throw new Error('Missing voyage heading: ' + headingId)
    return { id, heading }
  })

  const originalId = nav.id
  nav.id ||= 'voyage-route'
  const link = doc.createElement('a')
  link.className = 'log-pose'
  link.href = '#' + nav.id

  const charm = doc.createElement('span')
  charm.className = 'log-pose-charm'
  const { svg, needleGroup, activeNeedle, restBar } = buildHandDrawnLogPoseSvg(doc)
  charm.append(svg)

  const tag = doc.createElement('span')
  tag.className = 'log-pose-tag'
  const stageLabel = doc.createElement('span')
  stageLabel.className = 'log-pose-stage'
  const cue = doc.createElement('span')
  cue.className = 'log-pose-cue'
  tag.append(stageLabel, ' ', cue)

  const description = doc.createElement('span')
  description.className = 'log-pose-description'
  description.setAttribute('aria-hidden', 'true')
  link.append(charm, tag, description)

  link.addEventListener('keydown', event => {
    if (event.key === 'Escape') link.dataset.dismissed = ''
  })
  const resetDescription = () => { delete link.dataset.dismissed }
  link.addEventListener('focus', resetDescription)
  link.addEventListener('pointerenter', resetDescription)
  nav.after(link)

  const navLinks = [...nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
  const navList = nav.querySelector<HTMLElement>('ul')

  let current: IslandId | undefined
  let flythroughDriven = false
  let scrollFrame = 0
  let scrollPending = false

  function syncNavCurrent(id: IslandId) {
    let activeLink: HTMLAnchorElement | undefined
    for (const item of navLinks) {
      if (item.getAttribute('href') === `#${id}`) {
        item.setAttribute('aria-current', 'location')
        activeLink = item
      } else {
        item.removeAttribute('aria-current')
      }
    }
    if (activeLink && navList && navList.scrollWidth > navList.clientWidth && typeof navList.scrollTo === 'function') {
      const targetLeft = activeLink.offsetLeft - (navList.clientWidth - activeLink.offsetWidth) / 2
      try {
        navList.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' })
      } catch {
        // Ignore jsdom or browsers without ScrollToOptions support
      }
    }
  }

  function applyState(
    id: IslandId,
    options?: {
      islandLabel: string
      nextIslandLabel: string | null
      direction: ScrollDirection | null
      bearing: number | null
    },
  ) {
    const state = poseState(id)
    const stop = routeById.get(id)!
    const nextStop = getNextRouteStop(id)
    link.dataset.island = id
    if (!flythroughDriven) syncNavCurrent(id)

    const bearing = options ? options.bearing : state.degrees
    const nextIsland = options ? options.nextIslandLabel : (nextStop?.loreLabel ?? null)
    const arrow = directionArrow(options ? options.direction : null)

    stageLabel.textContent = options ? options.islandLabel : stop.label
    cue.textContent = nextIsland
      ? `Next island: ${nextIsland}${arrow ? ` ${arrow}` : ''}`
      : 'Voyage complete'

    link.setAttribute('aria-label', `${stageLabel.textContent} ${cue.textContent}. Open voyage map.`)
    description.textContent = nextIsland
      ? `Scroll ${options?.direction ?? 'down'} ${arrow} · Next island: ${nextIsland}`
      : 'Voyage complete · Click Log Pose for Voyage Map'

    if (bearing === null) {
      activeNeedle.style.display = 'none'
      restBar.style.display = ''
      needleGroup.style.transform = ''
      link.dataset.resting = 'true'
    } else {
      activeNeedle.style.display = ''
      restBar.style.display = 'none'
      needleGroup.style.transform = `rotate(${bearing}deg)`
      delete link.dataset.resting
    }
  }

  function updateFromScroll() {
    if (flythroughDriven) return
    const id = activeIsland(stops, window.scrollY, window.innerHeight, doc.documentElement.scrollHeight)
    if (id === current) return
    current = id
    applyState(id)
    events.emit('island:change', { islandId: id })
  }

  function onScroll() {
    if (flythroughDriven) return
    if (scrollFrame !== 0) {
      scrollPending = true
      return
    }
    updateFromScroll()
    if (typeof window.requestAnimationFrame === 'function') {
      let inRaf = true
      const id = window.requestAnimationFrame(() => {
        scrollFrame = 0
        inRaf = false
        if (scrollPending) {
          scrollPending = false
          updateFromScroll()
        }
      })
      if (inRaf) scrollFrame = id
    }
  }

  const onVoyageProgress = (event: Event) => {
    const { islandId, islandLabel, nextIslandLabel, direction, bearing } = (event as CustomEvent<VoyageProgressDetail>).detail
    flythroughDriven = true
    current = islandId
    applyState(islandId, { islandLabel, nextIslandLabel, direction, bearing })
  }

  const onFlythroughStop = () => {
    flythroughDriven = false
    current = undefined
    updateFromScroll()
  }

  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateFromScroll)
  observer?.observe(doc.body)
  doc.addEventListener('voyage:progress', onVoyageProgress)
  doc.addEventListener('voyage:flythrough-stop', onFlythroughStop)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', updateFromScroll)
  updateFromScroll()

  return {
    dispose() {
      observer?.disconnect()
      if (scrollFrame !== 0) {
        window.cancelAnimationFrame?.(scrollFrame)
        scrollFrame = 0
      }
      doc.removeEventListener('voyage:progress', onVoyageProgress)
      doc.removeEventListener('voyage:flythrough-stop', onFlythroughStop)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', updateFromScroll)
      link.remove()
      if (!originalId) nav.removeAttribute('id')
    },
  }
}
