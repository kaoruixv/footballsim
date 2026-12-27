# R3 domestic league interfaces for R7 and R8

Local integration target `codex/140-league-engine` from `cca00f31`. The first contract commit was `9bec33aa`. The initial implementation is in `7bacfdcc`. Federation rules are in `5eaadf06`, `7a28ad06`, `18495a9b` and `c9cc45e5`. See the [v4 playoff and transition rules](R3-EUROPE.md). The [55-association review](R3-ASSOCIATIONS.md) covers selective-v5 at `4ae4cfb5` and selective-v6 at `d316f038`. National saves and canonical match IDs are unchanged.

## Selection (R7)

Import `resolveSelection(requested: Settings, start: Start): Settings` from `src/club/bridge.ts`. Use the result to load packs and the same settings to begin. Keys are competition codes. Levels are `detailed` (reports/available squads), `background` (playable results and tables), `database-only` (dated membership, sourced records and eligibility, no simulated league schedule or awarded table). Pool mode is fixed when simulation starts. Membership evolves at rollover. Detailed and background can still switch. Never infer participation from a truthy level alone.

Lower leagues include higher tiers and linked regional groups. Higher tiers never force detailed lower tiers. Treat UEFA.cl, UEFA.el and UEFA.co as one add/remove action. Their detail levels can differ. All three share the existing linked qualifying, transfer, coefficient and access machinery. Use `seasonBackground` for additional packs only. A locally selected league keeps its next feeder playable by default. Select that feeder as database-only to stop at the selected league. The deepest playable selection takes priority over a conflicting pool. Parallel groups share a depth. The native joint playoff and special reserve builders can require additional background tables. The Bulgarian, Serbian and North Macedonian transitions require the loaded lower tiers in background. Existing v1–v4 saves retain their policy.

For new saves use `prepareSimulation` and the existing begin command. The engine takes resolved packs, including their source records. Direct R3 engine callers should pass `domesticPolicy: 'selective-v9'` and the v6 eligibility and ratings options. Never change the policy on an existing projection. Use `Object.keys(edition.clubs)` for pool membership and `edition.movements` for exchanges. A pool has no simulated league matches or final standings.

The pool draw samples eligible clubs without replacement from the same dated division using a separate club/season seed. Its weight is exp of the opening developed Elo gap from 1450 divided by 220, with the exponent capped at ±3. A relegation into that division in the previous season multiplies the weight by 1.45. These are simulation parameters. Pool challenges use a seeded strength comparison. Playable leagues keep their existing match-based routes.

The v5 Welsh pyramid and the January Croatian and Northern Irish transitions also require background fields. Expansion places can appear as movements from deferred feeders without a table. Treat the edition warnings as part of that result. After the 2028 German regrouping, use the current edition membership. The old Bayern key remains for replay and has an empty closed edition. Hide that empty edition from playable lists and retain earlier results. Missing lower fields and geographic assumptions are documented in the review.

### Feeder decisions (v6–v9)

[Selective-v9](R3-GAMMA.md) at `0360a6d1` resolves the January SL2 pair in background for UEFA selections. From 2026/27 a playable SL2 supplies ten internal background editions `GRE.3.1` through `GRE.3.10`. No additional pack downloads or selection keys. Use `finalStandings` and `leaguePhases` for their regular and split tables. Use `gamma-promotion-1` and `gamma-promotion-2` on SL2 for promotion matches and tables. In 2025/26 each SL2 region hosts one group, then the unified edition hosts both. Visitors in `edition.clubs` do not count as SL2 members. Read `feederDecision` for the four admissions and corresponding exits. The SL2 simulation command includes its regional dependencies. Use actual competition, season and match IDs when editing.

[Selective-v8](R3-OBERLIGA.md) at `c26a013b` adds 14 internal GER.5 pools for a played Regionalliga. Read playoff visitors from fixtures and phase groups. Read actual membership from the league table and new entries from `feederDecision.admitted`. Include mandatory reserve departures from movements. The 2027/28 transition has separate quotas. A supplied post-reform batch overrides automatic routing.

