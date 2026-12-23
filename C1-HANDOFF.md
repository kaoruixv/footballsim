# Club Mode Foundation · C1 handoff

The local C1 branch is `codex/club-c1` in `work/club-c1`. Its base is `a63ce7f`, the completed 4B checkout shared with `codex/club-c2`. Keep the research build local. No changes to main, deployment, national save schema, national engine or legacy keys are part of C1.

## Running locally

From a clean checkout, install the locked dependencies with `npm ci`. Stage the private data using Python 3 and the extracted **build** directory from FootballSim-C0.2-UEFA-2026.zip. In the shared workspace the default input is already available.

```sh
npm run clubs:prepare
# For a different input location use the following command instead
npm run clubs:prepare -- /path/to/club-c0-2/build
npm run dev
```

Open **Enable club mode**, choose 1 January or 1 July 2026, select competitions and set their levels. Create a timeline. A new timeline starts in historical preview so that incomplete leagues can still be inspected and scores can be corrected. **Start simulation** appears when the C2 module is present and the selection has supported formats. C1 alone provides the picker, scores, tables, evidence, settings, saves and branches.

For the winter pilot use January, England’s first two divisions and the FA Cup. For summer use July and both Swedish divisions. Select adjacent divisions for promotion and relegation. Select all three UEFA competitions for linked qualifying. Group buttons add supported competitions without changing existing levels. The current C2 pilot covers English tiers 1–5, Swedish tiers 1–2, the available English cups and three UEFA tournaments. Some draws, missing ratings and access slots require estimates. Other competitions are records only. Membership without results does not imply a verified table.

## Integration boundary

C1 owns `src/club/contract.ts` and `src/club/bridge.ts`. C2 owns the competition logic in `src/engine/club/`. Combine the branches in a separate integration worktree. Vite resolves the optional entry at build time inside the deferred ClubApp chunk. Restart Vite after adding the module. The expected named exports from `src/engine/club/index.ts` are `clubEngine` and `pilotRules(year)`. The adapter accepts C2's structural types without a runtime dependency in the opposite direction.

| API | Contract |
| --- | --- |
| `create(packs, seed, settings, {reserve})` | One start per timeline. Accept uint32 seed, source packs and code to level mapping. Preserve pack identity and input ordering in the saved state. |
| `apply(state, command, settings)` | Synchronous, deterministic new state. Preserve the previous snapshot on failure. Always use current settings. |
| `current(state, code)` | Return the active edition, club map, fixtures, optional table, movement decisions, warnings and champion. |
| `history(state)` | Return prior completed editions. Preserve fixtures, historical edits, qualification, promotion and relegation. |
| `date(state)` | ISO date for the next unplayed day, independent of the historical start. |
| `validate(state, start, settings)` | Reject invalid or inconsistent snapshots. C1 verifies the version, original seed, opening packs and date. |
| `version` | Stored with each simulation. An incompatible engine cannot silently replace a saved season. |

- A C0 club keeps its 20-character catalogue ID. Competition codes retain every regional suffix. An edition key is `competition/season`. A full match key is `competition/season/fixtureId`. Originals keep the C0 result ID. C2 assigns local IDs for simulated fixtures from the stage and pairing. Names, results, timeline IDs and display order never identify historical matches.
- Preview edits use full match keys. On **Start simulation** the bridge migrates each edit to a C2 `{type:'edit', competition, match, score:{hg,ag}}` command using the original fixture ID. After migration, C2 is authoritative. Both edit and simulate use the local fixture ID within the current competition. The History view includes the optional season field on edits to target an archived edition and recalculate later seasons. The UI displays C2 invalidation counts after changes to dependent results.
- `{type:'simulate', competition, match}` plays one fixture. `{type:'advance', through}` includes the given date. `{type:'rollover', competition}` advances the shared calendar to the next season boundary of that competition. No command looks up the other historical start. C2 derives independent streams from the saved seed and stable fixture keys. Branches keep the seed and snapshot.
- Background and detailed leagues share the same progression, score commands and tables. Detail settings are saved per code and passed on the next engine command. Changing level does not replay a season. Background mode skips player evidence. C2 handles optional match statistics. No transfers, contracts, finances or advanced tactics.
- C1's provisional tables retain source deductions and apply score deltas. Preview ordering by points, goal difference and goals scored is indicative. C2 supplies the competition ranking once running. Records-only divisions keep their provisional totals. Annulled rows remain visible but excluded and locked.

## Files and storage

| Files | Responsibility |
| --- | --- |
| `src/components/StartPage.tsx` | Global default-off flag `chronicle_pitch_clubs_enabled`, cross-tab disable, national return and lazy entry. Returning to national teams unmounts the club workspace. |
| `src/club/ClubApp.tsx`, `Selection.tsx`, `Competition.tsx` | Navigation, date and coverage filters, evidence, edits, mobile tables, branch controls and history. |
| `src/club/saves.ts` | Separate `chronicle_pitch_clubs` IndexedDB, schema 1. Atomic summary and timeline stores with stale revision rejection. A fork has a fresh UUID and a parent ID and revision. National JSON is rejected by club validation and vice versa. |
| `src/club/database.ts`, `scripts/prepareClubs.py`, `.gitignore` | Generate and validate the versioned date indexes, individual cores, private evidence and optional UEFA reserve. |
| `package.json`, `scripts/clubFoundation.mjs`, `scripts/clubStorageCheck.mjs`, `scripts/clubBrowser.mjs` | Preparation and tests. No new runtime dependency. |

C0.2 marks packs private and releaseReady false. Generated files under `public/clubs/c0-2/` are ignored. A local Vite build copies them into dist. Do not publish that output. Clean checkouts have no research payload. Keep raw inputs, crest links, game database references and post-start results out of the application. See the C0.2 README and SOURCES for provenance and publication review.

The index spans 55 UEFA associations, including Liechtenstein’s Swiss affiliation. January has 239 packs with 6,027 results including UEFA. July has 173 packs with 2,485 results. Date-only results must precede the start. Scheduled pairings cannot contain scores. C1 reconciles standings totals with counting results, validates draw and adjustment dates and keeps estimates separate from sourced Elo. Same-day archive snapshots have uncertain timing. A default engine strength is labelled as an estimate for a missing rating. Historical player observations do not verify registration.

Only selected cores load, at most eight requests at a time. Player observations load on demand for a detailed club. All three UEFA cups together request a same-start top-flight reserve when simulation starts. Resuming a timeline reads its snapshot. The selection screen reads summaries without loading saved seasons.

## Regression checks

```sh
npm run clubs:prepare
npm run test:clubs
npm run test:engine
npm run replay
npm run test:editions
npm run build
# With C2 present
node scripts/clubBridgeCheck.mjs ../club-c1
node scripts/clubCompetitions.mjs ../club-c0-2/build
# With Playwright installed or PLAYWRIGHT_MODULE and CHROME_BIN configured
npm run test:mobile
npm run test:clubs:browser
```

The foundation suite runs with and without C2. It includes React server rendering, a transaction double, date and data guards, isolated branches, settings and cross-mode validation. With C2 it exercises deterministic score replay, two season calendars, English movement decisions and UEFA completion. The browser suite separately checks actual IndexedDB, reloads, mobile overflow and network requests. Browser execution is still outstanding in this environment because the local preview server cannot bind a port and the browser blocks local file previews.
