import { DevilFruit3D } from '../art/DevilFruit3D'
import { IslandArt } from '../art/IslandArt'
import { PROJECT_ENTRIES } from '../content/projects'
import type { RouteStop } from '../content/route'

function MiniLogPose({ angle }: { readonly angle: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width="24"
      height="24"
      className="btn-log-pose"
      aria-hidden="true"
    >
      <path
        d="M3 19.5q13 3.5 26 0v6.5q-13 4.5-26 0z"
        fill="#ad3b35"
        stroke="#251e1a"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="16" cy="21.8" rx="11.5" ry="3.6" fill="#c58b53" stroke="#251e1a" strokeWidth="1.5" />
      <path
        d="M5.2 20.5C5.2 3.2 26.8 3.2 26.8 20.5c-2 5-19.6 5-21.6 0Z"
        fill="#b3dcd4"
        stroke="#142d40"
        strokeWidth="1.5"
      />
      <path d="M8.5 15.5q1.5-5.5 5-6" fill="none" stroke="#faf1da" strokeWidth="1.6" strokeLinecap="round" />
      <g transform={`rotate(${angle} 16 14.2)`}>
        <path
          d="M6.2 14.2 L13.8 9.2 L27.2 14.2 L13.8 19.2 L16.6 14.2 Z"
          fill="#c42b31"
          stroke="#251e1a"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      </g>
      <circle cx="16" cy="14.2" r="2.1" fill="#142d40" stroke="#faf1da" strokeWidth="0.8" />
    </svg>
  )
}

export function GrandLine({ stop }: { readonly stop: RouteStop }) {
  const powers: Record<string, string> = {
    theonerec: 'Plain-English anime finder',
    rotation: 'Personal fragrance picker',
    johnnycheck: 'Class registration extension',
  }
  const labels = { armament: 'Armament · Infra', observation: 'Observation · Search', conqueror: 'Conqueror’s · AI' }
  return (
    <section
      id={stop.id}
      aria-labelledby={stop.headingId}
      data-island={stop.id}
      data-enhance="project-cylinder project-flip project-gesture"
      className="voyage-card grand-line-stage"
    >
      <svg className="hand-ink-defs" aria-hidden="true" width="0" height="0" focusable="false">
        <defs>
          <filter id="hand-ink-sketch" x="-14%" y="-30%" width="128%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="hand-ink-frame" x="-6%" y="-12%" width="112%" height="124%">
            <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <div className="island-stage-header">
        <div>
          <p className="storybook-chapter">Devil Fruit Compendium</p>
          <h2 id={stop.headingId}>Projects</h2>
          <p className="grand-line-hint">Swipe or drag left and right to spin the tray, or click any Devil Fruit to choose it.</p>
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
                <h4>{powers[record.id]}</h4>
                <p data-fruit-name lang="ja-Latn">{fruit.name}</p>
                <p data-fruit-tech>{fruit.plainTech}</p>
                <ul data-haki-list>
                  {haki.map((group) => (
                    <li key={group.key} data-haki={group.key}>
                      <strong title={group.lore}>{labels[group.key]}</strong>
                      {record.id === 'rotation' && group.key === 'armament' ? <span>{fruit.plainTech}</span> : null}
                      {group.tools.map(tool => <span key={tool}>{tool}</span>)}
                    </li>
                  ))}
                </ul>
              </div>
              <div data-project-links>
                {record.links.demo === undefined ? null : (
                  <a href={record.links.demo} target="_blank" rel="noreferrer" className="voyage-btn voyage-btn--primary">
                    <span>Try {record.title}</span>
                    <MiniLogPose angle={-38} />
                  </a>
                )}
                <a href={record.links.repo} target="_blank" rel="noreferrer" className="voyage-btn">
                  <span>Repository</span>
                  <MiniLogPose angle={-38} />
                </a>
                <button type="button" data-preview className="voyage-btn voyage-btn--preview" aria-haspopup="dialog">
                  <span>Preview</span>
                  <MiniLogPose angle={0} />
                </button>
              </div>
              <dialog aria-label={record.title + ' preview'}>
                <form method="dialog"><strong>{record.title}</strong><button aria-label="Close preview">×</button></form>
                <img loading="lazy" src={'/art/projects/' + record.id + '.jpg'} alt={powers[record.id] + ' interface'} />
              </dialog>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}
