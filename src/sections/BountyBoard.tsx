import { IslandArt } from '../art/IslandArt'
import { PosterArt } from '../art/PosterArt'
import { AWARDS, CREWS, ROLES } from '../content/experience'
import type { RouteStop } from '../content/route'

export function BountyBoard({ stop }: { readonly stop: RouteStop }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <link rel="stylesheet" href="/src/styles/posters.css" />
      <h2 id={stop.headingId}>{stop.label}</h2>
      <ol data-board="posters">
        {ROLES.map((role) => (
          <li key={role.id} data-poster={role.id}>
            <article>
              <p>WANTED</p>
              <PosterArt id={role.id} />
              <p>{role.epithet}</p>
              <p>DEAD OR ALIVE</p>
              <p>Fictional bounty · <span aria-hidden="true">฿</span><data value={role.bounty}>{(parseFloat(role.bounty) * (role.bounty.endsWith('B') ? 1e9 : 1e6)).toLocaleString('en-US')}</data> berries</p>
              <h3>{role.employer} · {role.role}</h3>
              <p>{role.dates}</p>
              <p>Wanted for:</p>
              <ul>{role.highlights.map((text) => <li key={text}>{text}</li>)}</ul>
            </article>
          </li>
        ))}
      </ol>
      <section aria-labelledby="recent-hauls-heading" data-strip="recognition">
        <h3 id="recent-hauls-heading">Recent Hauls</h3>
        <ul>{AWARDS.map((a) => <li key={a.id}><strong>{a.title}</strong>: {a.distinction}{a.date === undefined ? '' : ` (${a.date})`}</li>)}</ul>
        <h3>Crew flags</h3>
        <ul>{CREWS.map((name) => <li key={name}>{name}</li>)}</ul>
      </section>
      <IslandArt islandId={stop.id} />
    </section>
  )
}
