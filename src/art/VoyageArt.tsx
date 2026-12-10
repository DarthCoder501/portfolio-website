export function VoyageArt() {
  return (
    <>
      <link rel="stylesheet" href="/src/styles/chart-art.css" />
      <picture data-art-slot="voyage" aria-hidden="true">
        <source media="(max-width: 32rem)" srcSet="/art/voyage/sunny-phone.svg" width="360" height="300" />
        <img src="/art/voyage/sunny.svg" width="640" height="320" alt="" />
      </picture>
      <figure className="voyage-chart">
        <figcaption>Sailing chart</figcaption>
        <img src="/art/voyage/chart.svg" width="600" height="300" alt="" />
        <ol aria-label="Sailing order">
          <li><span className="voyage-marker" aria-hidden="true" />Departure · Intro</li>
          <li><span className="voyage-marker" aria-hidden="true" />East Blue · About</li>
          <li><span className="voyage-marker" aria-hidden="true" />Bounty Board · Experience</li>
          <li><span className="voyage-marker" aria-hidden="true" />Grand Line · Projects</li>
          <li><span className="voyage-marker" aria-hidden="true" />Raftel · Contact</li>
        </ol>
        <dl className="voyage-pose">
          <dt><img src="/art/voyage/pose-active.svg" width="64" height="64" alt="" />Under sail</dt>
          <dd>The Log Pose points to the next island.</dd>
          <dt><img src="/art/voyage/pose-rest.svg" width="64" height="64" alt="" /><span className="voyage-marker voyage-marker--contact" aria-hidden="true" />At Raftel · Contact</dt>
          <dd>Voyage complete. The needle rests.</dd>
        </dl>
      </figure>
    </>
  )
}
