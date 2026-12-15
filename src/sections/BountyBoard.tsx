import type { CSSProperties } from 'react'
import { IslandArt } from '../art/IslandArt'
import { PosterArt } from '../art/PosterArt'
import { AWARDS, CREWS, ROLES } from '../content/experience'
import type { RouteStop } from '../content/route'

function ScrollFlourish({ side }: { readonly side: 'left' | 'right' }) {
  return (
    <svg
      className={`poster-flourish poster-flourish--${side}`}
      viewBox="0 0 28 132"
      width="20"
      height="96"
      aria-hidden="true"
    >
      <path
        d="M20 8 C12 2 6 8 9 16 C12 23 19 26 16 36 C13 45 7 50 11 58 C14 63 20 62 18 67 C15 73 7 76 11 85 C16 96 19 106 11 116 C6 122 10 130 18 126 C23 123 21 116 16 117"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BerrySymbol() {
  return (
    <svg className="poster-berry-glyph" viewBox="0 0 36 44" width="24" height="30" aria-hidden="true">
      <path
        d="M15 4 V40 M21 4 V40 M10 11 H23 C28 11 30 14 30 17.5 C30 21 27 22.5 23 23 C28 23.5 31 26 31 30 C31 34 28 36 22 36 H9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function formatBountyDigits(bounty: string): string {
  return (parseFloat(bounty) * (bounty.endsWith('B') ? 1e9 : 1e6)).toLocaleString('en-US')
}

export function BountyBoard({ stop }: { readonly stop: RouteStop }) {
  const totalPosters = ROLES.length

  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}>
      <link rel="stylesheet" href="/src/styles/posters.css" />
      <h2 id={stop.headingId}>{stop.label}</h2>
      <ol data-board="posters" style={{ '--poster-count': totalPosters } as CSSProperties}>
        {ROLES.map((role, index) => (
          <li key={role.id} data-poster={role.id} style={{ '--poster-index': index } as CSSProperties}>
            <article className="poster-stage-pair">
              <div className="wanted-sheet">
                <p className="wanted-banner">WANTED</p>
                <div className="wanted-portrait-frame">
                  <PosterArt id={role.id} />
                </div>
                <div className="wanted-ledger">
                  <ScrollFlourish side="left" />
                  <div className="wanted-ledger-core">
                    <p className="wanted-clause">DEAD OR ALIVE</p>
                    <p className="wanted-epithet">{role.epithet}</p>
                    <p className="wanted-bounty">
                      <BerrySymbol />
                      <data value={role.bounty}>{formatBountyDigits(role.bounty)}</data>
                      <span className="wanted-bounty-dash" aria-hidden="true">—</span>
                    </p>
                  </div>
                  <ScrollFlourish side="right" />
                </div>
                <div className="wanted-footer" aria-hidden="true">
                  <p className="wanted-fineprint">
                    <span>GRAND LINE CAREER CHRONICLE</span>
                    <span>{role.employer.toUpperCase()} · {role.dates.toUpperCase()}</span>
                    <span>HOVER OR TAP TO REVEAL THE PORTRAIT</span>
                  </p>
                  <p className="wanted-marine">MARINE</p>
                </div>
              </div>

              <div className="poster-sea-channel" aria-hidden="true" />

              <div className="poster-dossier">
                <h3>{role.employer} · {role.role}</h3>
                <p className="dossier-dates">{role.dates}</p>
                <p className="dossier-label">Wanted for:</p>
                <ul className="dossier-highlights">
                  {role.highlights.map((text) => <li key={text}>{text}</li>)}
                </ul>
              </div>
            </article>
          </li>
        ))}
      </ol>
      <section aria-labelledby="recent-hauls-heading" data-strip="recognition" className="voyage-card recognition-card">
        <div className="recognition-grid">
          <div>
            <h3 id="recent-hauls-heading">Recent Hauls</h3>
            <ul>
              {AWARDS.map((a) => (
                <li key={a.id}>
                  <strong>{a.title}</strong>: {a.distinction}{a.date === undefined ? '' : ` (${a.date})`}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Crew flags</h3>
            <ul className="crew-flags-list">
              {CREWS.map((name) => <li key={name}>{name}</li>)}
            </ul>
          </div>
        </div>
      </section>
      <IslandArt islandId={stop.id} />
    </section>
  )
}
