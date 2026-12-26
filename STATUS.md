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

## Club Elo development v4 · 2026-12-25

- Candidate code `7e391236` on `codex/club-elo-v2`, based on `c44db800` (v3). New saves use half-year-v4; v1/v2/v3 remain replayable. Calibrated 4,152-club overlay and raw packs unchanged; Spurs July 1830, Forest 1816.
- Opening swing ±20 for every club. January/July ordinary K-rated matches, league pull and European bonuses retained. Extra development swing only for actual Elo score minus expected score: deadband ±5 percentage points, sample shrinkage n/(n+8), seeded amplitude ±10%, cap ±35. No games or expected performance means zero extra swing. Match chaos 55 unchanged.
- `npm run build`, `node scripts/clubEloV2.mjs half-year-v4`, v2/v3 variants and `node scripts/clubSeason.mjs` (v1) passed. Full-settlement synthetic 2000 vs 1770 club winning 15/19 receives no extra development bonus; over/underperformance, idle clubs, both dates, UEFA, reserve and explicit match preservation verified. 48 EPL seed samples: seven champions in both modes; Arsenal/City won 37/48 whole competition and 35/48 calendar. Logs: `../club-elo-review/v4-*.log`, `balance-v4.log`.
- Browser QA remains sandbox-blocked from v3; no fresh browser claim. Full combined integration/desktop/mobile gate pending. Nothing pushed/deployed.

## Integrated club Elo + standings RC · 2026-12-25
- Combined Elo v4 `b1387a7f` and standings feature `a8a467b2` on private branch `codex/club-elo-table-rc`. Retained hidden Elo UI decision in the only conflict (SeasonTimeline); no data, simulation policy or save schema change beyond the incoming Elo branch.
- Candidate application code `c0b9d3aa` and test/host-runner updates through `411c7c0b`. Begin prepares the same packs/rosters and projects through the existing worker before committing. Browser test now waits for the exact revision with a bounded 45s cold-start budget, reports app errors immediately, and logs initialization duration. The original host timeout was not reproduced in local SSR.
- 20 local gates passed: build/release, club UI/insights, 10-seed edited/forked start + structured-clone check, v2/v3/v4 replay, club season, v1 full pyramid through 2035, v4 full pyramid through 2030 (both starts, 468,894 simulated and 15,184 historical scores), domestic, UEFA, historical and strict fixtures, national engine/editions/tactics/resume, and upgrade from verified `dbb5accd` (first invocation lacked required baseline argument; corrected retry passed). Logs: `../qa-club-elo-table/local/`, `../club-elo-table-*.log`.
- Host run of exact candidate `4d00db5a`: build/package and all 11 original browser suites passed (desktop/mobile); new full-save suite failed at fast-forward stress. Receipt: `../qa-club-elo-table/browser-mHnHmz/`. No deployment.
- Follow-up restores the compact UTF-8 fast-forward protocol from `3fa9e4b7` (unchanged emitted timeline worker `BEGwnrP2`); adds typed messages and a deterministic browser pause after three real committed seasons. Build, package and season recovery passed locally; resumed and uninterrupted season hashes match. Logs: `../club-elo-table-forward-*.log`.
- Next: `bash scripts/clubIntegratedBrowserQa.sh --resume --deploy` reuses nine unaffected suites from the exact host receipt only if the diff is narrowly scoped and the worker asset hash matches. Rebuilds, validates packaging/recovery and reruns mobile, performance and full save. Omit `--resume` to rerun everything. No push or deployment until the gate passes. Physical-device pressure remains untested.

