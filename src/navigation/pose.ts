import { createVoyageRoute, type IslandId } from '../content/route'
import type { EnhancementContext } from '../enhance/registry'
import { activeIsland } from './active'
import { poseState } from './bearing'
import '../styles/pose.css'

export function mount({ root, events }: EnhancementContext) {
  const nav = root.querySelector<HTMLElement>('header nav[aria-label="Voyage route"]')
  if (!nav) return
  const doc = nav.ownerDocument
  const stops = createVoyageRoute().map(({ id, headingId }) => {
    const heading = root.querySelector('#' + headingId)
    if (!heading) throw new Error('Missing voyage heading: ' + headingId)
    return { id, heading }
  })

  const originalId = nav.id
  nav.id ||= 'voyage-route'
  const link = doc.createElement('a')
  link.className = 'log-pose'
  link.href = '#' + nav.id
  const needle = doc.createElement('span')
  needle.className = 'log-pose-needle'
  needle.setAttribute('aria-hidden', 'true')
  const description = doc.createElement('span')
  description.className = 'log-pose-description'
  link.append(needle, 'Map', description)
  link.addEventListener('keydown', event => {
    if (event.key === 'Escape') link.dataset.dismissed = ''
  })
  const resetDescription = () => { delete link.dataset.dismissed }
  link.addEventListener('focus', resetDescription)
  link.addEventListener('pointerenter', resetDescription)
  nav.after(link)

  let current: IslandId | undefined
  function update() {
    const id = activeIsland(stops, window.scrollY, window.innerHeight, doc.documentElement.scrollHeight)
    if (id === current) return
    current = id
    const state = poseState(id)
    link.dataset.island = id
    link.setAttribute('aria-label', state.name)
    description.textContent = state.description
    needle.textContent = state.degrees === null ? '●' : '➤'
    needle.style.transform = state.degrees === null ? '' : `rotate(${state.degrees}deg)`
    events.emit('island:change', { islandId: id })
  }
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
  observer?.observe(doc.body)
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
  update()
  return { dispose() {
    observer?.disconnect()
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
    link.remove()
    if (!originalId) nav.removeAttribute('id')
  } }
}
