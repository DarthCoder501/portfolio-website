import type { IslandId } from '../content/route'

export function IslandArt({ islandId }: { readonly islandId: IslandId }) {
  return (
    <>
      <link rel="stylesheet" href="/src/styles/cards.css" precedence="island-art" />
      <link rel="stylesheet" href="/src/styles/raftel.css" precedence="island-art" />
      <div data-art-slot="island" data-island={islandId} aria-hidden="true">
        <div className="island-portrait" />
        <img className="island-hat" src="/art/islands/straw-hat.svg" alt="" width="96" height="64" loading="lazy" />
      </div>
    </>
  )
}
