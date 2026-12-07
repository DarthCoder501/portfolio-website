# Runner matrix and evidence
`quality.yml` (PRs/pushes to `integration/portfolio-v1`): `contents: read`, no secrets, pinned actions, credential-free checkouts.
| Lane | Runner | Browser | Required |
|---|---|---|---|
| `linux-chromium` | `ubuntu-24.04` | Chromium 1366×768 | PR |
| `linux-iphone` | `ubuntu-24.04` | WebKit iPhone 13 emulation | PR |
| `windows-chromium` | `windows-latest` | Chromium | PR |
| `simulator-safari` | local Mac | Safari in booted iPhone Simulator | wave / final |
Linux records Firefox/WebKit desktop sizes, axe-scans `dist/`, runs security + changed mutation; jobs upload `reports/`/traces. `platform-probe.spec.ts` writes lane JSON; `verify --require pr` fails closed (no `continue-on-error`).
## Simulator Safari
Emulation, tiny PNGs and invented `simctl` listings never close this lane. Full Xcode → boot iPhone → serve `dist/` → Safari → real screenshot → inspect:
```sh
xcrun simctl list devices booted --json > booted.json
node scripts/quality/platform-cli.js simulator --sha <SHA> --booted booted.json --device "iPhone 16" \
  --url http://<host>:4181/ --safari-version <Safari> --screenshot shot.png --by <who> --observation "<seen>" --out reports/evidence
node scripts/quality/platform-cli.js verify --require wave --dir <artifacts> --sha <SHA>
```
`simulator` re-runs live `simctl`, requires `--booted` to match, rejects PNGs under 320×480; macOS wave verify rechecks the live device. Missing/emulated/fabricated → exit 1. Attach artifacts + `xcodebuild -version`. Physical iPhone/NVDA pending.
