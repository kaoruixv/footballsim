# FootballSim 1.6.0 · T1 interfaces for T2 and T3

Use [the shared engine](src/engine/temporal.ts) for calendar boundaries and effect journals. A saved score can be available for preview or editing before it contributes to live history.

## Reading results

| Interface | Contract |
| --- | --- |
| `ResultPhase` | `scheduled` has no result, `predetermined` has a reserved result, `realised` contributes to live state. |
| `isRealised(date, firstUnplayed)` | Checks the time boundary only. Calendar dates are ISO YYYY-MM-DD. A fixture on the cursor day is still pending. |
| `resultPhase(hasResult, date, firstUnplayed)` | Checks result presence and date together. |
| `clubResultPhase(fixture, state.date)` | Club scores and reports stay in their existing save fields. Also check `counts` and `historicalUnknown` for competition eligibility. |
| `nationalResultPhase(match)` | The outer fixture owns `played`. A pending slot has null scores and an editable report at `match.predetermined`. Read only the outer fixture for standings, stats, workloads and qualification. |

For a club UI with optional dates, use [realisedScore](src/club/realised.ts) and always pass the simulation date for live views. Detached historical catalogue previews have no simulation cursor. Club tables and knockout draws retain projected scores so existing progression and edits work. Use [clubHistory](src/engine/club/coaching.ts) for live squad condition, bans and reports. The current condition day is the cursor day. Club Elo retains its January and July settlements.

## Applying effects

- `activateResults(rows, firstUnplayed, dateOf, keyOf, apply, applied?)` consumes **scored, eligible** rows strictly before the cursor, sorted by date then stable key. It returns a set of applied keys. Reuse that set for subsequent intervals of the same projection. An input may span multiple competitions. Use `matchKey(edition, fixture.id)` for clubs and tournament-qualified match IDs for national games. Replays have distinct IDs.
- `compareResults(dateA, keyA, dateB, keyB)` supplies the same ordering for dependency-driven replay. `activateResult(key, applied, apply)` is the single-fixture guard for a runner that already owns chronological order. Workshop commits the final report after its regulation probe. The combined calendar retains published-date priority, rest constraints and draw dependencies.
- Keep sets local to a transaction or derived projection. Work on detached state and discard it if an effect throws. For corrections, reverse the affected journal or rebuild from the unaffected baseline with a fresh set. Never blindly append changes to the current totals.
- For shared national commands use [simulateTimeline](src/engine/timelineTasks.ts) with `sharedCalendar: { date: timeline.date, cutoff: timeline.national?.historicalCutoff }`. The cutoff protects sourced results. The date advances. [playSharedNationalFixture](src/club/combinedSaves.ts) follows the same rules. A successful manual command can reserve a result, so `playedCount` measures work performed. Inspect the phase for live status.
- [advanceCombinedNational](src/engine/combinedNational.ts) owns the daily window. Independent national commands without a daily cursor use the playable year and defer explicit later group fixtures until earlier games for both participants are resolved. [activateNationalResults](src/engine/timelineCommands.ts) releases eligible reservations on matchday and year changes. Instant completion runs its selected competition to completion.
- National reservations use a deterministic fixture stream keyed by world seed, edition, fixture and revision. They leave the live cursor untouched. At activation the existing correction rules recalculate live Elo, recheck eligibility and preserve the score unless a changed pairing or tie requires a new outcome. A report for different opponents is discarded.

## Standalone national calendar

- Flexible national starts use `nationalCalendar.date` for both the schedule and Jump to date. Both commands follow the same historical cutoff. Saves with both cursors are invalid.
- For annual starts the optional `TimelineState.nationalDate` holds the first unplayed day. Absent dates display 1 January of the current scenario year. Browsing does not change saves. Opening the schedule uses `simulateTimeline(state,{kind:'calendar',date:nationalDate(state)})` to draw the year without playing it. Advancing through a selected day passes the following day.
- With a daily cursor, fixture commands and edits share T1's reservation path. The daily runner advances parked and selected campaigns together, gives published dates priority, and resolves equal priorities by edition ID. Projected dates can move for rest and draw dependencies. Instant Sim remains an independent completion action. Shared club worlds keep their own external cursor.

## Saves and verification

All new fields are optional. Older national fixtures already marked played remain committed even if their effects journal is missing. Import does not reverse or reapply them. A pending report cannot contain applied effects or a workload key. Old managed club logs retain their original replay prefix. New commands use chronological prior loads.

Run `npm run test:temporal` for engine, save, club, reader and shared-session coverage. The integration release still requires full QA.

## T2 club competitions

Use `simulateCompetition` for one league or cup, `simulateUefa` for the linked bundle and `completeDomesticSeason` for a domestic year. These commands reserve playable results at the same cursor. Missing entrants and unresolved historical fixtures still block dependent rounds. Use the original state for commands, save validation, match editing and Projected standings.

For Current standings, trophies, coefficients and domestic awards, pass `effectiveClubState(state)` from `src/engine/club` to existing readers. For example, `domesticSeason(effectiveClubState(state), year)` returns live nominations and movements. The read model reuses recorded reports and applies the same format rules with future results withheld. It is cached per immutable snapshot and must never be saved or used as a command base. Form and squad history always follow the cursor. Only calendar advances and explicit season transitions move the date and open incoming fields.

Run `npm run test:temporal` and `node scripts/clubSeason.mjs` for both boundary and rollover tests.

## Dated national and combined replay

A national world embedded in a combined save uses the outer club timeline's cursor. Standalone dated games use their own historical cutoff for both schedule and date controls. A command cannot replace that cutoff. Selecting a tournament on a dated or combined calendar records its original position in the optional `calendarSlot` field so that parking, saving and advancing preserve the order of simultaneous fixtures. Older saves without a slot keep the original append behavior.

Run `node scripts/combinedDateParity.mjs` to compare standalone and combined national outcomes, direct and resumed advances, and a selected AFCON campaign. The check covers a November 2025 start before the January catalogue and a July 2026 start through July 2028.
