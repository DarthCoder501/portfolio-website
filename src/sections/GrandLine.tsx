import { IslandArt } from '../art/IslandArt'
import type { RouteStop } from '../content/route'

export function GrandLine({ stop }: { readonly stop: RouteStop }) {
  return (
    <section
      id={stop.id}
      aria-labelledby={stop.headingId}
      data-island={stop.id}
      data-enhance="project-cylinder project-flip project-gesture"
    >
      <h2 id={stop.headingId}>{stop.label}</h2>
      <IslandArt islandId={stop.id} />
    </section>
  )
}
