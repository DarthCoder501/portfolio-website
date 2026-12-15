import { IslandArt } from '../art/IslandArt'
import { createPublicIdentity } from '../content/identity'
import type { RouteStop } from '../content/route'

export function Raftel({ stop }: { readonly stop: RouteStop }) {
  const { email, links } = createPublicIdentity()
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id} style={{ paddingBlockEnd: '4rem' }}>
      <div className="island-stage-header">
        <div>
          <p className="storybook-chapter">Final Island · Harbor</p>
          <h2 id={stop.headingId}>{stop.label}</h2>
        </div>
        <IslandArt islandId={stop.id} />
      </div>
      <p style={{ marginBlock: '0 1rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
        Final island reached. Let’s build something worth sailing for.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
        <span id="contact-address" style={{ WebkitUserSelect: 'text', userSelect: 'text', overflowWrap: 'anywhere' }}>{email}</span>
        <button id="copy-email" type="button" hidden>Copy email</button>
      </div>
      <p role="status" id="copy-feedback" />
      <ul className="voyage-actions">
        <li><a href={links.github} target="_blank" rel="noreferrer">GitHub</a></li>
        <li><a href={links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
        <li><a href={links.resume} target="_blank" rel="noreferrer" className="voyage-btn--primary">Résumé (PDF)</a></li>
      </ul>
      <script type="module" src="/src/enhance/contact.ts" />
    </section>
  )
}
