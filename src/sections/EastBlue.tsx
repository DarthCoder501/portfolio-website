import { IslandArt } from '../art/IslandArt'
import { createPublicIdentity } from '../content/identity'
import type { RouteStop } from '../content/route'

export function EastBlue({ stop }: { readonly stop: RouteStop }) {
  const { background } = createPublicIdentity()

  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <h2 id={stop.headingId}>{stop.label}</h2>
      <p>
        I grew up in {background.hometown} and am a first-generation student studying {background.major} at {background.university}.
        My GPA is {background.gpa}, and I expect to graduate in {background.expectedGraduation}.
      </p>
      <p>I build software projects including TheOneRec, Rotation, and JohnnyCheck.</p>
      <p>
        {background.featuredProjectExample} uses natural-language queries to recommend anime from over 11K titles,
        returning ranked results in under 8 seconds end to end.
      </p>
      <IslandArt islandId={stop.id} />
    </section>
  )
}
