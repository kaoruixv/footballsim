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
- Local follow-up from `74088c783377c01ea060cab15a107cc3300b9c72`. Rules and parent identities at `5eaadf06dc84899e920d3fe53970b0cbc5d3ecd9`. July Andorra, regression tests and verified game HEAD at `7a28ad066b24515c3e26f19ffcff03c93b658605`. New saves use selective-v2. Existing simulation policies are retained.
- [Federation review and sources](R3-FEDERATIONS.md) · [424 dated league packs](R3-LEAGUES.csv). 15 of 17 formats and 80 of 84 closed routes opened. Two records-only and eight closed rows remain including four newly playable Kazakh rows. All three reported reserve parents identified. The July UE Santa Coloma parent is absent and its reserve remains blocked. Provisional scheduling, regional allocations, licensing decisions and incomplete pyramids are documented.
- PASS at `5eaadf06` for 13 targeted scripts in `../qa-r3/federations/targeted.log`. Byte-identical continuation to July 2028 from 1.3.1 `4b94f763` and R3 `74088c78` on both starts in `replay.log`. At `7a28ad06` production build and package, updated catalogue, league audit, engine, federation tests including upstream edits, and combined session passed. Local Chrome at 320/1280px passed league UI and full combined calendar with 244 selections. See `build-final.log`, `updated.log` and `browser-final.log`.
- PASS through 2036-07-01 with v6 selective seeds 19/731 and full pyramid seed 19. January at `5eaadf06` had 202,120 / 202,097 / 661,323 simulated games and 12,071 historical results. The only subsequent runtime change affects July AND.2, so July was rerun at `7a28ad06` with 172,023 / 172,084 / 504,443 simulated and 3,546 historical. See `selective-2036.log`, `full-2036.log`, `select-july.log` and `full-july.log` under `../qa-r3/federations/`. July rerun used the same script with just its start loop narrowed. Checks include history, movements, entrants, coefficients and save revalidation.
- Next integration needs R1 registration and the complete release gate against the assembled candidate. R7/R8 can use the revised contracts now. No version bump, push, merge or deployment.

## 1.4.0 R7 · Competition launcher

- Dedicated `codex/140-launcher` at `work/140-launcher`, R3 `74088c78` → verified implementation `ff0adcd5`. Club and combined setup share country accordions, association flags, cup ordering, the linked UEFA control, search, filters, presets and a review of automatic divisions and simulation levels. R3 resolves settings. The existing preview, start and save paths load the packs.
- PASS production build, public package, club UI, domestic league engine and dynamic-port regression. Chrome passed `clubUiBrowser` (320/390/1280/1440), `clubBrowser` (360/1280) including registered `clubLeagueBrowser` and `clubLauncherBrowser` (320/1280), and `combinedCalendarBrowser` default and full scope (320/1280). January Clubs and July combined UEFA-only saves verified, including July qualification. Full scope advanced and reopened with 238 selections. The local `/tmp/r7-*.log` files are transient.
- R1 `608b797e` already registers `clubBrowser` and both combined gates. Keep the two awaited launcher suites at the end of that gate, each with a port-zero preview. Retained R1's embedded navigation wait after reproducing the baseline mobile timeout. Run the complete R1 plan on the integrated candidate.
- R2 `47c02792` owns publication markers, source cutoffs and generated draws. Keep its pack loader and historical checks. R6 `b3ace8b4` overlaps Selection, styles and clubBrowser. Restore its profile provider around setup and ClubLink in the sibling crest stacks outside the pick button. Keep the Arsenal popup and zero-core-fetch assertions. R8 should read simulation qualification and linked tables through the R3 contracts, including domestic background and pool settings on UEFA-only saves. Recheck profiles and qualification after integration.
- Local commits only. Release version and deployment pending separate approval.
## 1.4.0 R1 · Intelligent QA · codex/140-qa

