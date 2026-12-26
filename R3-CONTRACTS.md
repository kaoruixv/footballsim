# R3 domestic league interfaces for R7 and R8

Local integration target `codex/140-league-engine` from `cca00f31`. This is an interface handoff, not a release. No changes to national saves, tournament draws or match identities.

## Selection (R7)

Import `resolveSelection(requested: Settings, start: Start): Settings` from `src/club/bridge.ts`. Use the result to load packs and the same settings to begin. Keys are competition codes. Levels are `detailed` (reports/available squads), `background` (playable results and tables), `database-only` (dated membership, sourced records and eligibility, no simulated league schedule or awarded table). Pool membership is fixed at creation. Detailed and background can still switch. Never infer participation from a truthy level alone.

Lower leagues include higher tiers and linked regional groups. Higher tiers never force detailed lower tiers. Treat UEFA.cl, UEFA.el and UEFA.co as one add/remove action. Their detail levels can differ. All three share the existing linked qualifying, transfer, coefficient and access machinery. Use `seasonBackground` for additional packs only.

## Phase history and standings (R7/R8)

Import `leaguePhases(edition)` from `src/engine/club` for a projected league. Like QualificationZone, it returns `{currentRound, completedRounds, current}`. A round has `round` (1-based), `label`, `groups` (each with `label`, `clubs`, `table`, `fixtures`). R1 is regular play. Later rounds include split groups and deciders. A knockout group can have an empty table. Treat these views as read-only. Use row.points directly, never append a carry adjustment. Edition.table remains the aggregate classification. No inferred finishes for deferred editions or database-only pools.

Use existing `competitionProgress` and `apply` with simulateRound, simulateCompetition or edit (competition, season, match, score). Use canonical fixture IDs, never phase indexes. Replace the projection after a command and inspect state.invalidated. Never copy fixtures into another save log.

## Qualification (R8)

Existing `domesticSeason(state, sourceYear)`, `finalStandings(state, code, sourceYear)`, `cupWinners(state, sourceYear)` and `qualifiedClubs(state, entryYear)` from `src/engine/club`. Source year Y groups summer Y and winter Y–Y+1. Entry year Y+1 returns domestic nominations until access is built, then actual entries. Use stage, association, club, competition, entry and optional source. Transfers are Edition.transfers, not extra awards. Re-query after edits and rollover.
