# Runner matrix and evidence

`quality.yml` runs on pull requests and pushes to `integration/portfolio-v1` with `contents: read`, no secrets, credential-free checkouts and full-SHA action pins.

| Evidence lane | Runner label | Browser | Required |
|---|---|---|---|
| `linux-chromium` | `ubuntu-24.04` | Playwright Chromium, 1366×768 | every PR |
| `linux-iphone` | `ubuntu-24.04` | Playwright WebKit, `iPhone 13` descriptor (emulation) | every PR |
| `windows-chromium` | `windows-latest` | Playwright Chromium | every PR |
| `simulator-safari` | local Mac | Safari in a booted iPhone Simulator | each wave and the final SHA |

Browser builds are pinned by the exact `@playwright/test` version in `package-lock.json`. Linux runs all three desktop engines at 1366×768 and 1440×900 with additional runtime records in `reports/desktop`. Both runners include the browser accessibility smoke. Linux runs `npm run security` and strict mutation checks on logic changed since the PR base or prior integration push. Additional iPhone widths and rotation coverage land with the responsive features. Both jobs upload `reports/`, failing Playwright traces and screenshots (`evidence-linux`, `evidence-windows`) even when a step fails.

`tests/tooling/platform-probe.spec.ts` writes `reports/evidence/<runner>-<project>.json` from inside each browser run: `process.platform`, `os.release()`, `browser.version()`, user agent, viewport width and commit. `node scripts/quality/platform-cli.js verify --require pr --dir <dir> --sha <head SHA>` exits 1 when a required lane is missing, unreadable, for another commit, or contradicts its name (a Windows lane that ran on Linux, an iPhone lane that ran Chromium). The `evidence` job also fails when any platform job failed; nothing uses `continue-on-error`.

## Simulator Safari (local, each wave)

Emulation never satisfies this lane. Use a full Xcode, boot a named iPhone, serve `dist/` at an address the Simulator reaches, open it in Safari (in T3, via the Device panel), capture a screenshot, open the image, then record it:

```sh
xcrun simctl list devices booted --json > booted.json
node scripts/quality/platform-cli.js simulator --sha <SHA> --booted booted.json --device "iPhone 16" \
  --url http://<host>:4181/ --safari-version <observed Safari version> --screenshot shot.png --by <reviewer> --observation "<seen>" --out reports/evidence
node scripts/quality/platform-cli.js verify --require wave --dir <artifacts and reports> --sha <SHA>
```

`simulator` records only a device `simctl` lists as `Booted` on an `iOS x.y` runtime, this Mac's OS, the observed Safari version, a decodable PNG screenshot and a named observation. It copies the listing and screenshot beside the JSON, and the wave verifier checks both copies. Without it `verify --require wave` exits 1 and the wave gate stays incomplete.

Download both runner artifacts from the integration push run. For the Simulator, attach the copied evidence files and `xcodebuild -version` output. Wave and final-SHA suites: run `npm ci`, `lint`, `typecheck`, `build`, `npm test`, `npm run test:browser`, `npx playwright test --config tests/tooling/platform-playwright.config.ts`, `npm run security`, `npm run mutate:core` and the Simulator step. Record commands, exit codes, run URLs, runner labels and SHA in the master tracker. Physical iPhone and NVDA checks stay manual and pending.
