import { createVoyageRoute, getNextRouteStop, type IslandId } from '../content/route'
import type { EnhancementContext } from '../enhance/registry'
import type { ScrollDirection, VoyageProgressDetail } from '../motion/flythrough'
import { activeIsland } from './active'
import { poseState } from './bearing'
import '../styles/pose.css'

const SVG_NS = 'http://www.w3.org/2000/svg'

function buildHandDrawnLogPoseSvg(doc: Document): {
  svg: SVGSVGElement
  needleGroup: SVGGElement
  activeNeedle: SVGPathElement
  restBar: SVGPathElement
} {
  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 64 64')
  svg.setAttribute('width', '68')
  svg.setAttribute('height', '68')
  svg.setAttribute('class', 'log-pose-svg')
  svg.setAttribute('aria-hidden', 'true')

  const make = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>) => {
    const node = doc.createElementNS(SVG_NS, tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
    return node
  }

  // Exact hand-drawn Log Pose wrist strap, brass collar, mint glass dome & highlights from pose-active.svg
  svg.append(
    make('path', {
      d: 'M5 34q27 8 54 0v16q-27 10-54 0zm4 8h2m42 0h2',
      fill: '#ad3b35',
      stroke: '#221e23',
      'stroke-width': '2.2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
    make('ellipse', {
      cx: '32',
      cy: '42',
      rx: '23',
      ry: '8',
      fill: '#c58b53',
      stroke: '#221e23',
      'stroke-width': '2.2',
    }),
    make('path', {
      d: 'M11 40C11 5 53 5 53 40c-4 11-38 11-42 0Z',
      fill: '#b3dcd4',
      stroke: '#142d40',
      'stroke-width': '2.2',
    }),
    make('path', {
      d: 'M16 32q3-14 13-15m-8 26q11 4 22 0',
      fill: 'none',
      stroke: '#faf1da',
      'stroke-width': '2.6',
      'stroke-linecap': 'round',
    }),
  )

  const needleGroup = make('g', {
    class: 'log-pose-needle',
    'aria-hidden': 'true',
  })
  const activeNeedle = make('path', {
    class: 'log-pose-arrow',
    d: 'M17 29 L29 22 L48 29 L29 36 L33 29 Z',
    fill: '#932c30',
    stroke: '#221e23',
    'stroke-width': '1.4',
    'stroke-linejoin': 'round',
  })
  const restBar = make('path', {
    class: 'log-pose-rest-bar',
    d: 'M22 27h20v4H22z',
    fill: '#80654d',
    stroke: '#221e23',
    'stroke-width': '1.4',
  })
  restBar.style.display = 'none'

  needleGroup.append(activeNeedle, restBar)
  svg.append(
    needleGroup,
    make('circle', { cx: '32', cy: '29', r: '3.2', fill: '#142d40', stroke: '#faf1da', 'stroke-width': '1' }),
  )

  return { svg, needleGroup, activeNeedle, restBar }
}

function directionArrow(direction: ScrollDirection | null): string {
  if (direction === 'right') return '→'
  if (direction === 'left') return '←'
  if (direction === 'down') return '↓'
  return ''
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
  stageLabel.textContent = 'Departure · Intro'
  const cue = doc.createElement('span')
  cue.className = 'log-pose-cue'
  cue.textContent = 'Next island: East Blue →'
  tag.append(stageLabel, cue)

  const description = doc.createElement('span')
  description.className = 'log-pose-description'
  link.append(charm, tag, description)

  link.addEventListener('keydown', event => {
    if (event.key === 'Escape') link.dataset.dismissed = ''
  })
  const resetDescription = () => { delete link.dataset.dismissed }
  link.addEventListener('focus', resetDescription)
  link.addEventListener('pointerenter', resetDescription)
  nav.after(link)

  let current: IslandId | undefined
  let flythroughDriven = false

  function applyState(
    id: IslandId,
    options?: {
      islandLabel?: string
      nextIslandLabel?: string | null
      direction?: ScrollDirection | null
      bearing?: number | null
      isLast?: boolean
    },
  ) {
    const state = poseState(id)
    const stop = routeById.get(id)!
    const nextStop = getNextRouteStop(id)
    link.dataset.island = id

    const isLast = options?.isLast ?? state.degrees === null
    const bearing = options?.bearing !== undefined ? options.bearing : state.degrees
    const nextIsland = options?.nextIslandLabel !== undefined ? options.nextIslandLabel : (nextStop?.loreLabel ?? null)
    const arrow = directionArrow(options?.direction ?? null)

    link.setAttribute('aria-label', nextStop ? `Open voyage map. Next island: ${nextStop.loreLabel}, ${nextStop.sectionLabel}.` : 'Voyage complete. Open map.')
    description.textContent = nextIsland
      ? `Scroll ${options?.direction ?? 'down'} ${arrow} · Next island: ${nextIsland}`
      : 'Voyage complete · Click Log Pose for Voyage Map'

    stageLabel.textContent = options?.islandLabel ?? stop.label
    cue.textContent = nextIsland
      ? `Next island: ${nextIsland}${arrow ? ` ${arrow}` : ''}`
      : 'Voyage complete'

    if (isLast || bearing === null) {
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

  const onVoyageProgress = (event: Event) => {
    const detail = (event as CustomEvent<VoyageProgressDetail>).detail
    if (!detail) return
    flythroughDriven = true
    current = detail.islandId
    applyState(detail.islandId, {
      islandLabel: detail.islandLabel,
      nextIslandLabel: detail.nextIslandLabel,
      direction: detail.direction,
      bearing: detail.bearing,
      isLast: detail.isLast,
    })
  }

  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateFromScroll)
  observer?.observe(doc.body)
  doc.addEventListener('voyage:progress', onVoyageProgress)
  window.addEventListener('scroll', updateFromScroll, { passive: true })
  window.addEventListener('resize', updateFromScroll)
  updateFromScroll()

  return {
    dispose() {
      observer?.disconnect()
      doc.removeEventListener('voyage:progress', onVoyageProgress)
      window.removeEventListener('scroll', updateFromScroll)
      window.removeEventListener('resize', updateFromScroll)
      link.remove()
      if (!originalId) nav.removeAttribute('id')
    },
  }
}
