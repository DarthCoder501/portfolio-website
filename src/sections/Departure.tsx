import { IslandArt } from '../art/IslandArt'
import { VoyageArt } from '../art/VoyageArt'
import type { RouteStop } from '../content/route'
import type { PublicIdentity } from '../content/schema'

export function Departure({ stop, identity }: { readonly stop: RouteStop; readonly identity: Readonly<PublicIdentity> }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id} className="departure-stage">
      <div className="voyage-card departure-copy">
        <div className="island-stage-header">
          <div>
            <p className="storybook-chapter">Logbook · Departure</p>
            <h1 id={stop.headingId}>{identity.name}</h1>
          </div>
          <IslandArt islandId={stop.id} />
        </div>
        <p className="departure-pitch">{identity.pitch}</p>
        <p className="departure-roles">Target roles: {identity.targetRoles.join(' and ')}.</p>
        <ul aria-label="Public profiles and résumé" className="voyage-actions">
          <li><a href={identity.links.resume} target="_blank" rel="noreferrer" className="voyage-btn--primary">Résumé (PDF)</a></li>
          <li><a href={identity.links.github} target="_blank" rel="noreferrer">Explore my projects on GitHub</a></li>
          <li><a href={identity.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
        </ul>
        <p className="departure-scroll-cue" aria-hidden="true">
          Scroll <span className="departure-scroll-horizontal">right → or </span>down ↓ to set sail across the Grand Line
        </p>
      </div>
      <div className="departure-ship-frame">
        <VoyageArt />
      </div>
    </section>
  )
}
