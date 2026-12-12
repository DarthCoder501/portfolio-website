import { IslandArt } from '../art/IslandArt'
import { createPublicIdentity } from '../content/identity'
import type { RouteStop } from '../content/route'

export function Raftel({ stop }: { readonly stop: RouteStop }) {
  const { email, links } = createPublicIdentity()
  return (
    <section id={stop.id} aria-labelledby={stop.headingId} data-island={stop.id}
      style={{ paddingBlockEnd: '4rem' }}>
      <h2 id={stop.headingId}>{stop.label}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
        <span id="contact-address" style={{ WebkitUserSelect: 'text', userSelect: 'text', overflowWrap: 'anywhere' }}>{email}</span>
        <button id="copy-email" type="button" hidden>Copy email</button>
      </div>
      <p role="status" id="copy-feedback" style={{ minBlockSize: '3em' }} />
      <ul>
        <li><a href={links.github}>GitHub</a></li>
        <li><a href={links.linkedin}>LinkedIn</a></li>
        <li><a href={links.resume}>Résumé (PDF)</a></li>
      </ul>
      <IslandArt islandId={stop.id} />
      <script type="module" src="/src/enhance/contact.ts" />
    </section>
  )
}
