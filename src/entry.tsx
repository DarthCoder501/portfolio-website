// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import './styles/ocean.css'
import { mountDeparture } from './enhance/departure'
import { createVoyageEvents, mountEnhancements } from './enhance/registry'

const events = createVoyageEvents()
const departure = mountDeparture(document, events)
export const sessionPromise = mountEnhancements(document, undefined, { events }).then(async session => {
  const voyage = import('./enhance/responsive-voyage').then(({ mountFlythrough }) => mountFlythrough(document, session.events))
  // Keep direct links immediate. On ordinary visits, give the first paint priority.
  const optional = async () => {
    if (!location.hash && window.requestIdleCallback) {
      await new Promise<void>(resolve => window.requestIdleCallback(() => resolve(), { timeout: 300 }))
    }
    await Promise.allSettled([
      import('./enhance/posters').then(({ mountPosters }) => mountPosters(document, session.events)),
      import('./enhance/about').then(({ mountAbout }) => mountAbout(document, session.events)),
      import('./enhance/boundaries').then(({ mountBoundaries }) => mountBoundaries(document, session.events)),
      import('./enhance/resume-preview').then(({ mountResumePreview }) => mountResumePreview(document, session.events)),
    ])
  }
  await Promise.allSettled([departure, voyage, optional()])
  return session
})