Keep ARM.2 and both starts’ SL2 groups at least in background for the playable boundary. From 2026/27 the January Greek save uses GRE.2.a as the unified table. Hide the closed GRE.2.b edition while retaining earlier results. July keeps GRE.2. The Armenian survival tie belongs to ARM.2. Use the edition warnings to identify provisional licences.

Read optional `edition.feederDecision` for the lower division key (`from`), sporting relegation IDs (`relegated`), confirmed replacements (`admitted`) and optional incumbent awaiting a tie (`playoffClub`). An empty admission list leaves membership unchanged. Show warnings alongside results. Only movements and next-edition membership confirm an exchange. In v6 NIR.2 records the decision only.

For complete, simulated fields, set `options.regulations[competition+'/'+season].feederEntrants` to verified senior club IDs already registered through packs or `options.reserve`. Supply five for ROU.2 or four per continuing German group from 2028/29 with all four groups together. These are externally allocated destinations. Missing, duplicate, occupied, excluded, forced-down, placeholder, foreign or reserve entrants block the batch. Do not pass historical outcomes as simulation inputs. January expansion in Wales and FBiH respects `options.regions[club]` when it names a loaded feeder of that destination.

[Selective-v7](R3-ADMISSIONS.md) at `c0098c99` adds automatic ROU.3 and January Welsh transition pools. An explicit ROU.2 admission list overrides the pool. Feeder IDs are opaque and may first appear outside the selected packs. Resolve names from edition clubs or the feeder catalogue. The pools are excluded from the UEFA fallback list. Cup winners may qualify before promotion to tier one. Estimates use the lowest available parent pack value and are simulation inputs only.

From 2026/27 `NIR.3` is the Conference Premier. A played July Championship receives this background edition without a separate pack or selection. Use `domesticSeason` or `finalStandings` for it. Its Championship exchange is in ordinary movements, with the playoff stored on `NIR.3`. The opening League One vacancy remains an unfilled feeder decision. C0.18 pack counts stay unchanged.

## Phase history and standings (R7/R8)

Import `leaguePhases(edition)` from `src/engine/club` for a projected `selective-v1`, `selective-v2`, `selective-v3`, `selective-v4`, `selective-v5`, `selective-v6`, `selective-v7`, `selective-v8` or `selective-v9` league. Legacy editions keep their original views because they lack the earlier phase snapshots. Like QualificationZone, it returns `{currentRound, completedRounds, current}`. A round has `round` (1-based), `label`, `groups` (each with `label`, `clubs`, `table`, `fixtures`). R1 is regular play. Later rounds include split groups and deciders. A knockout group can have an empty table. Treat these views as read-only. Use row.points directly, never append a carry adjustment. For joint phases, `edition.table` remains the source group. Read the promotion pool via `edition.finalPool`, retention via `edition.phaseTables?.retention` and destination movements from the original league. Shared fixtures can add visitors to `edition.clubs`. Use the table to identify members of a playable league. No inferred finishes for deferred editions or database-only pools.

From v4 Czech R2 contains the top and bottom groups and the middle semifinals. R3 holds the two legs of the placement final. Use the final edition order for 7–10 and the next MOL Cup entry. San Marino keeps the R1 champion and has separate preliminary, quarterfinal, semifinal and placement rounds. European deciders use groups in the Playoffs phase. Use fixture stages and IDs for the individual ties. Moldova’s `meetings-floor` uses only mutual regular points, rounded down after halving.

The July Scottish pyramid table is `SCO.5.highland.finalPool` with shootout bonuses included in points. Club 42 ties belong to the challenger’s edition. An approved Club 42 destination can be supplied via `options.regions[clubId]`. Kazakh conference champions remain separate from the national `poolWinner`. A movement may point outside the loaded pyramid when no real feeder pack exists.

