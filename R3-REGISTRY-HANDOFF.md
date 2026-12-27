# FootballSim 1.4.x R3 — Domestic registry extension

Baseline: `171045909bf6705a86385b3be23e1449a8d35a6f` (1.4.1). Dedicated branch `codex/143-domestic-competitions`. R5 coordination target: `e5d4916bd55bd5b1b9c3d5ee4222fad35c1d532b` (`codex/142-qualification`). No merge, push, version bump or deployment.

## Scope and evidence

Both supplied research documents are retained verbatim under `research/`. The research is not a complete verified book of regulations: it has 55 association profiles, 550 baseline catalogue rows (303 January, 247 July), 426 league audit rows, 94 additional candidates and 19 priority contracts. All 550 baseline rows were reconciled with the actual existing pack/definition catalogue. `research/R3-COMPETITION-AUDIT.csv` distinguishes the preserved baseline from newly supported IDs and unresolved/archive candidates. This is a coverage audit, not re-certification of each existing league or cup format.

| Stable ID | Implemented opening path | Future limitations |
| --- | --- | --- |
| NIR.LeagueCup | Jan: 2 published semifinals; July: 28 clubs including 4 known European byes | 4 eligible European entrants required; otherwise defer |
| POR.LeagueCup | Jan: published Final Four; July: published QF pairings, 8 clubs | 2027/28 expansion needs final format and field |
| FIN.LeagueCup | Jan: 2 six-member groups, 30 published matches, SF/final | July opening elapsed; future changed membership requires dated groups |
| NED.Supercup | July: published one-match pairing/date | Project league champion vs cup winner; double sends league runner-up |
| IRL.PresidentsCup | Jan: published pairing/date | Project league champion vs cup winner; double sends league runner-up, subject to federation ruling |
| FRA.Supercup | July: published pairing/date, straight penalties per LFP art. 803 | Double-winner exceptional selection deferred |
| ITA.Supercup | Opening intentionally deferred: 2025/26 elapsed; 2026/27 single-match announcement post-July cutoff | Continuation of single-match rules for future simulated editions, cup finalist replaces double winner; projected only |
| ENG.EFLTrophy | July: all 16 published regional groups, 48 senior + 16 U21 sides, 96 group games + 31 knockout games | Future invitation/group packets required; no unknown Jan history reconstructed |

Published pairings and exact dates only carry those flags when known at the anchor. EFL Trophy group membership is sourced; senior home allocation and dates are simulated, not published fixture rows. Academy IDs derive from a fixed namespace and parent ID, with parent crest relationship and median League Two team strength (estimate only); there are no invented historical rosters. Simulation proceeds through the existing Calendar and commands; the selected competition progresses independently of other competitions, and score / seed / save contracts remain unchanged.

Opt-in `registry-v1` is pinned automatically for new saves selecting a registry competition; unmarked saves retain their engine policy and IDs. For existing national cup IDs, this policy also enables the January Norway native R16 (requires the stable IDs from NOR.1, NOR.2, NOR.3.1 and NOR.3.2; prior rounds not reconstructed). Germany and Croatia support an explicit two-pot/seed-and-qualifier entrant packet. These packet builders require full distinct already-registered eligible domestic club IDs, source and cutoff-safe knownBy date; no fake districts, county results or partially elapsed draws. The packet paths are not a substitute for full federation feeder records. Tests use artificial test-only identities for bracket structure.

Other candidates: 62 active/uncertain research-only entries and 24 archived/removed entries remain nonplayable. In particular, SWE, ROU, GRE, TUR, UKR, LIE cup contract gaps, German state cups, Scottish Challenge Cup, National League Cup, Iceland/Israel league cups, Georgian/Turkish supercups, Spanish Federación and Malta National Cup need verified dated formats/fields. Existing generic/cup approximations are not represented as fully certified. See ledger and research contract unresolved lists; future projections are identified as such.

## R4/R5 integration contracts

- Do not grant UEFA slots for the specialist competitions or supercups. `NIR.LeagueCup` uses ordinary `Edition` with source season 2025-26 / 2026-27 and champion only when complete; do not issue an automatic UEFA place from this champion. R5's European playoff consumes it, or a sourced `leagueCupWinner` override if appropriate. R5's exceptional qualification nominations stay authoritative.
- `NOR.Cup` is the national championship, with unchanged public competition ID. Native R3 takes precedence over the R5 fallback for the same edition, provided it has a fully eligible known field. Otherwise keep the existing R5 fallback. R5's `qualificationCup` represents the independent sporting nomination/transition decider, not a replacement for the champion. R5 owns its local regulations and annex policy.
- To combine the two independent commits, retain R5's `access.ts` qualification review and R3's native edition construction; preserve both reservation blocks in Calendar, both version flags (annex before registry), combine regulation fields, take the native R3 builder before the R5 Norway fallback, and keep the cross-product of R5 Workshop copy versions with the registry suffix. R5's NIR fallback already guards against duplicate editions. No actual project branches merged.
- `registryField: {source, knownBy, groups: string[][]}` is an edition-keyed, dated field of stable IDs, not a new table outcome model. Use `edition.complete`, `edition.champion`, `edition.phaseTables`, `edition.splits`, `edition.warnings`, `edition.deferred` and existing match IDs. New domestic format does not change UEFA qualification allocation.
- Qualification policy remains opt-in pending R5's separate binding regulation/default-readiness/full integration gates; R3 does not silently flip R5 or deploy.

## Targeted QA

Run `node scripts/clubR3Registry.mjs`, `npx tsc -b`, `node scripts/clubEuropeanPlayoffs.mjs` and `node scripts/clubUi.mjs`. R3 QA checks both actual dated pack catalogues, all supported opening paths, independent competition results, group and knockout counts, academy hosting, R32 group-rematch exclusion, cutoff flags, unresolved/elapsed historical matches, German/Croatian entrant packets, Norway championship, double-winner helpers and save validation. On the disposable R3 + R5 overlay run `node scripts/clubR3Registry.mjs --r5` and `node scripts/clubR5Qualification.mjs`. The latter checks 110 association/season access rows and qualification regressions. Full release/browser and all-55 multi-year QA not performed; not a release candidate.