- 1.3.1 candidate `4b94f763` (host `browser-L4GNRX` 30/31) → reused dynamic ports and resume work `cca00f31` → verified implementation `247d88adfe2e0c1407aec0dfb7fe8f3dfb67759d`. On the second 320px national entry the test sampled visibility during remount and tried the hidden standalone menu. It now waits for the embedded Simulator navigation on every visit. No app, save, data or simulation changes.
- [QA commands](TESTING.md#r1-integrated-qa) and [32-check release contract](scripts/qaPlan.mjs). Other 1.4 streams should register their own checks there and retain bound listener URLs. The runner owns locks, builds, receipts and deployment checks.
- PASS `node scripts/qaReceiptTest.mjs`, `node scripts/qaRunnerTest.mjs` (two worktrees, forced interruption, failed retry, input changes, release refusals), `git diff --check`. Host `bash scripts/clubIntegratedBrowserQa.sh --only=qa-ports,public-package,combinedCalendarBrowser` passed build, occupied-port fallback, package and calendar at 320/1280px. Logs in `../qa-club-elo-table/browser-ui5CGp`. Resume reused 4/4 in `browser-pEOGs8`. Concurrent run refused and --verify rejected partial evidence.
- Integration still requires a full 32-check run on the exact integrated commit. Even this handoff commit invalidates prior receipts. No push, merge or deployment.
## 1.4 R2 opening fixtures · local, partial
- Branch codex/140-fixtures, shared 1.3.1 base cca00f31 → implementation 343500dc. [Coverage, sources, QA and contracts](R2-FIXTURES.md).
- Added 4,430 dated slots across both starts, one postponed pairing and one awarded result. Retained 15,617 results. Direct legacy comparison, both opening cutoffs, multi-season domestic and linked UEFA regressions, SSR UI, season, catalogue, historical checks, build and package passed.
- Remaining work includes league and cup schedules outside the coverage table, individual dates for provisional rounds and integrated browser QA. No push, merge or deployment.
## 1.4.0 R6 · Club profiles and stadiums · 2026-12-26
- Branch `codex/140-club-profiles`, isolated worktree `work/140-club-profiles`. Base `4b94f763` (latest 1.3.1 application candidate; 18 local checks passed, 13 browser/environment blocked in its original receipt). Implementation `3b54de69028373e14e8f172ad30a29c5cffe1f1d`; version remains 1.3.1 pending 1.4.0 integration. No push, merge or deployment.
- Native national-style dialog and shared `ClubLink` in tables, club list, coefficients, draws, archive/results, match centre, fixture cards, schedule, setup catalogue and Workshop. Squad evidence fetched only on demand; history/records derive from the selected save, not invented pre-save honours. Existing manager, old record view, score editing and replay retained. No engine, save format, immutable pack, roster, Elo or random-stream changes.
- `club-data/profiles` is an independent read-only public dataset, 256 ID-prefix shards (~1.15 MB total raw JSON, largest ~8 KB). All 4,152 stable IDs; 515 archived founding years, 1,075 archived cities, 3,146 clubs with squad/observation availability, 3,570 existing crest assets reused. 1,884 clubs with any stadium evidence, 1,662 with capacity, 14 with rounded coordinate references; 26 clubs with reviewed ground associations/history across 28 grounds. 1,765 provider stadium observations, 1,636 provider capacities are **undated**; 171 older catalogue ground leads may overlap. Dated sources include official Premier League, Bundesliga, club and stadium-operator records; shared San Siro, temporary Wembley and historic moves. Existing ground coordinates are rounded references; no fabricated match-specific venue assignments or new unlicensed crest artwork.
- Data manifest: `club-data/profiles/coverage.json`; reviewed links: `verified-grounds.json`; reproducible importer `python3 scripts/importClubProfiles.py ../club-data/uefa-research.sqlite3 ../club-c0-18/club-c0/c18/input/link.csv.gz ../club-c0-18/private/pages`. No raw cached webpages shipped. Profile data loaded by stable ID only when opened; references can be shown in match views, but actual match venue is explicitly unknown absent match-specific evidence. Historic all-time honours, additional founding years, date-confirmed venues, coordinates and legally cleared missing crests remain incomplete.
- Targeted QA at implementation content: `npm run build`, `npm run test:release`, `node scripts/clubProfiles.mjs`, `node scripts/clubUi.mjs`, `node scripts/clubTableInsights.mjs`, `node scripts/seasonRecovery.mjs` all PASS. Profile audit covers all IDs, both starts, cross-competition aggregation, unknowns, shared/temporary evidence, no mutation and public Elo privacy; existing release pack hashes unchanged. Recovery hash `97ac2549e2309010724c8bc926328c2a12e7d833d59b56135b41aa3090e2337b`. Logs `/tmp/footballsim-r6-{build-final,package,profile,ui,tables,recovery}.log`. `clubUiBrowser.mjs` (320/390/1280/1440) and `clubBrowser.mjs` blocked before opening Chrome at localhost bind EPERM (8791/8785); logs `/tmp/footballsim-r6-{browser,club-browser}.log`. Host run required for mobile, modal keyboard/focus and nested-match accessibility assertions.
- Integration contract: preserve `ClubProfileProvider` and `ClubLink` in `src/club/profiles/context.tsx`; `data.ts` exposes lazy profile loading and conservative ground reference; `model.ts` consumes existing `ClubView`/editions without engine writes. R2 may extend `Fixture` with actual sourced venue identity; display exact match venue only when confirmed. R3 and match parity workstreams overlap `Competition.tsx`, `Selection.tsx`, `ClubMatch.tsx`, and `contract.ts`: reconcile UI callers, preserve their engine/format/replay changes, do not replace their implementation wholesale. QA workstream should retain dynamic ports and include `node scripts/clubProfiles.mjs` plus extended existing browser tests. Full integration/release QA still required.
