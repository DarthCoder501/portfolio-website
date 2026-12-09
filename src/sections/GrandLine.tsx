import { IslandArt } from '../art/IslandArt'
import { PROJECT_ENTRIES } from '../content/projects'
import type { RouteStop } from '../content/route'

export function GrandLine({ stop }: { readonly stop: RouteStop }) {
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id} data-enhance="project-cylinder project-flip project-gesture">
      <h2 id={stop.headingId}>{stop.label}</h2>
      <IslandArt islandId={stop.id} />
      <ol data-project-list>
        {PROJECT_ENTRIES.map(({ record, fruit, haki }) => (
          <li key={record.id}>
            <article data-project={record.id}>
              <div className="project-front">
                <h3>{record.title}</h3>
                <p data-project-outcome>{record.outcome}</p>
                <p data-project-summary>{record.summary}</p>
                {record.nonAffiliation === undefined ? null : <p data-project-notice>{record.nonAffiliation}</p>}
              </div>
              <div className="project-back">
                <p data-fruit-name lang="ja-Latn">{fruit.name}</p>
                <p data-fruit-tech>{fruit.plainTech}</p>
                <ul data-haki-list>
                  {haki.map((group) => (
                    <li key={group.key} data-haki={group.key}>
                      <strong>{group.lore} / {group.functional}</strong>: {group.tools.join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
              <p data-project-links>
                {record.links.demo === undefined ? null : <a href={record.links.demo} rel="noreferrer">Try {record.title}</a>}
                <a href={record.links.repo} rel="noreferrer">Repository</a>
              </p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}
