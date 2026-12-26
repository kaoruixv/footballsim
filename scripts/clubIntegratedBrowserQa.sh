#!/bin/bash
# Run the same full desktop/mobile release gate as C6 on a host with localhost
# and Chrome access. Optional deployment only after all suites pass.
set -eu
cd -P "$(dirname "$0")/.."
candidate=$(git rev-parse HEAD)
deploy=0
fresh=0
for arg in "$@"; do
  case "$arg" in
    --deploy) deploy=1 ;;
    --resume) ;; # resume is now the default
    --fresh) fresh=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Working tree is not clean. Refusing to test or deploy.' >&2
  exit 1
fi
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-$PWD/../qa-release-080/playwright/package/index.mjs}"
export CHROME_BIN="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
test -r "$PLAYWRIGHT_MODULE" && test -x "$CHROME_BIN"
root="$PWD/../qa-club-elo-table"
mkdir -p "$root"
# A second gate in the same worktree could replace dist mid-run.
lock="$root/lock-$(printf '%s' "$PWD" | shasum -a 256 | cut -d ' ' -f 1)"
if ! mkdir "$lock" 2>/dev/null; then
  echo "Another QA run owns $lock. Wait for it to finish; if it crashed, verify its PID is no longer running before removing the lock." >&2
  test ! -f "$lock/pid" || cat "$lock/pid" >&2
  exit 1
fi
echo "$$" >"$lock/pid"
trap 'rm -f "$lock/pid"; rmdir "$lock"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
logs=$(mktemp -d "$root/browser-XXXXXX")
echo "Candidate $candidate · logs $logs"
export QA_DIR="${QA_DIR:-$logs/screenshots}"
mkdir -p "$QA_DIR"
node scripts/qaReceiptTest.mjs
node scripts/qaReceipt.mjs init "$logs" "$candidate"
node scripts/qaReceipt.mjs artifact "$logs"
failed=0
run(){
  local name=$1 prior
  shift
  if (( ! fresh )) && prior=$(node scripts/qaReceipt.mjs reuse "$logs" "$name"); then
    echo "REUSED $name · $prior" | tee -a "$logs/reused.txt"
    echo "PASS $name" >>"$logs/summary.txt"
    return
  fi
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
node scripts/qaReceipt.mjs artifact "$logs"
# Subsequent receipts are restricted to the actual emitted artifact tree.
if [[ "$(cat "$logs/dist.sha256")" == missing ]]; then echo 'Production build missing.' >&2; exit 1; fi
run qa-ports node scripts/qaPortTest.mjs
run public-package npm run test:release
run club-ui node scripts/clubUi.mjs
run club-table-insights node scripts/clubTableInsights.mjs
run season-recovery node scripts/seasonRecovery.mjs
run combined-catalogue node scripts/combinedFullCatalogue.mjs
run national-shared-session node scripts/combinedNationalSession.mjs
run uefa-linked node scripts/clubUefa.mjs
run historical-club node scripts/allHistoricalClubFixtures.mjs
run historical-national node scripts/strictHistoricalFixtures.mjs
run elo-provisional node scripts/clubEloProvisional.mjs
run reserve-catalogue node scripts/clubReserveCatalogue.mjs
run club-reserve-rules node scripts/clubReserveRules.mjs
run elo-v6-replay node scripts/clubEloV2.mjs half-year-v6
run elo-v5-replay node scripts/clubEloV2.mjs half-year-v5
run elo-v4-replay node scripts/clubEloV2.mjs half-year-v4
run elo-save-archive node scripts/clubEloArchiveBrowser.mjs
run elo-v6-full-pyramid node scripts/clubAdvance.mjs half-year-v6 2030-07-01
run elo-v5-full-pyramid node scripts/clubAdvance.mjs half-year-v5 2030-07-01
for suite in clubUiBrowser clubBrowser combinedCalendarBrowser; do
  run "$suite" node "scripts/$suite.mjs"
done
run combined-full node scripts/combinedCalendarBrowser.mjs --full-scope
for suite in international:browser national:browser timelines:browser 5c:public worker; do
  run "${suite//:/-}" npm run "test:$suite"
done
run mobile npm run test:mobile
run performance npm run test:performance
run full-save-browser node scripts/saveBrowser.mjs
cat "$logs/summary.txt"
if (( failed )); then echo "No deployment: QA failed."; exit 1; fi
if [[ "$candidate" != "$(git rev-parse HEAD)" || -n "$(git status --porcelain)" ]] || ! node scripts/qaReceipt.mjs verify "$logs" "$candidate"; then
  echo 'Checkout changed during QA. Refusing deployment.' >&2
  exit 1
fi
echo "Full browser and packaging gate passed at $candidate"
if (( deploy )); then
  git fetch origin main
  git merge-base --is-ancestor FETCH_HEAD "$candidate" || { echo 'Remote main is newer or divergent; integrate first.' >&2; exit 1; }
  git push origin "$candidate:refs/heads/main"
  if command -v gh >/dev/null; then
    echo 'Deployment workflow (wait for success before confirming Pages):'
    run_id=''
    for attempt in {1..15}; do
      run_id=$(gh run list --workflow deploy.yml --commit "$candidate" --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null || true)
      [[ -n "$run_id" ]] && break
      sleep 4
    done
    if [[ -n "$run_id" ]]; then
      gh run watch "$run_id" --exit-status
      gh run view "$run_id" --json conclusion,headSha,url
      curl --fail --silent --show-error -o /dev/null https://kaoruixv.github.io/footballsim/
      echo 'Pages responds; deployment workflow passed.'
    else
      echo 'Push completed, but the Pages workflow has not been confirmed. Check GitHub Actions.' >&2
      exit 1
    fi
  else
    echo 'Push completed; verify the Deploy to GitHub Pages workflow before calling it live.'
  fi
fi
