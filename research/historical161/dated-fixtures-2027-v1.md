# Dated league fixtures, 2027 — V1 evidence and research handoff

Baseline: 1.6.1 release candidate `79833114`. New save pin `published-2027-v1`; established saves retain their original schedule and result policies.

## Verified initial scope (reviewed 2027-01-02)

- ENG.2 2026/27, MD25: all 12 actual fixtures on 2027-01-01 and final scores. Official [EFL referee appointments, 29 December–2 January](https://www.efl.com/news/2026/december/29/referee-appointments--29-december---2-january/) confirms the pairings; [Football Web Pages January finals](https://www.footballwebpages.co.uk/fixtures-results/championship?month=1) and [CBS Sports January 1 scores](https://www.cbssports.com/soccer/efl-championship/schedule/20270101/) independently agree on all 12 final scores. MD25 is the 25th complete round after 288 earlier matches, with 24 distinct existing club IDs and no repeated directed pair in the earlier score ledgers. No live/interim score accepted.
- ENG.2 MD26: all 12 announced fixtures on 2027-01-15–17, cross-checked against [Football Web Pages](https://www.footballwebpages.co.uk/fixtures-results/championship?month=1) and [Sporting Life](https://www.sportinglife.com/football/league-tables/sky-bet-championship/10/scores-and-fixtures); the moved TV window was already confirmed in the [EFL's 2026-11-05 announcement](https://www.efl.com/news/2026/november/05/see-the-latest-efl-tv-selections/) and [West Ham's club announcement](https://www.whufc.com/en/news/west-ham-uniteds-january-and-february-fixture-changes-confirmed). No future scores included. All 24 schedule rows use stable IDs from the July core pack.

## Runtime data contract

- `src/engine/club/datedLeagueScheduleV1.json`: key `COMPETITION/SEASON`, row `[YYYY-MM-DD, matchday, homeStableId, awayStableId]`.
- `src/engine/club/datedLeagueScoresV1.json`: same key, row `[YYYY-MM-DD, matchday, homeStableId, awayStableId, homeGoals, awayGoals]`. Every score must correspond exactly to a scheduled occurrence and be independently verified final.
- Both tables are immutable once a schedule-policy version ships. New research must use a new version; do not rewrite V1, legacy packs, or V8 results.
- Current consumer supports regular league-stage fixtures in the July 2026 opening field; cup, split, playoff and regional phase records need explicit stage/occurrence reconciliation before import. Unknown dates or pairings must stay research-only, not a synthetic historical record.
- Cutoff is exclusive: January 1 opening plays January 1 fixtures in the simulation, January 2 opening imports verified January 1 finals. Missing published pre-cutoff scores remain unknown. Uncovered future fixtures are projections. Complete verified consecutive rounds prevent extra projected games appearing within the covered window.

## Gemini / external research request

Collect the actual remaining 2026/27 schedules from 2027-01-01 to season end, all playable leagues; prioritise ENG.1–4 and other major European leagues. Separately audit 2026-12-30–2027-01-01 completed results, especially the unfilled December 31 and January 1 cohorts. Include competition code, season, stage, official matchday, date, stable home/away IDs (or exact names if unresolved), status, confirmation/announcement date, source URLs, and verified final scores only in a separate results dataset. Record announced postponements or TBD dates without inventing replacement dates; distinguish official dates from provisional round windows. Preserve repetitions in multi-leg leagues and avoid joining on names alone. Engine schedules conflicts, not the research file. Audit duplicates, actual team membership, every confirmed matchday, and source-specific gaps; never claim full coverage from a partial source. Return candidate data and evidence for verification, not direct edits or deployment.
