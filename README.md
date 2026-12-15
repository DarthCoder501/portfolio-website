# Joshua Peguero’s Portfolio

![The Thousand Sunny at sunset beside the Log Pose and my five-stop portfolio map.](assets/readme-voyage.svg)

I’m Joshua Peguero, a computer science student building machine learning systems and software. I built my portfolio as a *One Piece*–inspired voyage. Follow the **Log Pose** to see what I’ve built, where I’ve worked, and how to reach me.

[Résumé](public/joshua-peguero-resume.pdf) · [GitHub](https://github.com/DarthCoder501) · [LinkedIn](https://www.linkedin.com/in/joshua-peguero/)

## Chapter 01 · The voyage

| Port | What you’ll find |
| --- | --- |
| **Departure** | My introduction, the Thousand Sunny, and the route chart |
| **East Blue** | My background and interests |
| **Bounty Board** | My experience and leadership, illustrated as wanted posters |
| **Grand Line** | My software and machine learning projects in a Devil Fruit carousel |
| **Raftel** | My contact details, résumé, and profiles |

## Chapter 02 · The Grand Line

Here are three things I’ve worked on.

- **TheOneRec** turns natural-language requests into anime recommendations. [Demo](https://the-one-rec-web.vercel.app) · [Source](https://github.com/DarthCoder501/theOneRec)
- **Rotation** recommends fragrances based on weather, activity, and personal taste. [Demo](https://rotation-two.vercel.app) · [Source](https://github.com/DarthCoder501/rotation)
- **JohnnyCheck** is an unofficial Chrome extension that shows Rate My Professors scores in St. John’s Banner 9. [Chrome Web Store](https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc) · [Source](https://github.com/DarthCoder501/JohnnyCheck)

## Chapter 03 · Run the portfolio locally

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
| `npm test` | Run Vitest and the Node.js bootstrap checks |

I built the portfolio with React and TypeScript, and I use Vite to generate the initial HTML. I keep section components in [`src/sections/`](src/sections/), my portfolio copy and links in [`src/content/`](src/content/), and the map and Log Pose logic in [`src/navigation/`](src/navigation/). [Project editing guide](docs/content/project-editing.md) · [Quality runners](docs/quality/runners.md)

---

I used the same Thousand Sunny, Log Pose, and chart art here as on my site. My portfolio’s fan art draws on Eiichiro Oda’s *One Piece* designs. [Voyage art](docs/art/voyage-inventory.md) · [Island art](docs/art/island-credits.md) · [Poster art](docs/art/poster-credits.md)
