# Asset evidence

L01 inventory at integration `2bffecc15ddf94b9dc5b6586ac378a2b45756bd3`. Joshua confirmed the project’s artwork permission direction in the launch spec and `tasks/decisions.md`. Specific rendition, placement and final credit approval remain open. A missing or unconfirmed credit blocks asset sign-off. The local SVGs are original portfolio drawings with the references below. There are no extracted models or official image files in the delivered set.

| Set | Credit and placement record | Final status |
| --- | --- | --- |
| Poster portraits | [V03 poster credits](../art/poster-credits.md). Original vectors after Eiichiro Oda’s ONE PIECE character designs (Shueisha / Toei Animation). | Pending Joshua confirmation |
| Island portraits | [V04 island credits](../art/island-credits.md). Original vectors after Oda’s designs, with character-specific official references. | Pending Joshua confirmation |
| Thousand Sunny | [V02 voyage inventory](../art/voyage-inventory.md). Original Sunny and Straw Hat flag drawing after Oda’s designs, wide and close crops in Departure. | Pending Joshua confirmation |
| Chart and Log Pose | [V02 voyage inventory](../art/voyage-inventory.md). Original nautical chart using P04 coordinates. Log Pose forms reference ONE PIECE vol. 12, ch. 105. | Pending Joshua confirmation |
| Hat and fruit | [V04 island credits](../art/island-credits.md). Luffy’s hat reference for the island accent and an original fruit motif on all project backs. | Pending Joshua confirmation |
| Playfair | Site typography by the Playfair Project Authors, [SIL OFL](../../public/art/islands/playfair-ofl.txt). | License identified |
| Klee One | [V04 island credits](../art/island-credits.md). Project fruit lettering, Klee Project Authors, [SIL OFL](../../public/art/islands/klee-one-ofl.txt). | License identified |

## Delivered placements and size

Sizes below are SVG viewBox dimensions and bytes on disk / gzip bytes from Node zlib defaults. Gzip sizes describe the files independently of future hosting settings. Poster pairs are shown sketch then color, both 200 × 146. Island portraits are 160 × 128. Paths are under [public/art](../../public/art/).

| Character or motif | Actual placement | Source file(s) | Bytes raw / gzip |
| --- | --- | --- | --- |
| Monkey D. Luffy | Bounty Board · Scholar’s Shipwright | `posters/sju-swe-{sketch,color}.svg` | 1013 / 506, 1013 / 534 |
| Roronoa Zoro | Bounty Board · Doctor of Data | `posters/sju-ml-{sketch,color}.svg` | 971 / 497, 971 / 516 |
| Nami | Bounty Board · Quartermaster | `posters/acm-{sketch,color}.svg` | 907 / 467, 907 / 486 |
| Usopp | Bounty Board · Chapter Captain | `posters/gdg-{sketch,color}.svg` | 1046 / 515, 1046 / 536 |
| Sanji | Bounty Board · Risk Classifier | `posters/guardian-{sketch,color}.svg` | 893 / 460, 893 / 482 |
| Nico Robin | Bounty Board · Grand Architect | `posters/capital-one-{sketch,color}.svg` | 1439 / 585, 1439 / 637 |
| Tony Tony Chopper | Departure | `islands/chopper.svg` | 953 / 506 |
| Nico Robin | East Blue | `islands/robin.svg` | 890 / 482 |
| Franky | Bounty Board island frame | `islands/franky.svg` | 870 / 474 |
| Brook | Grand Line | `islands/brook.svg` | 947 / 495 |
| Jinbe | Raftel | `islands/jinbe.svg` | 945 / 511 |
| Thousand Sunny | Departure, wide and up to 32rem | `voyage/sunny.svg` 640 × 320, `voyage/sunny-phone.svg` 360 × 300 | 2115 / 871, 2118 / 878 |
| Chart | Departure chart | `voyage/chart.svg` 600 × 300 | 1211 / 586 |
| Log Pose | Departure chart legend, under sail and at Raftel | `voyage/pose-active.svg`, `voyage/pose-rest.svg`, both 64 × 64 | 653 / 365, 641 / 355 |
| Straw hat and fruit | All five islands and project reverses, respectively | `islands/straw-hat.svg` 96 × 64, `islands/devil-fruit.svg` 96 × 96 | 519 / 318, 564 / 352 |
| Playfair | Site text and headings | `islands/playfair-normal.woff2`, `islands/playfair-italic.woff2` | 103836, 116888 WOFF2 (Latin subsets) |
| TheOneRec | [Public recommendation form](https://the-one-rec-web.vercel.app) | `projects/theonerec.jpg` | 71329 JPEG |
| Rotation | [Public catalog search](https://rotation-two.vercel.app/collection/search) | `projects/rotation.jpg` | 26033 JPEG |
| JohnnyCheck | [Chrome Web Store screenshot](https://chromewebstore.google.com/detail/red-storm-professor-ratin/fbbjgkdaglibafmfdfghbahjgmgcjebc) | `projects/johnnycheck.jpg` | 207332 JPEG |
| Klee One | Static fruit names | `islands/klee-one.woff2` | 12864 WOFF2 |

V04 supersedes early V02 proposed cast placements. [The delivered CSS](../../src/styles/cards.css) places the five island portraits above. Joshua reviews actual crops, character identification, registration, contrast and credits in both themes before release.
