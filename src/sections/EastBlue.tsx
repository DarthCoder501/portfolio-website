import { IslandArt } from '../art/IslandArt'
import type { RouteStop } from '../content/route'

export function EastBlue({ stop }: { readonly stop: RouteStop }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id} className="voyage-card">
      <div className="island-stage-header">
        <div>
          <p className="storybook-chapter">Chapter I · Origin</p>
          <h2 id={stop.headingId}>{stop.label}</h2>
        </div>
        <IslandArt islandId={stop.id} />
      </div>
      <div className="east-blue-body">
        <p>
          Hello there! I’m Joshua, a CS student at St. John’s University who loves building things that make a difference
          with machine learning, data, and software engineering. Currently, I’m an incoming Data Engineering Intern at
          MS Transverse and an incoming Software Engineering Intern at Capital One, after previously interning as an
          AI/ML Engineering Intern at Guardian Life.
        </p>
        <p>
          Before that, I worked as a Software Engineering Intern at SJU building an AI-powered LMS for student ambassadors,
          and I’ve previously published ML research at NeurIPS and AAAI workshops. On campus, I conduct clinical ML
          research combining reports and EHR data to detect pulmonary embolism (PE) and predict readmissions, and serve
          as President of GDG on Campus and Treasurer of ACM.
        </p>
        <p>
          Outside of tech and classes, you can find me playing volleyball or watching the greatest anime of all time
          (One Piece). I’m always open to connecting with others in ML, data, and software engineering, so feel free to
          reach out!
        </p>
      </div>
    </section>
  )
}
