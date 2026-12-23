# Running and replaying a timeline

The browser, worker and command-line tests use the same fixture engine. The compatibility exports in `engine/simulator.ts` bind the scoring, discipline, qualification and bracket functions once. `engine/fixtures.ts` owns fixture ordering, legality checks, replay effects and progression. `engine/timelineCommands.ts` handles user actions, host ballots and recording editions.

## Starting and continuing

Create a world with `startTimeline`. The browser supplies a random seed by default. Pass an unsigned 32-bit seed to reproduce a starting world. The following example uses the same operations as the audit input replay.

```ts
const initial = startTimeline(() => createCustomYearState(2022), 729)
const drawn = runCommand(initial, world => ({
  ...world,
  activeTournament: createEdition({
    year: 2022, type: 'WORLD_CUP', drawMode: 'HISTORICAL_DRAW',
    withQualifications: true, settings: world.settings,
    nations: world.nations, completedTournaments: world.tournaments
  })
}))
if (!drawn.activeTournament) throw new Error('No eligible field')
const {state, playedCount} = applyFixture(drawn, {mode: 'instant'})
const recorded = finishTournament(state)
```

- Use `runCommand` for one synchronous action on an existing timeline. Return the input object to abandon an action. Throwing also discards its random draws. Work with detached records for changes, including the two nations in a score edit.
- `applyFixture` already owns its transaction. Use its returned state. A group command stays within its selected group. A window uses an inclusive maximum year. Instant play completes available rounds and resolves pending eligibility according to the existing defaults.
- `completeEdition` credits titles after instant completion. For interactive completion, `finishTournament` credits the title and clears the active edition. `recordEdition` only appends a completed record and optional chronicle entry.
- Keep effects such as saving and worker messages outside a command. Scoped calls restore the enclosing context on success or error. Never hold a simulation scope across a promise. Use `withWorld` to refresh ratings, venues and tiebreakers during a multi-year command.
- Low-level positional calls remain available to existing tools. Outside a command they use the original random and clock sources and legacy setters. Use the timeline entry points for replayable runs.

## Save compatibility

The optional `simulation` field has version 1. Its seed identifies the starting stream. The cursor holds the current unsigned LCG state. Each draw multiplies by 1664525 and adds 1013904223 modulo 2³². A separate sequence supplies identifiers without spending a match draw. Duplicate branches agree given the same input, engine, data and ordered actions. Different command orders can legitimately consume draws in different orders.

Backups still use version 7 and accept version 6. A legacy save without a cursor receives a repeatable starting stream derived from the saved timeline when the first change commits. Completed results are retained. Earlier unrecorded randomness cannot be reconstructed. Fast-forward keeps the existing per-season derivation from its checkpoint seed and year. A paused season retries from its committed boundary.

## Data ownership

Maintain `src/data/player_database.csv`, `historical/worldCupSquadPlayers.csv` and `historical/extraSquadPlayers.csv` in that order. The latter two paths are relative to `src/data`. Evidence in `historical/playerEvidence.json` supplies observed positions, birth dates and Olympic exclusions. The typed index preserves file order for merged associations. IDs are unique across files. The old static lists are retired.

CSV errors refer to physical lines. JSON and TypeScript collection errors refer to one-based records. A zero capacity represents unknown capacity. Validate referenced venues against both the main catalogue and qualification records. EURO 2028 draw slots resolve from four quarter-finals. Other entrants must identify an association.

## Verification

- Run `npm run test:engine`, `npm run replay` and `npm run build` on each change. The release workflow also runs `npm run test:mobile` in Chrome after building. Set `PLAYWRIGHT_MODULE` to the Playwright Core entry file and `CHROME_BIN` to a Chrome executable for local runs.
- `npm run test:editions` includes the 625 original audit inputs, all curated starts, historical rules, rendered views, statistics and match laws. The fixtures store input coordinates only. The 2011 COSAFA and 2020 OFC starts remain available as fictional games outside the calendar.
- Run `ALL_SEEDS=1 MATCH_MODEL=classic node scripts/advancement.mjs 2` and repeat for `neutral` and `calibrated`. Scheduled checks exercise every model and both seeds. The matrix checks route uniqueness, completed fixtures, totals and finals membership. The curated replay suite independently checks recorded outcomes.
- Run `node scripts/calibrate-world.mjs 96` to regenerate the worldwide benchmark. Its header records the inputs, cutoff, environment and model. Keep the report with the revision tested.
