interface FruitPalette {
  readonly body: string
  readonly shade: string
  readonly stem: string
}

const FRUIT_PALETTES: Readonly<Record<string, FruitPalette>> = {
  // Exact colors from public/art/islands/devil-fruit.svg
  theonerec: { body: '#ac85bd', shade: '#8d66a0', stem: '#71945c' },
  rotation: { body: '#f2bd5c', shade: '#d49a38', stem: '#71945c' },
  johnnycheck: { body: '#7dc7bb', shade: '#5aa69b', stem: '#c58b53' },
}

function HandDrawnFruitSvg({ palette, className }: { readonly palette: FruitPalette; readonly className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 96 96" className={className}>
      <g stroke="#322640" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Hand-drawn curly stem from devil-fruit.svg */}
        <path fill={palette.stem} d="M48 31C35 11 59 1 64 9c4 8-12 12-12 6 9 1 7-7 2-4-7 4-5 14 1 17Z" />
        {/* Hand-drawn fruit silhouette */}
        <path fill={palette.body} d="M48 29c42-22 56 32 23 53-12 8-36 8-49-2C-8 56 10 11 48 29Z" />
        {/* Flat cel-shaded bottom crescent (storybook shadow, zero neon glow) */}
        <path fill={palette.shade} stroke="none" opacity="0.55" d="M23 74c15 10 38 10 50-1 8-7 12-17 11-26 3 15-4 30-15 36-12 7-34 7-46-2-6-4-10-10-12-17 3 4 7 7 12 10Z" />
        {/* Crisp ink outline over shadow */}
        <path fill="none" d="M48 29c42-22 56 32 23 53-12 8-36 8-49-2C-8 56 10 11 48 29Z" />
        {/* Exact hand-inked karakusa swirls from devil-fruit.svg */}
        <path
          fill="none"
          d="M34 39c-14-7-20 11-9 14 7 2 10-7 4-7m28-9c11-7 20 6 12 12-7 5-13-4-7-7M42 50c17-4 23 19 9 24-10 4-18-11-7-13 6-1 7 6 2 7m-25-2c8-6 16 2 12 8m43-18c-9 0-13 11-8 15"
        />
        {/* Small flat cream storybook highlight dot */}
        <path fill="none" stroke="#faf1da" strokeWidth="2.8" d="M24 38c3-5 8-7 13-7" />
      </g>
    </svg>
  )
}

/**
 * 3D extruded cel-shaded figurine of the original hand-drawn devil-fruit.svg
 * resting on a hand-inked circular wooden turntable pedestal.
 */
export function DevilFruit3D({ id }: { readonly id: string }) {
  const palette = FRUIT_PALETTES[id] ?? FRUIT_PALETTES.theonerec
  return (
    <div className={`devil-fruit-3d devil-fruit-3d--${id}`} aria-hidden="true">
      <div className="devil-fruit-stack">
        <HandDrawnFruitSvg palette={palette} className="devil-fruit-layer devil-fruit-layer--back" />
        <HandDrawnFruitSvg palette={palette} className="devil-fruit-layer devil-fruit-layer--mid" />
        <HandDrawnFruitSvg palette={palette} className="devil-fruit-layer devil-fruit-layer--front" />
      </div>
      <span className="devil-fruit-pedestal" />
    </div>
  )
}
