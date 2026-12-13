// The portfolio is readable before this optional browser entry loads.
import './styles/base.css'
import { mountEnhancements } from './enhance/registry'

export const sessionPromise = mountEnhancements(document).then(async session => {
  try {
    const { mountPosters } = await import('./enhance/posters')
    mountPosters(document, session.events)
  } catch { /* keep the original static portraits */ }
  return session
})
