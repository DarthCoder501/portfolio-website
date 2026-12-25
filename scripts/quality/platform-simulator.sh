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
preview_pid=
booted_here=false
cleanup() {
  if [ -n "$preview_pid" ]; then
    kill "$preview_pid" 2>/dev/null || true
    wait "$preview_pid" 2>/dev/null || true
  fi
  if [ "$booted_here" = true ]; then xcrun simctl shutdown "$udid" || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if xcrun simctl boot "$udid"; then booted_here=true; fi
xcrun simctl bootstatus "$udid" -b
sleep 5
host=$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || true)
if [ -z "$host" ]; then host=127.0.0.1; fi
url="http://${host}:4181/"
node node_modules/vite/bin/vite.js preview --host 0.0.0.0 --port 4181 --strictPort >/tmp/p03-sim/preview.log 2>&1 &
preview_pid=$!
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if curl -sf -o /dev/null "$url"; then break; fi
  if [ "$host" != "127.0.0.1" ] && curl -sf -o /dev/null "http://127.0.0.1:4181/"; then
    url="http://127.0.0.1:4181/"
    break
  fi
  sleep 2
done
if ! curl -sf -o /dev/null "$url"; then
  cat /tmp/p03-sim/preview.log >&2 || true
  exit 7
fi
xcrun simctl launch "$udid" com.apple.mobilesafari || true
opened=0
for _ in 1 2 3 4 5 6 7 8; do
  if xcrun simctl openurl "$udid" "$url"; then opened=1; break; fi
  sleep 5
done
[ "$opened" = 1 ]
sleep 4
xcrun simctl io "$udid" screenshot /tmp/p03-sim/shot.png
xcrun simctl list devices booted --json > /tmp/p03-sim/booted.json
container=$(xcrun simctl get_app_container "$udid" com.apple.mobilesafari)
safari=$(plutil -extract CFBundleShortVersionString raw "$container/Info.plist")
bash scripts/quality/platform-cli.sh simulator --sha "$(git rev-parse HEAD)" --booted /tmp/p03-sim/booted.json \
  --device "$name" --url "$url" --safari-version "$safari" \
  --screenshot /tmp/p03-sim/shot.png --by "${GITHUB_ACTOR:-ci}" \
  --observation "Simulator Safari opened the production preview" --out reports/evidence
