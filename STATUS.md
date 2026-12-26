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
- Verified game code `7bacfdcc7191da70d6c3567cb986da41bfc1220b`. Selective depths, linked UEFA, seeded promotion pools, shared qualification round type, phase standings and fixture history. Existing calendar, eligibility, Elo, replay, cup and access builders retained. [55-association coverage and gaps](R3-LEAGUES.csv) include all 424 dated packs.
- PASS production build, public package and 13 targeted scripts listed in `../qa-r3/7bacfdcc/targeted.txt`. Elo v4/v5/v6 replay passed. Both 1.3.1 starts validated and resumed byte-identically against `4b94f763` through July 2028 on ENG.1, ENG.2, ROU.1 and SWE.1. Logs and reproducer in `../qa-r3/7bacfdcc/`.
- PASS Chrome club UI and timeline regressions, R3 browser script `1f44cc4231c7b0f36ae289f1b302970a9ba21203` at 320/1280px, and R1 `247d88ad` combined calendar default and full scope against this build. Localhost EPERM in sandbox resolved via approved host runs.
- PASS both starts through July 2036 using `clubAdvance.mjs half-year-v6 2036-07-01 selective` with seeds 19 and 731. Respectively 356,307 and 356,363 simulated matches, each preserving 15,184 historical results. Annual membership, UEFA access, coefficients, archived edit and save revalidation checked.
- PASS full-pyramid v6 seed 19 through July 2036, 1,145,244 simulated and 15,274 historical across both starts. The January full selection includes 90 additional sourced Moldovan second-tier results. Logs in `full-2036.log`.
- Integration still needs R1 QA registration and the full release gate on the integrated candidate. R7/R8 can use the local contracts now. No release version bump, push, merge or deployment.

## 1.4.0 R8 · Competition interface · 2026-12-26
- Local `codex/140-competition-ui` in `work/140-competition-ui`. R3 `74088c78` → verified implementation and tests `8c351890f2d584448927173a8774ef4a9ef068e8`. No launcher, version, save format, scoring or release changes.
- International audit covered qualifier history, group matrices and legends, bracket rounds, leg and match actions. Club tables now retain R3 phase history and effective points, open canonical fixtures from phase lists and head-to-head cells, and reuse international bracket cards and row styles. Linked UEFA navigation includes transfer destinations. Form, position arrows, compact tables, match centre, score editor and archive commands remain in place. Published pending slots are read-only. No inferred draws or historical scores.
- Rank bounds treat live points ties as losable. Completed schedules use engine order. Dependent reserve moves and regional comparisons wait for engine evidence. Domestic nominations can change at UEFA settlement. Shared predicates in access, pathways and pools preserve the simulation rules. Legacy saves without phase snapshots retain their available views.
- PASS `npm run build`, `git diff --check`, and individual `node scripts/<name>.mjs` runs for clubTableInsights, clubUi, clubLeagueEngine, clubUefa, clubSeason, clubReserveRules and seasonRecovery (replay hash `97ac2549e2309010724c8bc926328c2a12e7d833d59b56135b41aa3090e2337b`). Chrome PASS with dynamic loopback ports after sandbox bind EPERM. clubCompetitionBrowser at 360/1440 tested ENG.1, ROU.1, ENG.2 playoffs, ENG.EFL return-leg lock, edits, aggregate and penalties, plus all three UEFA tournaments. clubLeagueBrowser 320/1280, clubUiBrowser 320/390/1280/1440, tablesBrowser five widths and 200% zoom, shootoutBrowser 390/1440 passed. Mobile emulated. Logs in `/tmp/r8-final-*.log`, `/tmp/r8build3.log` and `/tmp/r8-shootoutBrowser.log`.

