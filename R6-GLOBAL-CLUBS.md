# R6 — Global clubs and FIFA competitions (global-v1)

Base: main 171045909bf6705a86385b3be23e1449a8d35a6f (1.4.1). Opt-in FIFA competitions; no non-UEFA domestic fixtures or leagues. Existing UEFA pack IDs and old save policies unchanged.

## Data and source audit

- 381 senior club identities (AFC 134, CAF 69, Concacaf 66, CONMEBOL 92, OFC 20). 303 qualification rows; 442 original membership rows; 43 champion/cancellation records; 71 source records. Associations are checked against the national registry. All 4,152 existing club IDs checked: no global ID overlaps. The fixed candidate-to-engine ID crosswalk is in `research/global-clubs/id-crosswalk.json`; existing exact canonical association/name match wins; never recalculate persisted IDs on rename. Identity-review flags and aliases retained; no speculative merges.
- Initial batch from Global Club Seed v0.1. Two AFC preliminary winners confirmed by AFC. Added complete 2026/27 AFC Elite 32 and CAF CL 16 fields, 2027 Concacaf 27 with five byes, OFC Pro League eight, and 19 confirmed Libertadores preliminary entrants. Later fields are archives, not facts injected after a save starts. The original source-discovery and incomplete roster statuses are preserved. All FIFA participants: CWC 2025 (32 with existing European IDs; removed León excluded); IC 2024/25 (six each); IC 2026 (five non-UEFA archive plus UEFA champion); 2029 partial confirmed ledger.
- `python scripts/importGlobalClubs.py` validates references, source IDs, uniqueness, association and registry crosswalk and builds `src/engine/club/global/database.json`. Original input CSVs, supplementary factual fields and URLs are retained under `research/global-clubs/`. CWC champion: FIFA final 13 July 2025. IC winner archive: FIFA annual history. Public redistribution/reuse review remains required; no third-party rating feed was scraped.
- All 381 observed ratings **unknown**. Separate low-confidence participation prior v1: 1450 + up to 180 (45 per sourced premier continental title as of anchor) + 75 if participated in 2025 CWC. Not calibrated cross-confederation Elo; not shown as observed Elo; never used as qualification points. Source IDs, as-of date and prior version stored. Existing UEFA Elo v8 unchanged.

## Engine scope

- `global-v1` pinned in newly selected packs and engine version; data lazily loaded only when FIFA is selected. Source facts cut at Jan/Jul 2026. Selecting FIFA links the existing UEFA bundle/background access; it adds no non-UEFA domestic fixtures. Historical FIFA editions are result-free participant/winner archives; missing historical match scores are not fabricated.
- Annual IC: choose the actual six champions where known at the anchor, otherwise qualify through compact premier events. AFC 24/32 regional league-stage formats; CAF sourced groups; Concacaf 22 preliminary entrants + five direct R16; Libertadores 6/13/28 access stages; OFC licensed field, distinct 2026 and 2027 finals structures and Article 7 eligibility fallback. Stage outcomes are deterministic weighted summaries (not a reconstruction of historical matches, not exact score/statistic or draw reconstruction); January Libertadores initial field includes 31 source-reported records, source uncertainty retained. Projected continental decision dates are conservative provisional slots. July uses known champions plus simulated Libertadores; January uses seeded outcomes and simulated UEFA CL winner. FIFA IC five actual playable bracket ties, alternating AFC/CAF first round, provisional dates, shared match and calendar engine.
- Future seasons: `FutureAccessPlan` supports sourced complete sporting pools, league/cup/regional outcome summaries, settled upstream order, explicit slot counts, pass-down only when rule authorizes it, and official or explicit frozen scenario. The plan must be edition-specific; incomplete or duplicate pools/slots fail closed. No unverified future domestic field is permitted. **No comprehensive 2027+ access plan is shipped**: later archival participants are not retroactively loaded into 2026 saves. Missing sporting dependencies keep IC slots pending.
- CWC cycle tracker includes confirmed qualifications and clearly provisional title paths. `cwcAccess` provides explicit provisional 2025-style slot caps, champion precedence, two-per-association ranking limit, OFC ranked eligible champion, ranking ties unresolved and separate sporting host route. `cwcTournament` supports an explicitly pinned complete 32-team scenario: constrained groups, 48 group games + 15 knockout games using shared engine; not a claim that 2029 regulations are confirmed. No 2029 host/rankings or 2029 access list are fabricated. No complete default future CWC field is shipped.
- No full continental or domestic fixture systems added. No expansion of unrelated national simulation. Qualification ledger visible in overview/table, existing shared match centre used; new clubs have no imported real squads/logos.

## QA and remaining work

Run:
```
python scripts/importGlobalClubs.py
npm run build
node scripts/globalClubs.mjs
node scripts/globalClubIntegration.mjs
node scripts/combinedFullCatalogue.mjs
```
Data/engine tests inspect all foreign keys, 2025/24 historical fields, both start cutoffs, deterministic compact outcomes and save round-trips, OFC Australian-club exclusion, complete/incomplete future access, 63-match test-only CWC format, IC five ties. Linked integration checks real UEFA background on both anchors through end 2026, no non-UEFA domestic fixtures, save validation. Catalogue grows 303/247 to 305/249, FIFA opt-in. No full QA, browser QA, merge, remote push or deployment.

Next: verify primary-source Libertadores initial/direct fields and exact group/knockout access dates; source complete annual association slot lists/club pools including cups and secondary titleholders; add sanctioned global rating observations/calibration and rights review; source historical FIFA result rows; complete 2029 FIFA regulation/access/host/ranking records; validate all future scenario adapters with edition-specific access inputs. Incomplete access is intentionally blocked, not a filled fixture list.
