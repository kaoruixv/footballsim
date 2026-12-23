# Stage 5A · Alternate history for national teams

Base revision `a63ce7f` on branch `codex/stage-5a`. This is a local national-team change.

## Using timelines

1. Start a scenario or open an existing save. Open **Timelines** beside **Save** on the start page or in the game.
2. Choose **Save checkpoint** before a decision, draw or fixture. The first saved position and the first commit in each newly reached calendar year are also retained. A jump over several years records its landing position. It cannot recover intermediate years without saved positions.
3. Choose **Fork** at a checkpoint or **Duplicate** at the latest saved position. Give the copy a unique name. The copy opens when the write completes. Switch back to resume the source unchanged.
4. For a fresh world choose **Historical start**. This uses the game's national starting data for that year and a new seed. The year editor also creates a separate world when moving backwards, carrying the selected settings, custom cups and grounds. JSON imports and new scenarios keep the previous timeline.
5. **Compare timelines** opens a second save read-only. Choose the historical record or a saved counterpart. Browse tournaments, teams and players. Calendar years can differ and are labeled individually.
6. Switch away before deleting a timeline. Deleting it removes its rolling saves and checkpoints from this browser. Forks have independent records. Remove individual checkpoints from the list to release unneeded storage.

Use **Save and recovery** to export individual positions. JSON stays compatible with backup version 7. A backup contains the selected world and random stream only. To export a checkpoint separately, fork it and export that timeline. The local list, lineage and other checkpoints are browser metadata.

## Replay contract

A checkpoint is a complete position, including the active tournament, parked and abandoned campaigns, archived competitions, nation and player ratings, event decisions, templates, grounds, settings, disciplinary state and fast-forward progress. It includes the Stage 4B versioned simulation stream. For older worlds without a stream the engine computes the same first seed from the saved identity. Metadata IDs use browser randomness independently of the game stream.

Fork twice and repeat the same ordered commands, choices and edits on the same game and data revision. The match events, awards, scores, calendar and cursor should agree. Changing a decision or the order of simulation can legitimately diverge. The feature replays from a saved position under user control. It does not record keystrokes or invent pre-import positions. Existing 4B match editing and advancement restrictions apply within each world.

## Storage and failure behavior

- `src/save/store.ts` uses the existing `chronicle_pitch_timelines` version 1 database and `records` store. The original `journal` and `cup/<revision>/<index>` keys stay in place. On first open a validated 4B save is indexed without rewriting its current or previous revision. Legacy local storage remains read-only.
- `national/index` contains the last explicitly opened ID and national summaries. A summary stores kind, schema, ID, display name, scenario, start and current year, seed, save time, revision, metadata generation and checkpoint descriptors. A fork keeps its parent ID, revision and descriptive label as provenance. No live parent lookup is required.
- New timelines own `national/<uuid>/journal`, `national/<uuid>/point/<uuid>`, `national/<uuid>/pins` and `cup/<uuid>/<revision>/<index>` keys. Checkpoint bodies are immutable snapshots. Reference counts protect archived editions still needed by a checkpoint within that timeline. Rolling save pruning and point removal release only unreferenced editions.
- A store instance is bound to one timeline. Forking reads and validates an independently decoded snapshot and writes its own archived editions. This deliberately uses more space than sharing blobs across owners. A long archive can take time and storage to copy. It also permits deleting a parent without changing the child's storage. The library reads summaries first and only opens a full second world on demand.
- The write transaction checks the expected revision, verifies written match records and commits the journal, pins and index together. Metadata actions also compare a generation. Concurrent edits to the same revision, deleted sources, duplicate names and stale checkpoint actions fail closed. Each tab keeps its own open ID. Switching in another tab does not redirect a pending autosave.
- Session adoption happens after persistence. A failed switch, import or fork keeps the working state. Old render callbacks cannot update a newly selected store. Switching clears open match, map, modal and ballot state. Comparison reads use a separate archive cache. Recovery can open a healthy sibling if a stored archive is unreadable.
- A pre-5A browser tab cannot maintain the new index or checkpoint references. Close older builds before editing these saves. Keep a JSON backup before downgrading. Appearance preferences remain browser-wide.

