# Current project status (short handoff)

## Public repository baseline
- Observed 2026-12-25: `main` at `3bb4dd7f1ee28022b2ba7aac6e848c81e01f4f11`, package/changelog version 1.3.0 (competition logos).
- Club data manifest: C0.18; Jan/Jul 2026 snapshots.
- This snapshot is not a claim of fresh QA, deployment verification or the status of unpushed worktrees. Confirm local HEAD and the user-designated baseline before starting.

## Workstreams
| Area | Handoff / source of truth |
|---|---|
| International / historical fixes | Current branch, relevant history and QA logs |
| Club season architecture and GUI | Current C6 worktrees and stage handoff; local changes must be explicitly confirmed |
| Shared performance | PERFORMANCE.md and benchmark evidence |
| Integration/release | TESTING.md, verified release candidate and its QA logs |

## Update on each completed task
Keep one current entry per workstream; replace stale entries instead of growing this file. Concurrent branches should maintain their own concise handoff if editing STATUS.md would conflict.

- Workstream / task:
- Base -> candidate commit and branch:
- Scope / reused components:
- Tests actually run (commands, results, relevant log location):
- Remaining blockers / next action:
- Deployment: not authorized unless explicitly requested; record actual state.

Older detailed material: PROJECT_STATE.md and existing stage handovers. Do not infer current branch status from old documentation.

## C6 memory integration · 2026-12-25

- Verified 425a907e on codex/c66-memory-rc. Ported 67479be7 to 5024601d, the documented 1029e2f9 build. Guidelines 514dd999 were applied via equivalent 0aa2b817.
- All 26 local checks, 11 browser suites and 170 historical batches passed. See [C66-INTEGRATION-QA.md](C66-INTEGRATION-QA.md) and [PERFORMANCE.md](PERFORMANCE.md). Both 2035 replays matched. Live heap fell 15–18%. Short-run maxRSS increased.
- Deployment requested. Connector write denied (403), sandbox Git DNS unavailable. Verify main and Pages after host push. Physical-device storage pressure remains untested.

## Club Elo development v3 · 2026-12-25

- Candidate code `7406eca5`, branch `codex/club-elo-v2`, based on `a017674e` (v2 code 1963f86f). New saves use half-year-v3; v1/v2 replay stays unchanged. The 4,152-club overlay retains all 208 user-edited cells and prior tier calibration. Spurs July 2026 base 1830 (Jan 1840); Forest July remains 1816. Raw C0.18 data unchanged.
- Opening swings: ±40 known, ±55 estimated; Jan/Jul ±35. Existing bounded league pull, anti-snowball and continental gain remain. New-save match chaos 55 (previous 35), which softens the effective strength-gap scale from .895 to .835 and raises form noise from .075 to .095, without altering historic results, base Elo or home advantage.
- 144 paired seeds, July 2026 EPL: Arsenal/City title share 133/144 → 119/144 for whole competition, 118/144 → 111/144 with calendar checkpoints. Reproduced final defaults. Initial 48 and separate 96 holdout recorded in `../club-elo-review/balance-*.log`. Sample does not guarantee future title distribution.
- Verified `npm run build`, `node scripts/clubEloV2.mjs` (v2), `node scripts/clubEloV2.mjs half-year-v3` (both starts, linked UEFA/reserves, checkpoint replay, Jan/Jul and preserved explicitly played future results), `node scripts/clubSeason.mjs` (v1), value and seed checks. Logs `../club-elo-review/v3-*.log`. Browser rerun blocked at localhost bind EPERM.
- Next: integrate with GUI workstream and run full integration desktop/mobile and large combined timeline QA; no push/deploy authorized.
