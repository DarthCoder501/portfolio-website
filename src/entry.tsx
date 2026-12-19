// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import './styles/ocean.css'
import { mountDeparture } from './enhance/departure'
import { createVoyageEvents, mountEnhancements } from './enhance/registry'

const events = createVoyageEvents()
const departure = mountDeparture(document, events)
export const sessionPromise = mountEnhancements(document, undefined, { events }).then(async session => {
  await Promise.allSettled([
    departure,
    import('./enhance/posters').then(({ mountPosters }) => mountPosters(document, session.events)),
    import('./enhance/responsive-voyage').then(({ mountFlythrough }) => mountFlythrough(document, session.events)),
    import('./enhance/about').then(({ mountAbout }) => mountAbout(document, session.events)),
    import('./enhance/boundaries').then(({ mountBoundaries }) => mountBoundaries(document, session.events)),
    import('./enhance/resume-preview').then(({ mountResumePreview }) => mountResumePreview(document, session.events)),
  ])
  return session
})
