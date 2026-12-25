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

## Club Elo development v2 · 2026-12-25

- Candidate code `1963f86f`, branch `codex/club-elo-v2`, based on `15e64417`. C0.18 raw packs and legacy half-year-v1 policy unchanged. The new policy uses a versioned 4,152-club simulation-only overlay, preserving all 208 user-edited cells and recalibrating 2,346 other cells; the edited local download is retained privately under `../club-elo-review/input/`. Calibration is reproducible with `scripts/calibrateClubEloV2.py`.
- New saves: seeded initial ±45 estimated/±12 other Elo, half-year ±26 for registered clubs, league mean pull up to 12, weak anchor beyond 100 points up to 5, elite gain damping, UEFA K18 vs domestic K12 plus 15% gain bonus. Dinamo Brest corrected in v2 editions.
- Verified: `npm run build`, `node scripts/clubEloV2.mjs` (both starts, linked UEFA/reserves, round-trip, split advance, league drift, European gains, 12 first-season and 3 five-season EPL samples), `node scripts/clubSeason.mjs` (legacy dates). Logs: `../club-elo-review/v2-*.log`. Browser suite blocked at localhost bind EPERM; not verified on desktop/mobile. EPL first-season titles still Arsenal/City only in 12 runs; 6 distinct winners across 3 five-year runs.
- Next: review calibration/variance and run full integration QA including desktop/mobile and long combined large-catalogue saves before release. No deployment or push authorized.