## Comparison evidence

`src/engine/alternateHistory.ts` derives results from the current saved evidence, avoiding a second mutable statistics ledger.

- Match editions by competition and year or explicit edition ID, including the two 1959 South American championships. Custom templates use their saved identity and year. Repeated keys receive an occurrence suffix. The most recent representation of the same tournament ID wins when a campaign moves between lists.
- Fixture comparisons use stage, sides in home and away order, leg and occurrence. After a redraw, a reused fixture ID cannot attach the wrong score to a team. Scores with no counterpart remain one-sided. Recorded qualifying samples also identify the first historical difference by zone where reference evidence exists.
- Qualification comparisons use the finals field and recorded route, where available. Pending qualification has no final field. Historical comparisons use the bundled title and runner-up lists and recorded finals draws. A draw can include a team that later withdrew. Missing results and unsupported editions remain visibly unavailable. This is not a new external historical database.
- Active Elo ordering follows the World Rankings Elo and prestige sort. Trophy counts use the saved national cabinet, including inherited titles. Performance includes recorded qualifying and finals matches, parked and abandoned campaigns and awarded results. Walkovers without a played score and duplicate shared fixtures are excluded. A shootout after a level score counts as a draw.
- Player identity uses association and player ID. Name-only records resolve against a unique known ID for the association across both inputs. Ambiguous names stay separate from identified players. Lineups supply appearances and minutes. Events supply goals excluding own goals, assists, bookings and dismissals. Match awards, shared Golden Boots and Golden Balls come from the recorded reports. Winners require a recorded finals appearance for the champion. Missing lineups can understate totals. No fictional appearances are added.

## Integration with codex/club-integration

Reviewed the C1 contract, save implementation and integration handoff at `c25616d`. Both branches share `a63ce7f`.

| Area | Integration guidance |
| --- | --- |
| Identity and saves | Keep C1's `kind: 'club'`, snapshot, database version, seed, ID and revision rules. National summaries use `kind: 'national'` and schema 1. Keep the C1 `chronicle_pitch_clubs` database and its import validation separate. A future combined picker must route by kind and ID before loading the corresponding payload. |
| Launch page | C1 mounts ClubApp from StartPage. Stage 5A passes controls through the existing save-button slot. Verify narrow headers, focus and both launch paths together. Switching a club must not change the national resume pointer. |
| Engine | C2 changes goal sampling in the simulator. Stage 5A calls the existing public national APIs and does not touch the club adapter. Verify replay with the combined engine revision before assuming identical sequences between builds. |
| Scripts | Both branches extend `package.json`. Retain the club preparation and test scripts alongside both national timeline scripts. No new runtime dependencies are required. |
| Data | Keep the private C0 packs outside this branch. Historical national comparisons read only national draw and title records. |

The integrated club build was not merged or run in this worktree. After integration, test a national fork and a C1 branch in the same browser, switch and edit each, restart, and verify that each mode resumes its own last selection and seed.

## Verification

Use the locked dependencies. Run `npm run test:timelines`, `npm run test:engine`, `npm run replay`, `npm run test:editions` and `npm run build`. Run `npm run test:timelines:browser` against the production build with Playwright Core installed or set `PLAYWRIGHT_MODULE` and `CHROME_BIN` as in `scripts/saveBrowser.mjs`. The browser suite uses an isolated profile and local preview. Optional `QA_DIR` captures desktop and narrow screenshots.

The timeline tests exercise seven seeded historical tournament paths, reordered unrelated commands, JSON replay, edits, legacy streams, player identity, missing evidence, awards, archive deduplication, branching, switching, deletion confirmation, stale tabs, interrupted storage, archive pinning, corrupt archive recovery and deterministic season replay. The existing browser suites cover rollback, mobile saves, keyboard controls, playback and paused fast-forward.
