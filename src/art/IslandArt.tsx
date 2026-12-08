import type { IslandId } from '../content/route'

export function IslandArt({ islandId }: { readonly islandId: IslandId }) {
  return <div data-art-slot="island" data-island={islandId} aria-hidden="true" />
}