Use existing `competitionProgress` and `apply` with simulateRound, simulateCompetition or edit (competition, season, match, score). Use canonical fixture IDs, never phase indexes. Replace the projection after a command and inspect state.invalidated. Never copy fixtures into another save log.

## Qualification (R8)

R5 adds an opt-in Annex policy and a dated domestic nomination approval contract; see [R5 qualification](R5-QUALIFICATION.md). Existing competition IDs and result queries remain unchanged. See [R5 regulation review v2](R5-REGULATIONS.md) for the dated selectors and `NIR.LeagueCup` edition contract. The policy remains opt-in pending readiness; the R3 follow-up needs to supply settled outcomes or explicit sourced decisions.

Existing `domesticSeason(state, sourceYear)`, `finalStandings(state, code, sourceYear)`, `cupWinners(state, sourceYear)` and `qualifiedClubs(state, entryYear)` from `src/engine/club`. Source year Y groups summer Y and winter Y–Y+1. Entry year Y+1 returns domestic nominations until access is built, then actual entries. Use stage, association, club, competition, entry and optional source. Read transfers separately from Edition.transfers. Re-query after edits and rollover.

From v4, `edition.continentalWinner` identifies the domestic playoff winner. Use `qualifiedClubs` for awarded slots after cup pass-down, exclusions and access adjustments. Unresolved loaded cups hold dependent draws. The separate Northern Irish League Cup is absent from C0.18. An eligible winner may be supplied as a club ID through `options.regulations['NIR.1/2026-27'].leagueCupWinner` using the relevant season key. Check edition warnings for provisional brackets.

## Coverage and integration

[League audit](R3-LEAGUES.csv) covers each league pack in both starts plus Liechtenstein’s Swiss dependency. The audit compares the local C0.18 catalogue, engine routes and [reserve catalogue](CLUB-RESERVE-CATALOGUE.json). See the existing [eligibility evidence](CLUB-RESERVE-RULES.md). The two starts contain 240 and 184 league packs, 110 and 62 regional packs, and 271 and 214 reserve entries. See the [federation review](R3-FEDERATIONS.md) for the official sources, assumptions and remaining gaps.

- The UEFA-only column shows automatic depth. All 424 dated league packs have a format. ARM.2 uses a provisional promotion route. The playable totals including cups and UEFA are 302 in January and 246 in July. Missing mid-season results still defer an opening season.
- All eight previously closed rows have a sporting route. Unified Greek SL2 uses two provisional eligible places. Read warnings for vacancies and missing declarations. Multiple destinations in the CSV use a tier prefix, such as `ESP.3`. Resolve each actual destination from the movement.
- The reserve ceiling column counts known, present parents passing the tier check. It does not guarantee admission. `absent_parents` distinguishes a confirmed external identity from an unresolved name. Final eligibility requires parent and sibling locations, administrative decisions and applicable association rules.

For 1.4.3 [R4](R4-RESERVES.md), the [dated team ledger](R4-TEAMS.csv) supplements those original counts. Keep R3 competition keys, tier prefixes and `GER.5` feeder IDs. New Elo v8 saves pin `reservePolicy: 'reserves-v2'` alongside selective-v9. Read `edition.pendingReserveAdmissions` for next-season places held after the exchanges. These IDs carry no confirmed destination. Keep completed standings and movements intact.

R1 integration should register the following invocations in its own QA plan. R3 leaves the runner and release version to the integration branches.

```sh
node scripts/clubLeagueAudit.mjs
node scripts/clubLeagueEngine.mjs
node scripts/clubFederations.mjs
node scripts/clubFederationFollowup.mjs
node scripts/clubEuropeanPlayoffs.mjs
node scripts/clubPhaseCatalogue.mjs
node scripts/clubAssociationRules.mjs
node scripts/clubOberliga.mjs
node scripts/clubGamma.mjs
node scripts/clubLeagueBrowser.mjs
node scripts/clubAdvance.mjs half-year-v6 2036-07-01 selective 19
node scripts/clubAdvance.mjs half-year-v6 2036-07-01 selective 731
```
