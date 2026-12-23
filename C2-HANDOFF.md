# C2 · Club competition engine

See [CLUB-INTEGRATION.md](CLUB-INTEGRATION.md) for the integrated build and test status. Local branch `codex/club-c2` in `work/club-c2` starts at the completed 4B revision `a63ce7f`. No deployment or main merge. The only shared engine change extracts the existing Poisson and Dixon–Coles samplers into `src/engine/goalSampling.ts`. The national simulator supplies its original random source. C2 supplies a fixture-specific one. No national UI, storage or timeline dependencies are required by the club engine.

## Connecting C1

The integrated lazy bridge imports the named `clubEngine` export from `src/engine/club/index.ts`. Types are in `src/engine/club/types.ts`. Keep both files inside the club chunk. C1 owns the picker, database adapter, saving, branching, rendering and optional squad evidence. C2 performs no I/O. Pass a single start's core packs including original IDs, dates, counts, deductions, ties, leg windows, scheduled fixtures and separate estimates. Preserve the full versioned state and input pack order. No July load is needed on a January timeline.

```ts
import { clubEngine as engine } from './src/engine/club/index'
import type { Pack, Settings, Club } from './src/engine/club/index'

function nextSeason(packs: Pack[], settings: Settings, reserve: Club[]) {
  const opening = engine.create(packs, 729, settings, { reserve, homeAdvantage: 60 })
  const next = engine.apply(opening, { type: 'rollover', competition: 'ENG.1' }, settings)
  engine.validate(next, opening.start, settings)
  return { date: engine.date(next), league: engine.current(next, 'ENG.1'), history: engine.history(next) }
}
```

- `create(packs, seed, settings, options?)` accepts a uint32 seed, exactly one background/detailed level per selected code, and either 2026-01-01 or 2026-07-01 before kickoff. Dated results must precede the start. Archive snapshots can be dated on the start. C1 should verify source identity and pack provenance before creation.
- `apply(state, command, settings)` returns a new snapshot. Treat all returned objects as immutable. A thrown error leaves the input intact. A level change takes effect on the next projection. C1 can hide optional details immediately.
- `{type:'advance', through:'2026-03-31'}` plays through that UTC date inclusively. `date` then returns April 1. `{type:'rollover', competition:'ENG.1'}` advances the whole calendar to July 1. Swedish rollover goes to January 1. Unrelated competitions continue where their own calendars put them.
- `{type:'simulate', competition, match}` plays one available match without advancing time. Use the fixture's local `id`. Returns require completed first legs. `{type:'edit', competition, match, score:{hg,ag}}` fixes a score. The engine can also take an explicit `season` for a historical correction on a branch. Annulments are retained and cannot be edited or counted. For knockouts, hg/ag include extra time, optional regulation and kicks are pairs. A tied aggregate without kicks gets a deterministic shootout.
- `current(state, code)` returns the active edition. `history(state)` returns completed earlier editions. Use `table` for league rows, `field` for UEFA league-phase membership, `clubs` for all involved clubs, `movements` for next-edition routes, and `transfers` for same-season UEFA loser routes. These transfers describe competition entry only. Display `warnings` and preserve a missing table as unavailable. An active completed competition has a champion before its next boundary.
- `validate(snapshot, start, settings)` replays the stored inputs and compares the derived editions. C1 should also compare seed, date and source packs with the timeline envelope. The engine version is `club-c2.1`.

## Simulation and replay

The seed, competition, edition, stage, participants and fixture identity determine the score stream. Draws, shootouts, lots and detail use independent keys. Historical IDs are preserved. Edits and individual plays are keyed by code/season/fixture. A changed winner rebuilds the affected field. Disappearing matches are listed in `invalidated` for that command, so their overrides cannot attach to replacement teams. Changing a first-leg margin clears obsolete return-leg deciders. Replaying a whole season or advancing it in chunks gives the same results.

Club strength uses sourced Elo first, then a separate estimate, then a flagged default of 1450. The optional settings are `homeAdvantage` in Elo points (60), `chaos` from 0 to 100 (35) and `goalRate` (1). Neutral fixtures remove home advantage. Ratings stay fixed. The sampler uses the existing scoring share, form noise, low-score correction and extra-time Poisson draws. Detailed mode also derives goal minutes, possession and estimated xG. No individual player events, squad choices, finances or contracts are modeled.

## Formats and extension

The public helpers include `roundRobin`, `leaguePhase`, `standings`, `resolveSlot`, `playMatch` and `pilotRules`. Add data-only definitions to the options argument alongside matching packs. Unknown formats retain their evidence and show a warning. A winter league runs August–May, a summer league April–November. Custom knockout dates are MM-DD in July–June order. Provide a round for each step up to the final, with byes awarded in the opening round.

