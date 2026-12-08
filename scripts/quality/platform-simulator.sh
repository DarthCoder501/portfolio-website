#!/bin/bash
# Records live Simulator Safari evidence. Runs on the macOS runner, where simctl exists.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root"
mkdir -p reports/evidence /tmp/p03-sim
pick=$(xcrun simctl list devices available --json | node --input-type=module -e '
  let raw = ""; process.stdin.on("data", c => raw += c); process.stdin.on("end", () => {
    const data = JSON.parse(raw);
    for (const [runtime, devices] of Object.entries(data.devices ?? {})) {
      if (!runtime.includes("iOS-")) continue;
      const phone = devices.find(device => device.isAvailable && device.name.startsWith("iPhone"));
      if (phone) { process.stdout.write(`${phone.udid}\n${phone.name}`); return; }
    }
    process.exit(1);
  });
')
udid=$(printf '%s' "$pick" | head -n 1)
name=$(printf '%s' "$pick" | tail -n 1)
xcrun simctl boot "$udid" || true
xcrun simctl bootstatus "$udid" -b
npm run preview -- --host 127.0.0.1 --port 4181 >/tmp/p03-sim/preview.log 2>&1 &
for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do curl -sf -o /dev/null http://127.0.0.1:4181/ && break; sleep 2; done
curl -sf -o /dev/null http://127.0.0.1:4181/
xcrun simctl openurl booted http://127.0.0.1:4181/
sleep 4
xcrun simctl io booted screenshot /tmp/p03-sim/shot.png
xcrun simctl list devices booted --json > /tmp/p03-sim/booted.json
container=$(xcrun simctl get_app_container booted com.apple.mobilesafari)
safari=$(plutil -extract CFBundleShortVersionString raw "$container/Info.plist")
bash scripts/quality/platform-cli.sh simulator --sha "$(git rev-parse HEAD)" --booted /tmp/p03-sim/booted.json \
  --device "$name" --url http://127.0.0.1:4181/ --safari-version "$safari" \
  --screenshot /tmp/p03-sim/shot.png --by "${GITHUB_ACTOR:-ci}" \
  --observation "Simulator Safari opened the production preview" --out reports/evidence
