# Current project status (short handoff)

## Approved Elo v8 and full standings · 2026-12-26

- Private candidate `codex/140-elo-v8-integrated`, verified payload `e57594c8c782bab2acb2d74b95599b48f5be9d0c`, based on release `bb6b6449`. Cherry-picked the v7 full-standings change and approved v8 payload `b3dca82a`; active release worktree untouched. Previous v6/v7 saves retain their policies and remain playable.
- All 4,152 club IDs / 8,304 rating cells imported from the owner-reviewed proposal (SHA-256 pinned by importer), 49 exact club exceptions and 14 specific overrides in [ELO-V8-EXCEPTIONS.json](ELO-V8-EXCEPTIONS.json). Versus v7: 1,368 clubs / 1,700 cells changed. User's owner-input ratings retained for excluded clubs; no historical data altered. Iceland individual proposals retained, no blanket change (July top-tier mean 1331 vs Finland 1329.7, Belarus ~1319, Slovakia 1378.5).
- Explicit choice where owner requested ambiguous/magnitude-only corrections: Chelsea Jan 1870 (assumed 1854 was too low), Dukla Praha +25 both dates instead of Zlin nerf, Leicester Jul 1568, Yeovil +20 both relative to owner values, Hansa +25 both, narrower adjustments for Atlético/Lens/Bastia/Hoffenheim. Coventry Jan 1709/Jul 1760; Man Utd Jul 1840; Tottenham Jul 1853; Palace 1800/1730; Ipswich/Hull Jul 1700/1685.
- PASS integrated build/package, clubEloV8 (all cells, exact exceptions, previous policies, both starts and saved continuation), prior v7 balance, provisional guards, match dynamics and QA receipt regression. Source branch also passed reserve/scoring-save/UI. Logs `/tmp/fs-v8-int-*.log` and `/tmp/fs-v8-*.log`.
- BLOCKED: new `elo-v8-selective` full-pyramid regression reached July 2026 from Jan start then failed `No compatible date within qualifying window UEFA.el/2026-27/PO::2:774e170cd2d513145bf5:da00341249a5e0f02b21` (Ludogorets vs Bryne). Do not weaken qualifying-date constraints; reproduce and fix scheduling in integration. Earlier source branch based on b25 had played-match advancement invalidation; newer base removed that initial failure. Full 63-gate release QA not run. No push, merge to main or deployment.

## Club match dynamics · v5

- Local `codex/club-match-dynamics` from `189f96b0`, verified code `004b2af57c89b768ddda887232461f96a4a35bdf`. Automatic and managed teams share the lineup and tactics model. Team styles are simulated. Morale, workload and scoped suspensions replay in fixture order. Explicitly simulated games retain their kickoff history. New club saves opt into v5. Older timelines keep their pinned policy.
- Passed 12 targeted gates, no reuse. [Receipt](../qa-club-elo-table/browser-4iIx3D/summary.txt) includes production build, scoring saves, legacy through v4, [dynamics](scripts/clubMatchDynamics.mjs), club UI and match, competition and UI browsers. [Style controls](../qa-club-elo-table/browser-4iIx3D/match-dynamics-styles.txt) at 360/1280, tactics suite and 100-seed January Championship draw check passed. [Full pyramid](../qa-club-elo-table/browser-4iIx3D/match-dynamics-pyramid.txt) via `node scripts/clubAdvance.mjs half-year-v6 2030-07-01` passed both starts, including the UEFA.co explicit-play regression and save validation. Earlier release copy lacks the playoff and kickoff-window fixes.
- Scope limits include six curated rivalries and named-player bookings only. [Ban rules](src/engine/club/availability.ts) cover English league and cup profiles and UEFA club competitions. Other competitions default to five cards. Qualifying appearances approximate registration. No new held-out scoring calibration. Next run the full QA plan on the integrated release candidate. No push, merge or deployment.

## 1.4.0 integration · 2026-12-26