```ts
const options = {
  leagues: {
    'TST.1': { calendar: 'winter', size: 12, legs: 2,
      split: { sizes: [6, 6], legs: 1, carry: 'full' } },
    'TST.2': { calendar: 'winter', size: 12,
      promotion: { to: 'TST.1', automatic: 1, playoff: 4, semiLegs: 2 } }
  },
  cups: {
    'TST.Cup': { from: ['TST.1'], rounds: [
      { on: '09-10', legs: 1 }, { on: '11-10', legs: 1 },
      { on: '03-10', legs: 2 }, { on: '05-18', legs: 1, neutral: true }
    ] }
  }
}
```

- Ranking starts with points. Set `points` as win/draw/loss and `order` as successive criteria. Available criteria include goal difference, goals, head-to-head points, head-to-head away goals, opponent totals and away wins. Optional `rankings[code]` can supply discipline penalties and coefficients. Unresolved ties use seeded lots. Splits retain full records, halve points rounded up, or reset. Deductions apply to their supplied edition only.
- England supports tiers 1–5. The top four divisions exchange 3, 3 and 4 clubs at their respective boundaries. League Two and the National League exchange 2. The Championship switches from four playoff participants to six in 2026/27. The National League has single-leg semifinals. Sweden supports Allsvenskan and Superettan, with two automatic exchanges and a two-leg survival tie. There is no movement beyond selected tiers.
- The FA Cup and EFL Cup honor the January R3 and semifinal draws. July has EFL preliminary and R1 draws. C0.2 has no July FA pack. To opt in to a simulated July FA Cup, supply an ENG.FA 2026-27 definition with empty clubs/results and no published ties alongside the English leagues. Winter rollover generates both selected cups from available tiers. Generated cup fields, entry byes, dates and lower-division formats are approximations.
- January UEFA uses the 324 recorded league-phase results and 72 scheduled fixtures. July uses all 118 published Q1/Q2 ties. Select all three codes together for qualifying. The engine resolves Q1 dependencies, two Conference Q3 byes, champions and league paths, qualifying playoffs, three 36-club phases, rank-banded playoffs and last 16, quarterfinals, semifinals and neutral finals. Two-legged ties use the aggregate without away goals. Further dates and pairings are generated.
- Pilot access awards English league and cup places, Swedish league places from the prior calendar year, and titleholder entries. Duplicate places pass down or return to the entry pool. Missing prior finishers use provisional strength ordering. Supply other associations' top-flight clubs in `options.reserve` from the same start. Vacancies use available strength, then explicitly marked synthetic entrants when the pool runs out. No synthetic entrants were needed with C1's reserve in the tested scenarios. This does not implement full association coefficients, performance slots, country restrictions, draw pots or official vacancy rebalancing.
- Missing mid-season results or wrong field sizes block the affected table. Partial league evidence is provisional. Unrecorded pairs in a supported double round robin become future simulated fixtures. Generated schedules avoid same-day collisions, with no minimum-rest guarantee. A command rebuilds derived editions from the start. Runtime and save size grow with history. Profile longer timelines before adding more leagues or moving projections to a worker.

## Verification

Run from the repository root with dependencies installed.

```sh
node scripts/clubCompetitions.mjs ../club-c0-2/build
node scripts/clubBridgeCheck.mjs
npm run test:engine
npm run replay
npm run test:editions
npm run build
```

Without a path the first command runs synthetic tests and discovers the adjacent private build if present. The optional bridge test uses C1's prepared private packs, copies the adapter into a temporary Vite root and checks both starts, preview edits, detail changes, forks, JSON resume and rollover. No research files belong in Git.

The C0.2 tests advance both starts through 30 June 2029 with seeds 0, 1, 729 and 4294967295. The seed 729 reserve runs compare 14,559 January-start and 12,447 July-start simulated scores across detail levels. They archive 46 and 33 editions respectively. Tests also cover all published qualifying slots, edited winners, aggregate reversals, fixture collisions, splits, malformed data, incomplete tables, archive corrections, title routes and balanced division sizes.

The local combined build and C1 foundation tests passed against C1 revision `7961577` in scratch copies, including server rendering, storage test doubles and national-save isolation. The national engine, replay, edition and production build checks passed, including 625 audit scenarios, 273 curated editions and 100,000 match-law simulations. The browser check remains outstanding. This workspace denied the preview listener and headless Chrome exited before testing. Run C1's browser suite before release. The subsequent integration merge is local to the separate QA branch.
