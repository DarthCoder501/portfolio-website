import { IslandArt } from '../art/IslandArt'
import { VoyageArt } from '../art/VoyageArt'
import type { RouteStop } from '../content/route'
import type { PublicIdentity } from '../content/schema'

export interface DepartureProps {
  readonly stop: RouteStop
  readonly identity: Readonly<PublicIdentity>
}

export function Departure({ stop, identity }: DepartureProps) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <h1 id={stop.headingId}>{identity.name}</h1>
      <p>{stop.label}</p>
      <p>I build software projects including TheOneRec, Rotation, and JohnnyCheck.</p>
      <a href={identity.links.github}>Explore my projects on GitHub</a>
      <VoyageArt />
      <IslandArt islandId={stop.id} />
    </section>
  )
}