- Local `codex/140-integration` in `work/140-integration`. Base `266aa5c8e766f9f40db3ce9dcce9d009d97c748b` retains R1, R5 including the single format dialog, and the AFC 2010 withdrawal fix. Version remains 1.3.1. No push, main merge or deployment.
- Reused R7 integration `c0741b01` via `9498dad2` (R2 `3330eff7`, R3 `4c0a7a73`, R6 `b3ace8b4`, R7 `ea4510c5`) and R8 integration `add8b3be` via `453f5977` (R8 `f883ef73`, earlier R4/R5/R6). Merged R4 `27aa67e8` via `87b1a0c9`. All six tips and the verified base are ancestors.
- `270c12d7` pairs v4 scoring with selective-v3 for new current-policy saves. Unmarked 1.3.1 and v1–3 scoring previews with v6 Elo retain the prior pyramid. Kept fixture publication flags, provisional dates, profile access and bracket navigation. Expanded [R1 QA](scripts/qaPlan.mjs) to 56 checks. First fresh run passed 55/56. Workshop rejected scored engine versions when copying a league.
- `4d3fd5364058f16864291d9eb7bcd1ec25c168c5` adds known scoring and season combinations to the Workshop allowlist and checks version round trips plus unknown-version rejection. Both combined calendar widths passed the 380-fixture copy, mixed knockout and source isolation test.
- **PASS 56/56, zero reused** on `4d3fd536`. `bash scripts/clubIntegratedBrowserQa.sh --fresh` and `bash scripts/clubIntegratedBrowserQa.sh --verify` passed in this worktree. Local [receipt summary](../qa-club-elo-table/browser-1yvwTI/summary.txt). Includes all 33 base checks, the two 2036 seeds on both starts, all five scoring modes, 21 national regional routes, 276 historical starts and full save recovery. Chrome mobile emulation only.
- Additional logs in `/tmp/fs140combined`. On `4d3fd536`, upgrade checks passed with `../rc-083` and `../qa-resumable --expect-intact`, plus stage5b and scoring save continuation against 1.3.1. On the preceding integration tree (only Workshop version support and its regression changed afterward), engine, editions, timelines, national resume, tactics, national matrix (170 timelines, 31,324 matches), club domestic/season, match profile, R4 independent archives and R1 runner guards passed.
- No outstanding integration test failures. Preserve [R2 source gaps](R2-FIXTURES.md), [R3 federation exceptions](R3-FEDERATIONS.md) and [R4 calibration limits](PERFORMANCE.md). Next prepare version and changelog for an approved release. This documentation commit is separate from the tested candidate. Run fresh QA and verify on the exact final release commit. No authorization to merge into main or deploy.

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

