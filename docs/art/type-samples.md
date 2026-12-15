# V01 chart type samples

Georgia gives chart headings broad serifs and a distinct silhouette. The
body uses the operating system’s UI face for metrics, links and prose.
Times New Roman and generic serif back up Georgia. Generic sans-serif
backs up system UI. Both stacks use installed faces from first paint,
with no download or late font swap. Headings have a 1.25 line height
and may wrap and grow. The reading column uses rems so its width does
not depend on the selected font.

The day surface is parchment with navy ink. The night surface is navy
with parchment ink. Signal red marks links by day and a lighter signal
tint carries them at night. Links keep their underline, and keyboard
focus uses a separate outline. The reading surface is solid in both
themes so contrast is independent of texture.

The V01 browser fixture appends the samples below to the built shell.
These examples are for type review and do not add portfolio sections.

- **Software Engineering Intern** checks the longest role title’s wrap.
- **Peak production RAM fell 25%, from 800 MB to 600 MB.** checks figures and units.
- **Kakuchō Kakuchō no Mi** checks both macrons. **Browser extension** is the plain technology label.

Run `npm run build` and
`npx playwright test --config tests/visual/theme.config.ts` to capture the
day and night themes at desktop and iPhone widths and the fallback at 320px.
Check the review images for clipping, legible glyphs and a clear focus outline.

Run this focused command alongside the shared browser suite for the full
regression. The shared Playwright configuration does not discover V01.
The blocked-asset run compares each direct child’s position and dimensions
after reload. The generic-font probe allows natural wrapping and checks
for clipping and horizontal overflow.
