export function PosterArt({ id }: { readonly id: string }) {
  return (
    <div data-art-slot="poster" data-poster-portrait={id} aria-hidden="true">
      <img fetchPriority="low" decoding="async" src={`/art/posters/${id}-sketch.svg`} alt="" width="200" height="146" />
      <img fetchPriority="low" decoding="async" data-poster-reveal={id} src={`/art/posters/${id}-color.svg`} alt="" width="200" height="146" />
    </div>
  )
}
