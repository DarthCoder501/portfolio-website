# Editing a project card

Pick the core technology’s Devil Fruit from `src/content/devil-fruits.ts`, or coin a row with the same rules. Call `validateProjectLore` from `src/content/lore-rules.ts` on that card before committing it. Today the callers are the tests in `tests/content/devil-fruits.test.ts`. `vite build` does not run the validator until a later card authors project entries.

## Fruit name

Double one Japanese-style word and add `no Mi`, as in `Taipu Taipu no Mi`. Put the plain technology label on the line directly under that name. The label is required and is not part of the fruit title.

Do not reuse a canon fruit name. Bare `Hebi Hebi no Mi` is canon, so Python is `Hebi Hebi no Mi, Model: Python`. Cloud is `Kuraudo Kuraudo no Mi`, not `Kumo Kumo no Mi`.

Leave fruit class off the card unless the edit turns it on. `Logia` is infrastructure and data, `Zoan` is models and animals, and `Paramecia` is tools.

## Haki

Supporting tools are not a second fruit. A card may use one, two, or all three groups:

| Key | Lore | Plain label | What belongs here |
|---|---|---|---|
| armament | Busoshoku | Armament Haki | infrastructure, hosting, hardening, and testing |
| observation | Kenbunshoku | Observation Haki | search, retrieval, matching, and caching |
| conqueror | Haoshoku | Conqueror’s Haki | LLMs |

Each group shows the lore name and the plain label. A tool may sit in only one group, and it may not repeat the main fruit’s plain technology.
