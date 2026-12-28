#!/bin/bash
# Run the same full desktop/mobile release gate as C6 on a host with localhost
# and Chrome access. Optional deployment only after all suites pass.
set -eu
cd -P "$(dirname "$0")/.."
candidate=$(git rev-parse HEAD)
deploy=0
args=(--resume)
partial=0
club_update=0
explicit_only=0
for arg in "$@"; do
  case "$arg" in
    --deploy) deploy=1 ;;
    --club-update) club_update=1; partial=1 ;;
    --only=*) explicit_only=1; partial=1; args+=("$arg") ;;
    --verify) explicit_only=1; partial=1; args+=("$arg") ;;
    *) args+=("$arg") ;;
  esac
done
if (( deploy && partial )); then echo "Deployment requires the full gate." >&2; exit 1; fi
if (( club_update && explicit_only )); then echo "--club-update cannot be combined with --only or --verify." >&2; exit 1; fi
if (( club_update )); then
  scope=$(node --input-type=module -e 'import {clubUpdatePlan} from "./scripts/qaPlan.mjs"; console.log(clubUpdatePlan.map(([id])=>id).join(","))')
  args+=("--only=$scope")
  echo "Focused club-update QA; full release receipt still required."
fi
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-$PWD/../qa-release-080/playwright/package/index.mjs}"
export CHROME_BIN="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
root="$PWD/../qa-club-elo-table"
mkdir -p "$root"
key=$(printf '%s' "$PWD" | shasum -a 256 | cut -d ' ' -f 1)
# BSD flock follows the open file description through inherited fd 9.
# Never unlink this file. The kernel releases it when the last owner exits.
exec 9>>"$root/$key.lock"
python3 -c 'import fcntl,sys
try: fcntl.flock(9,fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError: sys.exit("QA already running in this worktree")'
node scripts/qaReceiptTest.mjs
node scripts/qaRun.mjs "$root" "$key" "${args[@]}"
if (( deploy )); then
  git fetch origin main
  git merge-base --is-ancestor FETCH_HEAD "$candidate" || { echo 'Remote main is newer or divergent; integrate first.' >&2; exit 1; }
  node scripts/qaRun.mjs "$root" "$key" --verify
  test "$(git rev-parse HEAD)" = "$candidate"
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
