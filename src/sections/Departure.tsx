import { IslandArt } from '../art/IslandArt'
import { VoyageArt } from '../art/VoyageArt'
import type { RouteStop } from '../content/route'
import type { PublicIdentity } from '../content/schema'

export function Departure({ stop, identity }: { readonly stop: RouteStop; readonly identity: Readonly<PublicIdentity> }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <h1 id={stop.headingId} style={{
        inlineSize: 'fit-content',
        backgroundColor: 'var(--chart-navigation)',
        color: 'var(--chart-navigation-ink)',
        padding: '0.5em 1.25em 0.5em 0.65em',
        clipPath: 'polygon(0 0, 100% 0, 93% 50%, 100% 100%, 0 100%)',
      }}>{identity.name}</h1>
      <p>{identity.pitch}</p>
      <p>Target roles: {identity.targetRoles.join(' and ')}.</p>
      <ul aria-label="Public profiles and résumé">
        <li><a href={identity.links.resume}>Résumé (PDF)</a></li>
        <li><a href={identity.links.github}>Explore my projects on GitHub</a></li>
        <li><a href={identity.links.linkedin}>LinkedIn</a></li>
      </ul>
      <VoyageArt />
      <IslandArt islandId={stop.id} />
    </section>
  )
}
