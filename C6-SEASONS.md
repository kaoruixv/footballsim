# C6.1–C6.2 · Club competition actions

Base 1.2.1, bdb9f576. No national engine or database changes.

## Audit and ownership

The international simulator scopes play and edits to a tournament. Its tournament IDs,
mutable timeline random stream and national archives differ from club edition keys,
fixture seeds and the club replay log. Keep the existing club adapter. Both use the
goal sampling, metrics, result rules and management modules. Club playMatch,
Calendar.game, the format builders, standings, exchange, pathways and managedProjection
already reconstruct results, participants and player reports from inputs.

The old seasonal simulate command moved the shared date. Calendar.game then played
all fixtures before that date and changeCombined advanced national events.
The missing operations were a readiness query, explicit round/edition selection
and a record of the Elo window available when playing ahead.

## Command contract

Import current, competitionProgress and apply from src/engine/club.
Use change(timeline, command) for standalone saves and changeCombined for shared saves
via the existing workers. Commit the returned timeline atomically. Requery after each
change. Treat all returned editions, fixtures and rows as read-only.

| Operation | Contract |
| --- | --- |
| Inspect | competitionProgress(current(state, code)) returns competition, season, status, ready fixtures and rounds. Status is playable, complete, deferred or blocked. |
| One fixture | {type:'simulate', competition, match} uses the current edition's fixture ID. |
| One round | {type:'simulateRound', competition, season, group} takes a returned CompetitionRound with stage, optional round and optional leg. Only currently ready fixtures in that group play. |
| Finish | {type:'simulateCompetition', competition, season} scopes a single projection to one edition including newly drawn stages. Check status again for external dependencies. |
| Correct or enter | {type:'edit', competition, season?, match, score} uses hg/ag and optional regulation/kicks. Omit season for the current edition. |
| Advance | {type:'advance', through} includes the given date. Standalone {type:'rollover', competition} selects a calendar boundary. Both are explicit global catch-up operations. |

The edition selector is transient. Only individual match keys persist in played.
Replaying a scored match or exhausted group is a no-op. A changed draw can create
new playable matches. Invalidated keys leave played, edits and ratingAsOf. Present
state.invalidated to the user and let them play the replacement ties. Historical
unknowns, annulments and unresolved return legs remain unavailable. Dates still
inform schedule display, rest, eligibility, rating settlement and historical cutoffs.

Schema 1 saves retain their prior calendar and replay rules. Optional ratingAsOf
maps explicit future fixture keys to the shared date at play when a later settlement
would otherwise reroll them. Elo still settles on explicit January/July crossings.
Existing coaching logs remain authoritative for managed plans.

## Integration points

- Background leagues use settings[code] = 'background' and the same finish command.
  Read edition.table, champion, promoted and movements after projection. Load packs
  and requiredBackground dependencies first. [C6.3](C63-DOMESTIC.md) adds automatic
  preparation for new timelines and a domestic completion command.
- European qualification uses the existing pathways projection on season creation.
  Read movements, entries, transfers and coefficients from the returned editions.
  Never append qualification rows after edits. The three UEFA competitions can wait
  on each other. A future coordinator can call each ready edition in turn and stop
  when none is playable. Coefficient settlement requires all three completed editions.
- Season advancement remains explicit. Use the timeline date returned by change.
  A competition command leaves it unchanged. Combined saves advance national events
  only on an actual clock change. Decide how to handle blocked editions before rollover.
- The GUI branch can mount SeasonActions with the engine edition and the existing
  action dispatcher. Keep the score editor for manual entry, including a new 0–0.

## Regression commands

Run node scripts/clubSeason.mjs, node scripts/allHistoricalClubFixtures.mjs,
node scripts/strictHistoricalFixtures.mjs, npm run test:engine, npm run test:editions,
npm run build and npm run test:release. With Playwright and Chrome configured,
run node scripts/clubBrowser.mjs and node scripts/combinedCalendarBrowser.mjs.
Server rendering checks in clubSeason do not exercise browser events or IndexedDB.
