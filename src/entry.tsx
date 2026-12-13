// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import { mountEnhancements } from './enhance/registry'

export const sessionPromise = mountEnhancements(document).then(async session => {
  try {
    const { mountPosters } = await import('./enhance/posters')
    mountPosters(document, session.events)
  } catch { /* keep the original static portraits */ }
  try {
    const { mountAbout } = await import('./enhance/about')
    mountAbout(document, session.events)
  } catch { /* keep static East Blue ocean */ }
  try {
    const { mountBoundaries } = await import('./enhance/boundaries')
    mountBoundaries(document, session.events)
  } catch { /* keep static island boundaries */ }
  return session
})