### R1 integration
1. On a dedicated integration branch containing R3 through `74088c78`, apply `git cherry-pick 8c351890`. Retain this handoff separately. Pairwise Git tree checks against the committed sibling handoffs identified the following overlaps. No sibling code was merged or run in this worktree.
2. R4 `13919309` or a newer committed handoff only. In Competition keep R8 openFixture, switchCompetition and history key/focus, R4 state on ClubStats and both Matches paths, and R4 playback, report and editing controls. Keep the R4 fixture detail type, one optional tie and one optional neutral in contract.ts. Leave dirty R4 work untouched.
3. R5 `ff7922af` needs both leaguePresentation and KnockoutBracket imports in TournamentView. Keep the single shared ROW_STYLE and LEGEND_DOT exports. R6 `b3ace8b4` needs ClubProfileProvider, ClubLink in all table, draw, transfer and archive labels, and its stadium provenance in ClubMatch. Remove the superseded openClub fallback when using ClubLink. Preserve R8 phaseMarks and fixture actions. Keep profile buttons outside match buttons. Reconcile Selection with R3 selection and R7 launcher ownership.
4. Register `["clubCompetitionBrowser","node","scripts/clubCompetitionBrowser.mjs"]` in R1 scripts/qaPlan.mjs alongside the existing club-ui and club-table-insights checks. Run `bash scripts/clubIntegratedBrowserQa.sh --only=club-ui,club-table-insights,clubCompetitionBrowser,clubUiBrowser,clubLeagueBrowser,clubMatchBrowser,unlBrowser` after sibling registration, check profile links and venue references from bracket matches, then run the full integrated plan and `--verify`. Combined R4/R5/R6 QA and release approval remain outstanding. No push, merge or deployment.

## 1.4.0 R4 · Club match simulation parity · 2026-12-26

- `codex/140-match-parity` from 1.3.1 `cca00f3146dbb46dd776ba52b214e20acf8ec050` to verified implementation `10c76fe92caedbc5a9c3469721a4bf8e92aac8f3`. Baseline host receipt `../qa-club-elo-table/browser-8Uj9DP` had 31/32 passes. R1 independently fixed the embedded-navigation test. No version bump, push, merge or deployment.
- Existing Dixon–Coles/Poisson scoring, roster availability, coaching, eligibility, aggregate progression, manual corrections and save replay remain authoritative. Shared international shot, corner, possession and shootout rules feed MatchPlayback, MatchNumbers, MatchFeed and MatchSheets. Watch Simulation commits the normal match once. The editor supports 90-minute splits, shootouts and upstream correction. The selected match stays accessible when it leaves Upcoming.
- `src/engine/club/report.ts` exposes read-only `clubMatchReport(fixture,edition,state)` for playback and `clubMatchStats` for totals. Estimates use fixture-local streams and the kickoff rating window. Converted penalties use existing unassisted goals. Unavailable XIs get team events only. No attribution from roster searches, invented historical lineups, attendance, or reports for historical, pre-cutoff, unresolved or annulled fixtures. Stored player events and discipline remain authoritative. Unreachable legacy shootouts retain totals only. National venue/travel, eligibility, rankings and era-specific rules stay national.
- PASS at the implementation commit, logs `/tmp/r4-final-*.log`. Production build, package, `node scripts/clubMatchParity.mjs` (2,579 reports, 579 named, 78 AET, 72 shootouts, both starts, playoffs, cup, league and all three UEFA formats), clubUi, statsReplay, matchLaws, clubEloV2 half-year-v6, allHistoricalClubFixtures (15,184 historical results retained), clubUefa, clubSeason and seasonRecovery. Additional cross-version check loaded and continued both 1.3.1 start snapshots byte-identically using the unchanged 1.3.1 engine at `40c4e745`. [Benchmark and distribution comparison](PERFORMANCE.md#result-distributions) shows lower club scoring. No retuning.
- PASS in headless Chrome with local production preview. `node scripts/clubMatchBrowser.mjs` at 360/1280 px checked live controls, edits, cup ET and shootout, team totals, IndexedDB reload and replay. clubUiBrowser at 320/390/1280/1440 px, accessBrowser and shootoutBrowser also passed. Mobile was emulated.
- Integration contract for R1 `608b797e` — register `["club-match-parity","node","scripts/clubMatchParity.mjs"]` and `["clubMatchBrowser","node","scripts/clubMatchBrowser.mjs"]` in its qaPlan. Keep R2 publication flags and R3 phase ownership. Pass the same state and edition through current and history Matches. Retain profile links and venue provenance when reconciling ClubMatch and Competition, with one optional neutral field in the fixture contract. No launch page or phase changes. Full integrated gate remains for the combined candidate.
