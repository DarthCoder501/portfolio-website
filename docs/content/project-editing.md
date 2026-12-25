# Editing a project card

Edit the pitch, summary, technology groups and links in `src/content/projects.ts`. Use a short outcome in everyday language and explain how someone uses the project in the summary. The build validates each record and its Devil Fruit against the glossary in `src/content/devil-fruits.ts`.

Update the capability heading in `src/sections/GrandLine.tsx` and the screenshot in `public/art/projects/<id>.jpg`. Record its source in `docs/release/asset-review.md`. Check the preview at phone and desktop widths and verify that Escape returns to the same card.

## Fruit name

Double one Japanese-style word and add `no Mi`, as in `Taipu Taipu no Mi`. The static card shows the plain technology label directly under that name. The label is required and is not part of the fruit title.

Do not reuse a canon fruit name. Bare `Hebi Hebi no Mi` is canon, so Python is `Hebi Hebi no Mi, Model: Python`. Cloud is `Kuraudo Kuraudo no Mi`, not `Kumo Kumo no Mi`.

Leave fruit class off the card unless the edit turns it on. `Logia` is infrastructure and data, `Zoan` is models and animals, and `Paramecia` is tools.

## Haki

Supporting tools are not a second fruit. A card may use one, two, or all three groups:

| Key | Lore | Plain label | What belongs here |
|---|---|---|---|
| armament | Busoshoku | Armament Haki | infrastructure, hosting, hardening, and testing |
| observation | Kenbunshoku | Observation Haki | search, retrieval, matching, and caching |
| conqueror | Haoshoku | Conqueror’s Haki | LLMs |

The card shows tools under each Haki category and keeps the Japanese name in the heading tooltip. A tool may sit in only one group, and it may not repeat the main fruit’s plain technology.
