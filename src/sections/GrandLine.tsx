import { DevilFruit3D } from '../art/DevilFruit3D'
import { IslandArt } from '../art/IslandArt'
import { PROJECT_ENTRIES } from '../content/projects'
import type { RouteStop } from '../content/route'

export function GrandLine({ stop }: { readonly stop: RouteStop }) {
  return (
    <section
      id={stop.id}
      aria-labelledby={stop.headingId}
      data-island={stop.id}
      data-enhance="project-cylinder project-flip project-gesture"
      className="voyage-card grand-line-stage"
    >
      <div className="island-stage-header">
        <div>
          <p className="storybook-chapter">Choose a Devil Fruit · Projects</p>
          <h2 id={stop.headingId}>{stop.label}</h2>
          <p className="grand-line-hint">Swipe or drag left and right to spin the tray — click any Devil Fruit to choose it.</p>
        </div>
        <IslandArt islandId={stop.id} />
      </div>
      <ol data-project-list>
        {PROJECT_ENTRIES.map(({ record, fruit, haki }) => (
          <li key={record.id} data-fruit-item={record.id}>
            <button
              type="button"
              className="fruit-orb-trigger"
              data-fruit-trigger={record.id}
              aria-expanded="false"
              aria-label={`Choose ${record.title} — ${fruit.name}`}
            >
              <DevilFruit3D id={record.id} />
              <span className="fruit-orb-title">{record.title}</span>
              <span className="fruit-orb-subtitle" lang="ja-Latn">{fruit.name}</span>
            </button>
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
                {record.links.demo === undefined ? null : (
                  <a href={record.links.demo} target="_blank" rel="noreferrer" className="voyage-btn voyage-btn--primary">
                    Try {record.title}
                  </a>
                )}
                <a href={record.links.repo} target="_blank" rel="noreferrer" className="voyage-btn">Repository</a>
              </p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}
