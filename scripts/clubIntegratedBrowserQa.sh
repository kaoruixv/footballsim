#!/bin/bash
# Run mandatory core + impact gates, expanding to full when required.
# Optional deployment only after all required gates pass.
# --full --parallel=10 runs all gates with one coordinator and up to ten memory-aware worker lanes.
set -eu
cd -P "$(dirname "$0")/.."
candidate=$(git rev-parse HEAD)
deploy=0
args=(--resume)
partial=0
club_update=0
explicit_only=0
force_full=0
verify_args=(--verify)
for arg in "$@"; do
  case "$arg" in
    --deploy) deploy=1 ;;
    --full) force_full=1; args+=("$arg"); verify_args+=("$arg") ;;
    --club-update) club_update=1; partial=1 ;;
    --only=*) explicit_only=1; partial=1; args+=("$arg") ;;
    --verify) explicit_only=1; partial=1; args+=("$arg") ;;
    *) args+=("$arg") ;;
  esac
done
if (( deploy && partial )); then echo "Deployment requires the full gate for its selected release scope (not --only)." >&2; exit 1; fi
if (( club_update && (explicit_only || force_full) )); then echo "--club-update cannot be combined with --only, --verify or --full." >&2; exit 1; fi
if (( club_update )); then
  scope=$(node --input-type=module -e 'import {clubUpdatePlan} from "./scripts/qaPlan.mjs"; console.log(clubUpdatePlan.map(([id])=>id).join(","))')
  args+=("--only=$scope")
  echo "Focused club-update QA; a release-scope receipt is still required."
fi
# For actual deployment, narrow only against a confirmed successful
# published main baseline. Missing/failed GH evidence forces all gates.
# The local preview can classify a branch without publishing it.
if (( deploy )); then
  git fetch origin main
  deployed_base=$(git rev-parse FETCH_HEAD)
  git merge-base --is-ancestor "$deployed_base" "$candidate" || { echo 'Remote main is newer or divergent; integrate first.' >&2; exit 1; }
  successful=''
  if command -v gh >/dev/null; then
    successful=$(gh run list --workflow deploy.yml --branch main --event push --status success --limit 1 --json headSha --jq '.[0].headSha' 2>/dev/null || true)
  fi
  if [[ "$successful" != "$deployed_base" || "$(git rev-parse refs/remotes/origin/main 2>/dev/null || true)" != "$deployed_base" ]]; then
    echo 'Successful published baseline not confirmed; requiring full QA.'
    if (( !force_full )); then args+=(--full); verify_args+=(--full); fi
  fi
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
node scripts/qaImpactTest.mjs
node scripts/qaRun.mjs "$root" "$key" "${args[@]}"
if (( deploy )); then
  git fetch origin main
  git merge-base --is-ancestor FETCH_HEAD "$candidate" || { echo 'Remote main is newer or divergent; integrate first.' >&2; exit 1; }
  test "$(git rev-parse FETCH_HEAD)" = "$deployed_base" || { echo 'Published baseline moved during QA; rerun.' >&2; exit 1; }
  node scripts/qaRun.mjs "$root" "$key" "${verify_args[@]}"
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
