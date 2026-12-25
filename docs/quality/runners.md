# Runner matrix and evidence
`quality.yml` (PRs/pushes to `integration/portfolio-v1`): `contents: read`, no secrets, pinned actions, credential-free checkouts.
| Lane | Runner | Browser | Required |
|---|---|---|---|
| `linux-chromium` | `ubuntu-24.04` | Chromium 1366×768 | PR |
| `linux-iphone` | `ubuntu-24.04` | WebKit iPhone 13 emulation | PR |
| `windows-chromium` | `windows-latest` | Chromium | PR |
| `simulator-safari` | `macos-latest` | Safari in a booted iPhone Simulator | wave / final |

Linux and Windows both build and run the full test suite. Linux also runs lint and all four TypeScript projects. Security scans, mutation testing and browser runs have independent runners. The evidence job requires every matrix entry and the Simulator to pass, then verifies the uploaded wave evidence against the checked commit.

The shell lane runs all seven projects against static, development and preview servers. The remaining specs use only the static server and split across Chromium, Firefox, WebKit and iPhone lanes. To reproduce the complete matrix locally after building, run `PLATFORM_EVIDENCE_DIR=reports/evidence npx playwright test --config tests/tooling/platform-playwright.config.ts` with the browsers installed. Leave `PLATFORM_SUITE` unset for the complete run.

Playwright installs its locked browser versions on each cache miss. The security job caches scanner installations and always runs all three scans. Only `mutate:changed` reuses Stryker results. To force a fresh local run, move `reports/stryker-incremental.json` aside. The full mutation report and zero-survivor gate still apply.

## Simulator Safari
Emulation, tiny PNGs and invented `simctl` listings never close this lane. The `simulator` job on `macos-latest` boots an iPhone Simulator, serves `dist/`, opens Safari, and records the live session. A local full-Xcode Mac can do the same:
```sh
xcrun simctl list devices booted --json > booted.json
bash scripts/quality/platform-cli.sh simulator --sha <SHA> --booted booted.json --device "iPhone 16" \
  --url http://<host>:4181/ --safari-version <Safari> --screenshot shot.png --by <who> --observation "<seen>" --out reports/evidence
bash scripts/quality/platform-cli.sh verify --require wave --dir <artifacts> --sha <SHA>
```
`simulator` re-runs live `simctl`, requires `--booted` to match, rejects PNGs under 320×480; macOS wave verify rechecks the live device. Missing/emulated/fabricated → exit 1. Attach artifacts + `xcodebuild -version`. Physical iPhone/NVDA pending.