## 1.4.0 R5 · UEFA Nations League · 2026-12-26
- Local `codex/140-unl` from 1.3.1 `4b94f763` plus QA-only `cca00f3146dbb46dd776ba52b214e20acf8ec050`. Baseline receipt `../qa-club-elo-table/browser-8Uj9DP` had 31 passes and one combined calendar rail-toggle timeout. Engine/UI `5e30ea72`, combined calendar and saved-format correction `5a627cbde2ca8511d8017d149223076bb3a1a249`, browser test `073a50494d46c448dc4b265ab124f7c44fe57e44`. No version bump, push, merge or deployment.
- Reproduced missing 2021/23 play-outs, A3/A4 membership inconsistent with 2027 scores, generic legends contradicting movement, and 16/16/16/6 after the 2027 transition. Verified the recorded 54-team ranking. Use [UEFA 2026/27](https://www.uefa.com/uefanationsleague/news/0298-1d6ef1acfaef-b54fcf1da859-1000/) for the exception where all D enter C and C has no relegation. [Article 19](https://documents.uefa.com/r/Regulations-of-the-UEFA-Nations-League-2026/27/Article-19-Individual-league-interim-overall-and-final-overall-rankings-Online) governs next-edition seeding. Keep pathway ranking separate from destination order.
- [2019 expansion](https://www.uefa.com/uefanationsleague/news/0253-0d821c7c9ca8-3e97e8cc9b99-1000/), [2021 play-outs](https://editorial.uefa.com/resources/0270-1400a34ccd96-68c0e4048444-1000/20211217_circular_2021_89_en.pdf), [2023 single play-out](https://editorial.uefa.com/resources/0288-1998d51d0fd5-7d6b0ba88ce6-1000/04.03.02_unl_2425_league_phase_draw_procedure_en.pdf), [2025 draw](https://www.uefa.com/uefanationsleague/news/0293-1c54d566a5e3-2d32b666bff7-1000/), [2029 reform](https://www.uefa.com/uefanationsleague/news/02a5-20abaa999b8a-b0a852eae001-1000--new-concept-for-mens-national-team-competitions-as-of-2028-approved/). See src/data/historical/unlAccess.ts for draw sources. Future draws are simulations. Recheck 2029 top-four QF seeding and group-rematch protection when final draw procedures are published. Three leagues require 54 teams. Legacy four-league draws retain their field. Existing edit locks remain after a group feeds the knockout draw.
- R8 contract: leagueProjection supplies routes and access bands. leaguePresentation maps these to GroupRowOutcome and LegendAnnotation. Both national views reuse GroupStandingsCard ROW_STYLE and LEGEND_DOT (DIRECT emerald, PLAYOFF sky, BUBBLE amber, RELEGATED rose). Pending comparisons stay provisional. Fixture integration should preserve UNL_* leg IDs, matchday and tieWinnerId. No new save fields.
- Targeted PASS on final app code: npm run build, node scripts/{unl,editionRules,editionViews,combinedNationalSession,strictHistoricalFixtures}.mjs individually, node scripts/unlBrowser.mjs (390/1440 national, combined compact and embedded), git diff --check. Includes 2019–31 successions, save validation, score edits, recorded 2027 and shared clock into 2029. Logs in /tmp/r5checks/final-*.log and /tmp/r5unlbrowser.log. Earlier tablesBrowser passed at five widths and 200% zoom.
- The AFC fix and UNL dialog corrections are included in the integration base above. The verified gate supersedes the earlier replay and browser failures.

## 1.4.0 release preparation · 2026-12-26
- Dedicated `codex/release-140` from verified integration `189f96b0` and R3 `09e65c24`; resolved publication dates, eligibility/standings, legacy draw policies and scored Workshop copies. Version/changelog 1.4.0. New club timelines pair scoring v5 with selective-v4; existing scored projections retain their original policies.
- Match dynamics captured read-only from the still-active `codex/club-match-dynamics` at `189f96b0` (tracked patch SHA-256 `ec2562fe1cb24f1c884636897a92bd60ecb52ae81c0ab5ca8e51e1cec7c3c84f`, four new files). Original worktree unchanged. Snapshot integrated at `4e7a3546`; later source changes must be reviewed separately.
- R3 targeted playoff/phase, league audit, coefficient/standings and federation follow-up passed; new match-dynamics and scored save gates registered. Full fresh integrated release QA required on the final candidate; no deployment authorized. Root STATUS.md will record the exact final receipt without altering the tested checkout.
- Captured the follow-up match-dynamics availability, opening-game caution and chronological ledger regression from the same active workstream (tracked patch SHA-256 `179dec4d5b02267de5b6e9866814303cd4ddf6ba8ebc72a24118d2b80640c90c`). Prior in-progress release run interrupted before the new candidate to avoid stale evidence.

## 1.4.0 R3 domestic league architecture

- Local branch `codex/140-league-engine` at `work/140-league-engine`. Base `cca00f3146dbb46dd776ba52b214e20acf8ec050` has the same game source as 1.3.1 `4b94f763`. Base receipt `browser-8Uj9DP` passed 31/32 with a combined navigation timeout. [R7/R8 contracts](R3-CONTRACTS.md) first committed at `9bec33aa8542f4e719ca3b2e460d8fd0828c6f0f`.
- Verified engine and tests `0360a6d10f383bcaea214603116c7e725083ee2d` from `0d149b5712afbac66c59a2faa4117bdb0f6afac9`. New saves use selective-v9. [EPO evidence](R3-GAMMA.md) and [R7/R8 contracts](R3-CONTRACTS.md) cover January’s 71 eligible names, 113 July clubs, ten background splits and four SL2 replacements. January contracts by eight down and four up. No changes to historical packs, results or players.
- January regional finishes and best runners-up use seeded pools. Future licences, regional reassignment and missing EPS exchanges remain projections or gaps. The [v8 Armenian and SL2 to SL1 assumptions](R3-OBERLIGA.md) and [other feeder limits](R3-ADMISSIONS.md) remain.
- PASS in `../qa-r3/gamma/` for 20 targeted scripts in `qaFinal.log`, including `clubGamma` on both starts and seeds 19/731 through 2035/36, result edits and save validation. Production build and package in `package.log`. Chrome at 320/1280px with league and full combined calendar in `browserFinal.log`. Selected v8 projections from the parent continued byte-identically through June 2028 on both starts in `replayFinal.log`.
- PASS through 2036-07-01 for both starts on half-year-v6. Selective 19 in `select19.log`, selective 731 in the second run of `selectFinal.log` (153 January and 115 July database pools), full 19 in `fullFinal.log` (zero pools, unaffected by the UEFA-only depth change). Simulated totals in that order were 254,801 / 254,817 / 674,863 in January and 204,030 / 204,083 / 525,106 in July. Historical totals stayed 12,071 / 3,546.
- Next integration needs R1 registration and the full release gate on the assembled candidate. No release version change, push, merge or deployment.

## 1.4 R2 opening fixtures · local, partial
- Verified implementation `20259345` on `codex/140-fixtures`, continuing from `3330eff7`. January adds 164 Portuguese league fixtures and four Czech Cup quarterfinals. Both Premier League finales now have confirmed dates.
- [Coverage ledger](R2-COVERAGE.csv): 7,892 slots, 2,475 individual dates, 491 entries without schedules and one draw-only entry. Both opening anchors passed `node scripts/clubOpeningFixtures.mjs --coverage`, including historical result protection and fixture projection. Local receipt: /tmp/r2-pt-cz-check.log. [Previous verification and source notes](R2-FIXTURES.md).
- Next batch: resolve Kurilovec against the January snapshot before importing the Croatian quarterfinal draw. Integrated QA remains pending.
