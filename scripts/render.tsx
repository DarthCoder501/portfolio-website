import { renderToStaticMarkup } from 'react-dom/server'
import { Shell } from '../src/Shell'

export function renderDocument() {
  return '<!doctype html>' + renderToStaticMarkup(
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Joshua Peguero · Software projects</title>
      </head>
      <body>
        <Shell />
        <script type="module" src="/src/entry.tsx" />
      </body>
    </html>,
  )
}
