import { IslandArt } from '../art/IslandArt'
import { PosterArt } from '../art/PosterArt'
import type { RouteStop } from '../content/route'

export function BountyBoard({ stop }: { readonly stop: RouteStop }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <h2 id={stop.headingId}>{stop.label}</h2>
      <PosterArt />
      <IslandArt islandId={stop.id} />
    </section>
  )
}
