# Editorial evidence

L01 reconciliation against integration `2bffecc15ddf94b9dc5b6586ac378a2b45756bd3`. Joshua Peguero owns public editorial sign-off. “Source-backed” means the listed evidence supports the current copy. Pending rows need Joshua’s confirmation before publication. This review records the existing C01–C05 wording and makes no public copy edits.

Sources are the supplied [Fall 2026 résumé](../../public/joshua-peguero-resume.pdf), Joshua’s launch and content specs (`SPEC-launch-readiness.md` and `SPEC-portfolio-content.md` in the planning checkout), and the repository evidence below. The oldest brief is superseded wherever the reviewed specs or decisions differ.

| Claim | Current public copy or decision | Evidence | Editorial status |
| --- | --- | --- | --- |
| Identity and pitch | Joshua Peguero. “I’m Joshua, a computer science student building machine learning systems and software people use.” Targets AI/ML Engineering and Software Engineering. | Résumé identity and education. Content spec, Departure and East Blue. | Pending Joshua confirmation of final pitch |
| East Blue | Grew up in Queens, New York, and is a first-generation student. Studies Computer Science at St. John’s University, 3.98 GPA, expected December 2027. TheOneRec illustrates what Joshua builds. | Résumé education and Projects. Content spec supplies personal wording. | Pending Joshua confirmation of Queens and first-generation wording |
| Contact and profiles | Departure and Raftel share the résumé, GitHub and LinkedIn destinations. Raftel shows the selectable school address `joshua.peguero24@my.stjohns.edu` with copy and manual fallback. | Résumé header and launch spec. [GitHub](https://github.com/DarthCoder501) · [LinkedIn](https://www.linkedin.com/in/joshua-peguero/) | Owner-selected destinations |
| St. John’s SWE | Software Engineering Intern, Dec 2024–May 2026. Full-stack LMS with a RAG assistant for 400+ users, answers under 12 seconds, idempotent DynamoDB transactions, 80% Vitest coverage. | Résumé Experience | Source-backed |
| St. John’s ML | Machine Learning Researcher, Jun–Aug 2025. BioClinicalBERT pulmonary embolism detection, AUC-ROC 0.91 to 0.98, F1 68% to 94%, one-month readmission recall 28% to 44%. | Résumé Experience | Source-backed |
| ACM | Treasurer, May 2026. Sponsorships grew annual budget 60%, funded 20+ events, 10+ workshops, repeat attendance up 15%. | Résumé Leadership supports results. Content spec supplies month and order. | Pending Joshua confirmation of month |
| GDG | President, May 2026. Official GDG North America chapter status and weekly Gemini API, Google Cloud and Vertex AI workshops. | Résumé Leadership supports results. Content spec supplies month and order. | Pending Joshua confirmation of month |
| Guardian Life | AI/ML Engineering Intern, May–Aug 2026. F1 improved by 10% on production XGBOrdinal across 4,000+ annual underwriting cases. Four-person team, five review workflows, about 150 engineering hours saved per year. | Résumé Experience. Retain the exact “10%” wording from the content spec. | Source-backed |
| MS Transverse | Incoming Data Engineering Intern, Jan. 2027 – May. 2027 · New York, NY. Joining the data engineering team to build reliable analytics pipelines and data infrastructure. | Owner-confirmed upcoming Spring 2027 internship (also reflected in East Blue copy). | Owner-confirmed |
| Capital One | Incoming Software Engineering Intern, Jun. 2027 – Aug. 2027 · Richmond, VA. Joining the software engineering organization to design and ship production systems at scale. | Owner-confirmed upcoming Summer 2027 internship (also reflected in East Blue copy). | Owner-confirmed |
| FBLA Nationals | June 2026, 3rd of 30+ teams, Technology and CS Case Competition. | Content spec, Recent Hauls | Pending Joshua confirmation |
| FBLA State | March 2026, 2nd. | Content spec, Recent Hauls | Pending Joshua confirmation |
| Queens College Databricks Hackathon | First place for “The 311 Blind Spot”. | Content spec, Recent Hauls | Pending Joshua confirmation |
| GitHire | February 2026, 3rd in Headstarter AI track and Fan Favorite at St. John’s Hacks. | Content spec, Recent Hauls | Pending Joshua confirmation |
| Crew flags | ColorStack, SHPE, ALPFA, HSF, MLT and FBLA. | Résumé Organizations and content spec | Source-backed |
| TheOneRec | Natural-language anime recommendations over 11K titles, ranked end to end in under 8 seconds. Chunked search cut peak production RAM 25%, from 800 to 600 MB, within Modal’s memory limit. | Résumé Projects and content spec. [Demo](https://the-one-rec-web.vercel.app) · [Repo](https://github.com/DarthCoder501/theOneRec) | Source-backed |
| Rotation | 24K fragrances, weather and activity, 32-dimensional Wear/Skip preferences, <1 ms personal and <38 ms catalog at zero server cost for ranking. Cross-device weights sync uses localStorage, Supabase, 1.5-second debounce and last-write-wins timestamps. | Résumé Projects and content spec. The qualifier applies only to ranking. [Demo](https://rotation-two.vercel.app) · [Repo](https://github.com/DarthCoder501/rotation) | Source-backed |
| JohnnyCheck | Joshua selected JohnnyCheck as the portfolio name. Unofficial Chrome extension shows Rate My Professors scores in St. John’s Banner 9. Worker matches, caches and rate-limits. No reading session cookies or student records. Includes the three-party non-affiliation statement. Observation covers KV, matching and caching. | Launch and content specs and [pinned README](https://github.com/DarthCoder501/JohnnyCheck/blob/9baac209733ea41d9d241d62ebdafac0226fbce9/README.md). The repo slug is JohnnyCheck. The README and [extension manifest](https://github.com/DarthCoder501/JohnnyCheck/blob/9baac209733ea41d9d241d62ebdafac0226fbce9/extension/manifest.json) use “Red Storm Professor Ratings”. [The pinned content script](https://github.com/DarthCoder501/JohnnyCheck/blob/9baac209733ea41d9d241d62ebdafac0226fbce9/extension/src/content-script.ts) verifies TypeScript. [Chrome Web Store](https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc) · [Repo](https://github.com/DarthCoder501/JohnnyCheck) | Owner-selected portfolio name. Card links to the Chrome Web Store listing and repository. |

## Artifact and lore checks

- The supplied and tracked résumé match SHA-256 `6e918338bbfa87e2affcaee8322e52eabeb4f89d13a4fef69282d5574bbd8fa8`. The production copy is linked at `/joshua-peguero-resume.pdf` from Departure and Raftel. The extracted PDF text identifies Joshua and the school address, with expected graduation in Dec. 2027.
- Seven roles in chronological order. St. John’s SWE is The Scholar’s Shipwright (30M), St. John’s ML is The Doctor of Data (100M), ACM is The Quartermaster (300M), GDG is The Chapter Captain (400M), Guardian Life is The Risk Classifier (500M), MS Transverse is The Pipeline Navigator (1.5B), and Capital One is The Grand Architect (3B). These are fictional berry bounties covering all seven `BOUNTY_LADDER` rungs. Joshua reviews labels with final poster art.
- The [C05 glossary](../../src/content/devil-fruits.ts) matches all sixteen content-spec pairs from Python through Browser extension. It uses `Hebi Hebi no Mi, Model: Python` and `Kuraudo Kuraudo no Mi` to avoid bare `Hebi Hebi` and `Kumo Kumo`. The three cards display one fruit each with plain technology names. No optional fruit classes are displayed.

| Project | Fruit and plain technology | Observation | Armament | Conqueror’s |
| --- | --- | --- | --- | --- |
| TheOneRec | Bekutoru Bekutoru no Mi · BGE embeddings and vector search | Cross-encoder reranker | Modal, FastAPI, Supabase, Next.js | Gemini query filtering |
| Rotation | Nekusuto Nekusuto no Mi · Next.js | pgvector | Supabase and localStorage sync | Gemini |
| JohnnyCheck | Kakuchō Kakuchō no Mi · browser extension | KV, matching and caching layers | Cloudflare Workers, Wrangler, Vitest, Playwright | — |

The content spec and Joshua’s recorded launch decision supply the Haki assignments. The asset sources, credits and final approval dependencies are in [Asset review](asset-review.md). L02 owns live link and human candidate verification.

## Deferred decisions

| Item | Owner | Prerequisite | Status |
| --- | --- | --- | --- |
| JohnnyCheck recording | Joshua | Supply and approve a recording for the named project | Deferred |
| C06 / M10 | Joshua | v1 complete, explicit collectible approval, then C06 contract before M10 implementation | Deferred |
| L03 | Joshua | L02 sign-off plus host, domain and separate public deployment authorization | Deferred |

Run the evidence checks with `npm run build` followed by `node --test tests/release/sources.test.js`. See also the C01–C05 content tests for full per-row fixture comparisons.
