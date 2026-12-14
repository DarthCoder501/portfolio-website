// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import './styles/ocean.css'
import { mountEnhancements } from './enhance/registry'

export const sessionPromise = mountEnhancements(document).then(async session => {
  await Promise.allSettled([
    import('./enhance/departure').then(({ mountDeparture }) => mountDeparture(document, session.events)),
    import('./enhance/posters').then(({ mountPosters }) => mountPosters(document, session.events)),
    import('./enhance/about').then(({ mountAbout }) => mountAbout(document, session.events)),
    import('./enhance/boundaries').then(({ mountBoundaries }) => mountBoundaries(document, session.events)),
  ])
  return session
})