## Club Elo v5 deployment candidate · 2026-12-25
- Integrated provisional fix `d62a9a2e` into `149bdb60` (local origin/main), application commit `2323c40e` on `codex/club-elo-v5-release`. Kept newer standings/coefficient-only UI and compact fast-forward recovery; all new club/combined saves use v5, existing ones backup-only. International-only saves unaffected.
- Fresh integrated build, public-package and three Greek/UEFA Jan–July replays passed (Kalamata 1352–1354). Logs: /tmp/club-v5-release-{build,package,provisional}.log.
- Host command `bash scripts/clubIntegratedBrowserQa.sh --deploy` runs every browser/recovery/package check plus v4/v5 replay, 2030 full pyramid and archival download QA. No reuse of old browser receipts. Push only after all pass and remote main is an ancestor. Host browser/long pyramid pending; no push performed here.

## Club Elo UI visibility hotfix · 2026-12-25
- Base `eea95891`, branch `codex/club-elo-v5-release`. Renamed the public navigation to UEFA coefficients, club tab/search to Club coefficients, retained both actual coefficient tables. Removed Workshop club/mixed rating-ordered lists and explicit rating-sort/pot shortcuts; club pots remain manually assignable. New club Workshop starters retain the selected field but list it alphabetically. Engine, data, national-only ratings and existing save schema untouched.
- Build, `node scripts/clubUi.mjs` (including new coefficient and Workshop visibility assertions), public package gate and diff check passed. Browser attempt failed at localhost bind EPERM before starting; logs /tmp/club-elo-privacy-{build,ui,package,browser}.log.
- Club Elo remains hidden in the public UI; client-side data is not access-controlled.

## Integrated 1.3.1 release candidate · 2026-12-25
- Branch `codex/release-131-integrated`; merged combined full modes `a340863d` (host receipt: 25/25 PASS, ../qa-club-elo-table/browser-WCCPU5/summary.txt) with Settings/developer-mode 1.3.1 `bc660e12`. Both source branches unchanged. Remote main verified at ancestor `149bdb60`.
- Full national interface, domestic cup routes, linked UEFA competitions, club settings, hidden club Elo and local-only developer inspector retained. Duplicate league names are disambiguated by competition code. Version 1.3.1.
- Full integrated runner (26 gates, adds club SSR UI regression) required; run without --resume. See root STATUS.md for exact candidate and actual QA receipt. No deployment performed.

## Completed-table INF badges · 2026-12-25
- Base `2f9a3874` on `codex/release-131-v6-reserves`. Keep ordinary European and promotion/relegation zones visible as provisional when a league is complete but linked competitions/exchanges are pending. Actual UEFA entries override stale league nominations; archive tables use the same context. No simulation or save changes.
- Table-insights regression, SSR club UI, build and public package passed; browser UI blocked before launch by localhost EPERM (logs /tmp/club-label-*.log). Added table-insights regression to host gate (31 checks). Full release gate still required; not deployed.

## Early standings clinches, UEFA history and embedded national controls · 2026-12-25
- Base `5ff6c22f` on `codex/release-131-v6-reserves`. INF badges prove ordinary round-robin title/automatic promotion/relegation/guaranteed minimum European entry from remaining fixtures and point bounds; possible ties, unresolved allocations and complex split/reserve boundaries remain provisional. No match results or league/saving policy changed.
- Coefficients distinguish earned points from the official 20% association minimum (23.903 for England in the opening July archive); associations show five annual values, live current gains with known entrant divisor/secured bonuses, and flags. Settlement and allocation algorithms unchanged.
- National controls remain in the club workspace. Calendar fixture controls can play the selected ready match, or advance all due fixtures through its date. Both native and compact fixture commands use the shared calendar dates and transaction; pre-start results and already-played simulation are protected. Future manually played matches no longer push unrelated earlier projected fixtures past their date.
- Passed: table-insights (including early title/promotion/relegation, tied/unknown bounds and live coefficient divisor), SSR club UI, shared national session (direct and embedded fixture/date, re-play rejection), combined catalogue, linked UEFA, both club historical cutoffs, strict national historical fixtures, national resume through 2034, build and public package. Browser combined suite blocked before launch by localhost EPERM; full release gate still pending. Logs: /tmp/club-{clinch-*,national-*,coeff-uefa,historical,final-*}.log. Nothing pushed or deployed.

