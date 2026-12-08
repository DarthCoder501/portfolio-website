import { createPublicIdentity } from './content/identity'
import { createVoyageRoute } from './content/route'
import { BountyBoard } from './sections/BountyBoard'
import { Departure } from './sections/Departure'
import { EastBlue } from './sections/EastBlue'
import { GrandLine } from './sections/GrandLine'
import { Raftel } from './sections/Raftel'

export function Shell() {
  const route = createVoyageRoute()
  const identity = createPublicIdentity()
  const [intro, about, experience, projects, contact] = route

  return (
    <>
      <a href={about.fragment} data-slot="skip-link">Skip to {about.label}</a>
      <header>
        <nav aria-label="Voyage route">
          <ul>
            {route.map((stop) => (
              <li key={stop.id}>
                <a href={stop.fragment}>{stop.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main data-enhance="hat">
        <Departure stop={intro} identity={identity} />
        <EastBlue stop={about} />
        <BountyBoard stop={experience} />
        <GrandLine stop={projects} />
        <Raftel stop={contact} />
      </main>
    </>
  )
}
