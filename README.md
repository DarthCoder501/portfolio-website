# Joshua Peguero’s Portfolio

![Voyage Log. A hand-inked manga spread with a ship at sea, a compass, and a dotted route between islands.](assets/readme-voyage.svg)

A *One Piece*–inspired portfolio for Joshua Peguero, a computer science student building machine learning systems and software. Follow the **Log Pose** from the opening scene to projects, experience, and contact.

[Résumé](public/joshua-peguero-resume.pdf) · [GitHub](https://github.com/DarthCoder501) · [LinkedIn](https://www.linkedin.com/in/joshua-peguero/)

## Chapter 01 · The voyage

| Port | What you’ll find |
| --- | --- |
| **Departure** | Joshua’s introduction, the ship, and the route chart |
| **East Blue** | Background and interests |
| **Bounty Board** | Experience and leadership, illustrated as wanted posters |
| **Grand Line** | Software and machine learning projects in a Devil Fruit carousel |
| **Raftel** | Contact, résumé, and profiles |

## Chapter 02 · The Grand Line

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

Vite builds the initial HTML from React and TypeScript. The section components live in [`src/sections/`](src/sections/), portfolio copy and links in [`src/content/`](src/content/), and the map and Log Pose logic in [`src/navigation/`](src/navigation/). [Project editing guide](docs/content/project-editing.md) · [Quality runners](docs/quality/runners.md)

---

The cover is an original manga-inspired illustration for this README. The site’s fan art draws on Eiichiro Oda’s *One Piece* designs. [Voyage art](docs/art/voyage-inventory.md) · [Island art](docs/art/island-credits.md) · [Poster art](docs/art/poster-credits.md)

Created in [T3 Code](https://t3.codes).
