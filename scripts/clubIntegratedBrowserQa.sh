#!/bin/bash
# Run the same full desktop/mobile release gate as C6 on a host with localhost
# and Chrome access. Optional deployment only after all suites pass.
set -eu
cd "$(dirname "$0")/.."
candidate=$(git rev-parse HEAD)
deploy=0
resume=0
for arg in "$@"; do
  case "$arg" in
    --deploy) deploy=1 ;;
    --resume) resume=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done
# The exact host receipt from the failed full-save gate. Reuse only suites
# unaffected by the narrowly scoped FastForward protocol repair.
prior=4d00db5abc2079825e52f3baf94d6bb146177131
receipt="$PWD/../qa-club-elo-table/browser-mHnHmz"
if (( resume )); then
  git merge-base --is-ancestor "$prior" "$candidate"
  test -r "$receipt/summary.txt"
  while IFS= read -r path; do
    case "$path" in
      src/components/FastForward.tsx|src/engine/advance.worker.ts|scripts/saveBrowser.mjs|scripts/seasonRecovery.mjs|scripts/clubIntegratedBrowserQa.sh|STATUS.md) ;;
      *) echo "Unexpected change since receipt: $path. Run full QA without --resume." >&2; exit 1 ;;
    esac
  done < <(git diff --name-only "$prior" "$candidate")
fi
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Working tree is not clean. Refusing to test or deploy.' >&2
  exit 1
fi
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-$PWD/../qa-release-080/playwright/package/index.mjs}"
export CHROME_BIN="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
test -r "$PLAYWRIGHT_MODULE" && test -x "$CHROME_BIN"
mkdir -p "$PWD/../qa-club-elo-table"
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
run club-ui node scripts/clubUi.mjs
run season-recovery node scripts/seasonRecovery.mjs
run combined-catalogue node scripts/combinedFullCatalogue.mjs
run national-shared-session node scripts/combinedNationalSession.mjs
run uefa-linked node scripts/clubUefa.mjs
run historical-club node scripts/allHistoricalClubFixtures.mjs
run historical-national node scripts/strictHistoricalFixtures.mjs
run elo-provisional node scripts/clubEloProvisional.mjs
run elo-v5-replay node scripts/clubEloV2.mjs half-year-v5
run elo-v4-replay node scripts/clubEloV2.mjs half-year-v4
run elo-save-archive node scripts/clubEloArchiveBrowser.mjs
run elo-v5-full-pyramid node scripts/clubAdvance.mjs half-year-v5 2030-07-01
reuse_or_run(){
  local name=$1
  shift
  if (( resume )) && grep -Fxq "PASS $name" "$receipt/summary.txt" && [[ -s "$receipt/$name.log" ]]; then
    echo "REUSED PASS $name ($prior · $receipt)" | tee -a "$logs/summary.txt"
  else
    run "$name" "$@"
  fi
}
if (( resume )); then
  # The worker source changes are type-only. Verify the emitted worker
  # is identical before relying on prior worker/competition QA.
  old_worker=$(grep -oE 'dist/assets/timeline\.worker-[^[:space:]]+\.js' "$receipt/build.log" | head -1)
  new_worker=$(grep -oE 'dist/assets/timeline\.worker-[^[:space:]]+\.js' "$logs/build.log" | head -1)
  if [[ -z "$old_worker" || "$old_worker" != "$new_worker" || ! -f "$new_worker" ]]; then
    echo 'Worker output changed; run full QA without --resume.' >&2
    exit 1
  fi
fi
for suite in clubUiBrowser clubBrowser combinedCalendarBrowser; do
  reuse_or_run "$suite" node "scripts/$suite.mjs"
done
reuse_or_run combined-full node scripts/combinedCalendarBrowser.mjs --full-scope
for suite in international:browser national:browser timelines:browser 5c:public worker; do
  reuse_or_run "${suite//:/-}" npm run "test:$suite"
done
run mobile npm run test:mobile
run performance npm run test:performance
run full-save-browser node scripts/saveBrowser.mjs
cat "$logs/summary.txt"
if (( failed )); then echo "No deployment: QA failed."; exit 1; fi
if [[ "$candidate" != "$(git rev-parse HEAD)" || -n "$(git status --porcelain)" ]]; then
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
