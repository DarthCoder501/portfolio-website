# Joshua Peguero’s Portfolio

![The Thousand Sunny at sunset beside the Log Pose and my five-stop portfolio map.](assets/readme-voyage.svg)

I’m Joshua Peguero, a computer science student building machine learning systems and software. I built my portfolio as a *One Piece*–inspired voyage. Follow the **Log Pose** to see what I’ve built, where I’ve worked, and how to reach me.

[![Résumé](assets/readme/button-resume.svg)](public/joshua-peguero-resume.pdf) [![GitHub](assets/readme/button-github.svg)](https://github.com/DarthCoder501) [![LinkedIn](assets/readme/button-linkedin.svg)](https://www.linkedin.com/in/joshua-peguero/)

## ![The voyage](assets/readme/the-voyage.svg)

| Port | What you’ll find |
| --- | --- |
| **Departure** | My introduction, the Thousand Sunny, and the route chart |
| **East Blue** | My background and interests |
| **Bounty Board** | My experience and leadership, illustrated as wanted posters |
| **Grand Line** | My software and machine learning projects in a Devil Fruit carousel |
| **Raftel** | My contact details, résumé, and profiles |

## ![The Grand Line](assets/readme/grand-line.svg)

Here are three things I’ve worked on.

- **TheOneRec** turns natural-language requests into anime recommendations.

  [![TheOneRec demo](assets/readme/button-demo.svg)](https://the-one-rec-web.vercel.app) [![TheOneRec source](assets/readme/button-source.svg)](https://github.com/DarthCoder501/theOneRec)
- **Rotation** recommends fragrances based on weather, activity, and personal taste.

  [![Rotation demo](assets/readme/button-demo.svg)](https://rotation-two.vercel.app) [![Rotation source](assets/readme/button-source.svg)](https://github.com/DarthCoder501/rotation)
- **JohnnyCheck** is an unofficial Chrome extension that shows Rate My Professors scores in St. John’s Banner 9.

  [![JohnnyCheck on the Chrome Web Store](assets/readme/button-chrome-web-store.svg)](https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc) [![JohnnyCheck source](assets/readme/button-source.svg)](https://github.com/DarthCoder501/JohnnyCheck)

## ![Run my portfolio locally](assets/readme/run-locally.svg)

Use Node.js **24.14.0** and npm **11.9.0**.

```sh
git clone https://github.com/DarthCoder501/portfolio-website.git
cd portfolio-website
npm ci
npm run dev
```

Open the local URL printed by Vite.

| Command | What it does |
| --- | --- |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Check TypeScript across the app and test projects |
| `npm run lint` | Run ESLint |
| `npm test` | Run all Vitest tests, including the tooling harness, and the Node.js bootstrap checks |
| `npm run test:unit` | Run the fast suite without the nested tooling harness |
| `npm run test:tooling` | Exercise the real mutation, scanner, test and typecheck gates in isolation |

I built the portfolio with React and TypeScript, and I use Vite to generate the initial HTML. I keep section components in `src/sections/`, my portfolio copy and links in `src/content/`, and the map and Log Pose logic in `src/navigation/`.

[![Project editing guide](assets/readme/button-project-editing-guide.svg)](docs/content/project-editing.md) [![Quality runners](assets/readme/button-quality-runners.svg)](docs/quality/runners.md)

## ![Artwork credits](assets/readme/art-credits.svg)

I used the same Thousand Sunny, Log Pose, and chart art here as on my site. My portfolio’s fan art draws on Eiichiro Oda’s *One Piece* designs.

[![Voyage art](assets/readme/button-voyage-art.svg)](docs/art/voyage-inventory.md) [![Island art](assets/readme/button-island-art.svg)](docs/art/island-credits.md) [![Poster art](assets/readme/button-poster-art.svg)](docs/art/poster-credits.md)
