# Runner matrix and evidence

`quality.yml` runs on pull requests and pushes to `integration/portfolio-v1` with `contents: read`, no secrets, credential-free checkouts and full-SHA action pins. `platform-evidence.test.ts` fails if any of that drifts.

| Evidence lane | Runner label | Browser | Required |
|---|---|---|---|
| `linux-chromium` | `ubuntu-24.04` | Playwright Chromium, 1366×768 | every PR |
| `linux-iphone` | `ubuntu-24.04` | Playwright WebKit, `iPhone 13` descriptor (emulation) | every PR |
| `windows-chromium` | `windows-2025` | Playwright Chromium | every PR |
| `simulator-safari` | local Mac | Safari in a booted iPhone Simulator | each wave and the final SHA |

Browser builds are pinned by the exact `@playwright/test` version in `package-lock.json`. Linux runs `npm run security` and Stryker on `scripts/quality/platform-*.js` with `--testFiles tests/tooling/platform-evidence.test.ts`. Both jobs upload `reports/`, failing Playwright traces and screenshots (`evidence-linux`, `evidence-windows`) even when a step fails.

## Evidence

`tests/tooling/platform-probe.spec.ts` writes `reports/evidence/<runner>-<project>.json` from inside each browser run: `process.platform`, `os.release()`, `browser.version()`, user agent, viewport width and commit. The probe reads the checked-out SHA from Git. `node scripts/quality/platform-cli.js verify --require pr --dir <dir> --sha <head SHA>` exits 1 when a required lane is missing, unreadable, for another commit, or contradicts its name (a Windows lane that ran on Linux, an iPhone lane that ran Chromium). The `evidence` job also fails when any platform job failed; nothing uses `continue-on-error`.

## Simulator Safari (local, each wave)

Emulation never satisfies this lane. Use a full Xcode, boot a named iPhone, serve `dist/` at an address the Simulator reaches, open it in Safari (in T3, via the Device panel), capture a screenshot, open the image, then record it:

```sh
xcrun simctl list devices booted --json > booted.json
node scripts/quality/platform-cli.js simulator --sha <SHA> --booted booted.json --device "iPhone 16" \
  --url http://<host>:4181/ --safari-version <observed Safari version> --screenshot shot.png --by <reviewer> --observation "<seen>" --out reports/evidence
node scripts/quality/platform-cli.js verify --require wave --dir <artifacts and reports> --sha <SHA>
```

`simulator` records only a device `simctl` lists as `Booted` on an `iOS x.y` runtime, this Mac's OS, the observed Safari version, a non-empty screenshot and a named observation. Without it `verify --require wave` exits 1 and the wave gate stays incomplete.

Download both runner artifacts from the integration push run. For the Simulator, attach the booted device listing, `xcodebuild -version` output and inspected screenshot alongside the JSON. Wave and final-SHA suites: run `npm ci`, `lint`, `typecheck`, `build`, `npm test`, `npm run test:browser`, `npx playwright test --config tests/tooling/platform-playwright.config.ts`, `npm run security`, `npm run mutate:core` and the Simulator step. Record commands, exit codes, run URLs, runner labels and SHA in the master tracker. Physical iPhone and NVDA checks stay manual and pending.