## Automatic QA ports and resumable gate · 2026-12-26
- Dedicated branch codex/qa-resumable, base 4b94f763 (latest embedded national/standings candidate when started). No game/engine/data changes; 21 browser scripts use actual bound preview/dev ports, and a new port regression gate checks concurrent previews and occupied-port fallback.
- Integrated QA defaults to resume: exact checkout, toolchain, test settings and dist SHA-256 receipt; reuses copied passed logs with provenance only, reruns failed/missing gates. Same worktree lock, isolated screenshots, --fresh override. Old receipts lack metadata, so the first new gate is a clean run. All 32 named gates must pass before authorized deployment.
- PASS: production build, public package, receipt regression (newer failure, hash/config mismatch, interrupted run), actual artifact identity/verify, JS/shell syntax and git diff check. Port regression locally blocked by localhost EPERM before assertions (/tmp/footballsim-qa-port.log). Host browser QA pending. Nothing pushed or deployed.
- Next: cd to work/qa-resumable and run bash scripts/clubIntegratedBrowserQa.sh; repeat same command to resume, or add --deploy after explicit release approval.

## 1.4.0 R3 domestic league architecture

- Local branch `codex/140-league-engine` at `work/140-league-engine`. Base `cca00f3146dbb46dd776ba52b214e20acf8ec050` has the same game source as 1.3.1 `4b94f763`. Base receipt `browser-8Uj9DP` passed 31/32 with a combined navigation timeout. [R7/R8 contracts](R3-CONTRACTS.md) first committed at `9bec33aa8542f4e719ca3b2e460d8fd0828c6f0f`.
- Verified game and tests at `c9cc45e55f3c0f3398a1564f62e7bc272891bd2e` from `4c0a7a7338ee6b1a7ad1e3470c569d667495b834`. New saves use selective-v4. Earlier policies remain pinned. [Playoff evidence](R3-EUROPE.md) covers Czech placement and MOL Cup byes, Austria and other European paths, Greek title ties, San Marino placement, Moldovan rounding, and Bulgarian, Serbian and North Macedonian transitions. A required pot exchange retries only after an otherwise forbidden UEFA draw.
- [55-association audit](R3-LEAGUES.csv) and [federation review](R3-FEDERATIONS.md) cover 424 dated packs. July ARM.2 remains records-only pending the 2026/27 FFA regulations. July GRE.2 retains only the eligible champion route pending the quota proclamation. Remaining limits include the unavailable NIR League Cup holder, projected seeding and future formats, missing feeder results, licensing and administrative decisions, and an absent July UE Santa Coloma parent. No database or historical record changes.
- PASS at `c9cc45e5` in `../qa-r3/europe/` for 17 targeted checks in `targeted.log`, build and release package check in `build.log`, league and full combined calendar in Chrome at 320/1280px with 245 July selections in `browser.log`. Both starts validated stored v3 projections from `4c0a7a73` with byte-identical continuation through 2028-06-30 on the replay field in `replay.mjs` and `replay-final.log`.
- `clubPhaseCatalogue.log` checks actual opponent counts, split membership and one phase per fixture across all 423 playable packs, 937 completed seasons and 234,951 counted regular/split games. `clubEuropeanPlayoffs.log` checks changes to European entrants after edits, cup scenarios, title ties, placement, transitions and the July seed 731 Champions League draw regression. Structural coverage does not imply every regulation is verified.
- PASS through 2036-07-01 on both starts, half-year-v6, selective seeds 19/731 then full seed 19. January 225,466 / 225,448 / 658,074 simulated with 12,071 historical. July 187,739 / 187,783 / 505,964 simulated with 3,546 historical. Includes historical integrity, movements, playoff access, coefficients and saves. Use `select-final.log` and `full-final.log` for this revision.
- Next integration needs R1 registration and the complete release gate on the assembled candidate. R7/R8 can use the updated contracts now. No version bump, push, merge or deployment.
