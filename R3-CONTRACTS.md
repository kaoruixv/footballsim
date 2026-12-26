# R3 domestic league interfaces for R7 and R8

Local integration target `codex/140-league-engine` from `cca00f31`. The first contract commit was `9bec33aa`. The implementation is in `7bacfdcc`. National saves and canonical match IDs are unchanged.

## Selection (R7)

Import `resolveSelection(requested: Settings, start: Start): Settings` from `src/club/bridge.ts`. Use the result to load packs and the same settings to begin. Keys are competition codes. Levels are `detailed` (reports/available squads), `background` (playable results and tables), `database-only` (dated membership, sourced records and eligibility, no simulated league schedule or awarded table). Pool mode is fixed when simulation starts. Membership evolves at rollover. Detailed and background can still switch. Never infer participation from a truthy level alone.

Lower leagues include higher tiers and linked regional groups. Higher tiers never force detailed lower tiers. Treat UEFA.cl, UEFA.el and UEFA.co as one add/remove action. Their detail levels can differ. All three share the existing linked qualifying, transfer, coefficient and access machinery. Use `seasonBackground` for additional packs only. A locally selected league keeps its next feeder playable by default. Select that feeder as database-only to stop at the selected league. The deepest playable selection takes priority over a conflicting pool. Parallel groups share a depth. The native joint playoff and special reserve builders can require additional background tables.

For new saves use `prepareSimulation` and the existing begin command. The engine takes resolved packs, including their source records. Direct R3 engine callers should pass `domesticPolicy: 'selective-v1'` and the v6 eligibility and ratings options. Never change the policy on an existing projection. Use `Object.keys(edition.clubs)` for pool membership and `edition.movements` for exchanges. A pool has no simulated league matches or final standings.

The pool draw samples eligible clubs without replacement from the same dated division using a separate club/season seed. Its weight is exp of the opening developed Elo gap from 1450 divided by 220, with the exponent capped at ±3. A relegation into that division in the previous season multiplies the weight by 1.45. These are simulation parameters. Pool challenges use a seeded strength comparison. Playable leagues keep their existing match-based routes.

## Phase history and standings (R7/R8)

Import `leaguePhases(edition)` from `src/engine/club` for a projected `selective-v1` league. Legacy editions keep their original views because they lack the earlier phase snapshots. Like QualificationZone, it returns `{currentRound, completedRounds, current}`. A round has `round` (1-based), `label`, `groups` (each with `label`, `clubs`, `table`, `fixtures`). R1 is regular play. Later rounds include split groups and deciders. A knockout group can have an empty table. Treat these views as read-only. Use row.points directly, never append a carry adjustment. Edition.table remains the aggregate classification. No inferred finishes for deferred editions or database-only pools.

Use existing `competitionProgress` and `apply` with simulateRound, simulateCompetition or edit (competition, season, match, score). Use canonical fixture IDs, never phase indexes. Replace the projection after a command and inspect state.invalidated. Never copy fixtures into another save log.

## Qualification (R8)

Existing `domesticSeason(state, sourceYear)`, `finalStandings(state, code, sourceYear)`, `cupWinners(state, sourceYear)` and `qualifiedClubs(state, entryYear)` from `src/engine/club`. Source year Y groups summer Y and winter Y–Y+1. Entry year Y+1 returns domestic nominations until access is built, then actual entries. Use stage, association, club, competition, entry and optional source. Read transfers separately from Edition.transfers. Re-query after edits and rollover.

## Coverage and integration

[League audit](R3-LEAGUES.csv) covers each league pack in both starts plus Liechtenstein’s Swiss dependency. The audit compares the local C0.18 catalogue, engine routes and [reserve catalogue](CLUB-RESERVE-CATALOGUE.json). See the existing [eligibility evidence](CLUB-RESERVE-RULES.md). The two starts contain 240 and 184 league packs, 110 and 62 regional packs, and 269 and 214 reserve entries. Three entries have unresolved parents and cannot earn a new promotion.

- The UEFA-only column shows the automatic depth. Records-only packs retain dated evidence when selected. The 17 records-only entries lack playable formats. The Moldovan second-tier packs are included above the January third tier.
- A closed route means the catalogue defines no exchange there. The 84 such entries include unverified regional destinations. Do not infer licences, cross-zone moves or replacement clubs. Existing documented vacancy warnings still apply where a reserve must leave the modelled pyramid.
- The reserve ceiling column counts known-parent reserves passing the association tier check for a direct route. Final eligibility still depends on parent and sibling locations, exclusions and special association rules. Provisional flags mirror the format catalogue. This audit does not independently certify all national regulations.

R1 integration should register the following invocations in its own QA plan. R3 leaves the runner and release version to the integration branches.

```sh
node scripts/clubLeagueAudit.mjs
node scripts/clubLeagueEngine.mjs
node scripts/clubLeagueBrowser.mjs
node scripts/clubAdvance.mjs half-year-v6 2036-07-01 selective 19
node scripts/clubAdvance.mjs half-year-v6 2036-07-01 selective 731
```
