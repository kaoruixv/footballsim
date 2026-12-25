#!/bin/bash
# Run the same full desktop/mobile release gate as C6 on a host with localhost
# and Chrome access. Optional deployment only after all suites pass.
set -eu
cd "$(dirname "$0")/.."
candidate=$(git rev-parse HEAD)
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Working tree is not clean. Refusing to test or deploy.' >&2
  exit 1
fi
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-$PWD/../qa-release-080/playwright/package/index.mjs}"
export CHROME_BIN="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
test -r "$PLAYWRIGHT_MODULE" && test -x "$CHROME_BIN"
logs=$(mktemp -d "$PWD/../qa-club-elo-table/browser-XXXXXX")
echo "Candidate $candidate · logs $logs"
failed=0
run(){
  local name=$1
  shift
  echo "Running $name"
  if "$@" >"$logs/$name.log" 2>&1; then
    echo "PASS $name" | tee -a "$logs/summary.txt"
  else
    echo "FAIL $name" | tee -a "$logs/summary.txt"
    tail -20 "$logs/$name.log"
    failed=1
  fi
}
run build npm run build
if (( failed )); then exit 1; fi
run public-package npm run test:release
for suite in clubUiBrowser clubBrowser combinedCalendarBrowser; do
  run "$suite" node "scripts/$suite.mjs"
done
run combined-full node scripts/combinedCalendarBrowser.mjs --full-scope
for suite in international:browser national:browser timelines:browser 5c:public worker mobile performance; do
  run "${suite//:/-}" npm run "test:$suite"
done
cat "$logs/summary.txt"
if (( failed )); then echo "No deployment: QA failed."; exit 1; fi
if [[ "$candidate" != "$(git rev-parse HEAD)" || -n "$(git status --porcelain)" ]]; then
  echo 'Checkout changed during QA. Refusing deployment.' >&2
  exit 1
fi
echo "Full browser and packaging gate passed at $candidate"
if [[ "${1:-}" == --deploy ]]; then
  git fetch origin main
  git merge-base --is-ancestor FETCH_HEAD "$candidate" || { echo 'Remote main is newer or divergent; integrate first.' >&2; exit 1; }
  git push origin "$candidate:refs/heads/main"
  if command -v gh >/dev/null; then
    echo 'Deployment workflow (wait for success before confirming Pages):'
    gh run list --commit "$candidate" --limit 5 || true
  fi
fi
