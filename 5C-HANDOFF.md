# Stage 5C — Competition Workshop

## Integrated candidate

The local branch `codex/c07-stage-5c-integration` in `work/c07-stage-5c` combines `adfef91` (C0.7 integration with the C0.9 database) and `db5fe72` (Stage 5C). The original Stage 5C branch started at `0939534`. No official domestic or UEFA definitions, match engine code or club save schemas changed in this integration.

- **Rules and dates.** The Workshop uses `leagueRulesFor` with the source season, domestic version and edition overrides. A club draft starts on the timeline’s live date, which can differ from the database snapshot. Selecting a shared calendar also selects and validates its national world. Workshop reports link to the shared save without advancing the calendar or writing back results, ratings or player condition.
- **Format corrections.** Both dated CZE.1 copies use two legs in each placement semifinal and final, for six placement fixtures per edition. ENG.5 and SWE.1 follow the engine’s default goal difference and goals scored tiebreakers. These changes affect fresh copies. Existing archived editions replay their own saved stages and ranking order.
- **Release boundaries.** The integration branch’s Vite configuration and private scripts remain in place. The default build uses the public allowlist. The private build includes only the active release under `clubs/` with its nested legacy data. Keep the prepared inputs, private build and local browser profiles out of Git.

### National template copying after the 685ff7a audit

The repair builds on `d00a715` and retains its calendar fix. Open **Competition Workshop → Library → Copy a format** on a national timeline. The three 2026 audit cases now produce the following drafts and results.

| Source | Workshop structure | Fixtures |
| --- | --- | --- |
| QA 8 · Spain | One group of eight plays 28 games. Ranks 3–4 play for bronze and ranks 1–2 play for the only title. | 30 |
| QA 32 · Spain | Each team plays six league games. The top 16 advance directly to the knockout, which includes a third-place game. | 96 + 16 = 112 |
| QA 16 · Anguilla | Anguilla retains its place as host and entrant. The single-leg knockout includes a third-place game. | 16 |

`presets.ts` reserves eligible manual hosts on central grounds before filling the remaining places by Elo. Custom copies use the source's first year, start on 1 June and preserve its cycle and ratings setting. Quick finals use the draft start year. Both use the national builder's active status, suspension dates, historical ban setting, year-specific confederation and applicable team list. An ineligible host or insufficient field produces an error and leaves the current draft intact. Manual team selection remains available for alternate histories.

Copies cover the finals. The Library explains that Workshop dates and draws replace official scheduling and that qualifiers, regional quotas, host voting and protected pairings are omitted. The league phase uses the national target and cutoff. A source draw that lost entire rounds to pairing restrictions may therefore have fewer fixtures. Existing templates, archived editions and source saves require no migration.

- `npm run test:5c` runs `scripts/stage5cNational.mjs`. It creates and validates the three sources, plays each through the national engine and checks participants, paths, trophies, JSON round trips, deterministic replay and unchanged source state. It also compares opening and knockout counts against played national tournaments for 42 format and size combinations from 4 to 128 teams.
- Eligibility checks cover Russia in the 2026 fields of 32 and 96, suspension expiry and override, Australia's 2005–06 confederation change, explicit team lists, inactive teams, Great Britain, co-hosts, ineligible hosts and insufficient entrants.
- After `npm run build`, `npm run test:5c:public` imports the generated national timeline in Chrome at 320 and 1280 CSS pixels. Each case passes preview, export, import into a fresh draft, simulation and replay without requesting club data.

### Regression results

| Area | Verified result |
| --- | --- |
| Workshop | 4,000 seeded templates, 663,741 matches, seven baseline digests, 683 league-phase schedules and 127 playoff sizes passed. |
| All club copies | 245 January and 188 July packs produced 101,491 matches. All 433 packs passed complete import and archived replay in every direction between `db5fe72`, `adfef91` and this build. |
| Shared calendars | At 320 and 1280 CSS pixels, a 2027 English league copy previewed 380 fixtures. Adding France and running a mixed knockout left both club stores unchanged. Switching sources after reload restored the correct national year. The 70-competition test advanced all three UEFA paths and reopened in April. |
| National teams and squads | Engine (including saved tournaments during year advance), editions, replay, national timeline, mobile save and 5B management suites passed. The edition integrity run completed 273 editions with zero failures. |
| Clubs and legacy saves | C4, C4.5, foundation, integration, expansion and both long suites passed through their respective horizons, including 2036. Both snapshots passed migration for every original release from C0.2 through C0.7. Five archived engine builds matched their resumed states through June 2029. |
| Release and browser | Both production builds, C5A release checks, nine pinned determinism cases, performance and browser suites passed. The full save, accessibility, edition, laws, playback and table tests also passed. Chrome coverage spanned 320–1440 CSS pixels across suites. The public build had zero club files. All 11,660 private files matched the prepared C0.9 tree byte for byte. |

Vite still warns about large chunks, including workers and national reference data. The release budget checks passed. The private build loads the Workshop editor separately at 21.89 kB gzip. Browser tests used headless Chrome with emulated mobile viewports. Physical-device and other-browser coverage remains open.

### Reproduction

Use locked dependencies and the prepared private C0.9 tree with C0.2–C0.7 legacy inputs. See the C0.9 section of [the integration QA notes](C07-INTEGRATION-QA.md). This run used a local copy of the prepared assets and dependencies. Set `PLAYWRIGHT_MODULE` and `CHROME_BIN` if Playwright and Chrome are outside the project. Run previews on loopback. Keep the historical Git objects `b913b2d`, `034aaf8`, `db5fe72` and `adfef91` available for the metadata suite. It extracts temporary source trees and cleans them up on exit.

```sh
npm run build
npm run test:c5a:release
npm run test:5c:public
npm run build:private
npm run test:5c
npm run test:5c:metadata -- --catalogue
npm run test:5c:metadata -- --browser
npm run test:5c:compat
npm run test:5c:browser
npm run test:combined
npm run test:combined:browser
npm run test:combined:browser -- --full-scope
```

`test:5c:compat` now runs the integrated engine and private build directly. Use `-- --engine-only` to skip the browser. The previous external-engine argument is no longer needed. The metadata suite also advances a real C4 source through June 2027 and compares the whole state with the original engine.

Run the remaining npm suites with `npm run` followed by the script name.

- National and management coverage includes `test:engine`, `test:editions`, `replay`, `test:timelines`, `test:timelines:browser`, `test:5b`, `test:5b:browser`, `test:mobile` and `test:performance`.
- Club coverage includes `test:clubs`, `test:clubs:c4`, `test:clubs:c45`, `test:clubs:expansion`, `test:clubs:long`, `test:clubs:catalogue-long` and `test:clubs:browser`.
- C5A coverage includes `test:c5a:browser`, `test:c5a:determinism` and `test:c5a:legacy`. The last accepts five source roots in order. This run used temporary archives of `55572aa`, `49d5727`, `7d76f57`, `0939534` and `352a5bf` with the locked dependencies available.
- For additional production browser coverage, run `node scripts/<name>Browser.mjs` with `save`, `access`, `edition`, `laws`, `playback` and `tables`.
- Run `node scripts/clubMigration.mjs <prepared-release-directory>` once per original release, with the directory named `c0-2` through `c0-7`. Use the full original catalogues for this comparison. The compact C0.2–C0.6 runtime directories omit `index.json` and cannot serve as the reference inputs.

## C0.7 copy metadata compatibility

The Workshop reads both existing template v1 representations. Fresh club copies, downloaded JSON, saved drafts and newly archived editions use the C0.7 `copiedFrom` representation. Templates without copy metadata stay unchanged. The IndexedDB database `chronicle-pitch-workshop` stays at version 1. No bulk migration, new store, engine change or club save update is required.

### Migration handoff for the integration owner

| Stage 5C at `b913b2d` | C0.7 at `034aaf8` | Conversion on a new write |
| --- | --- | --- |
| `clubCopy.version` | `copiedFrom.version` | Preserve the exact engine identifier. A friendly version label is for display only. |
| `clubCopy.code` and `clubCopy.season` | `copiedFrom.name` | Keep both values in the display name, for example `GIB.1 · 2026-27`. The code cannot contain the separator. C0.7 does not store separate code and season fields. A title alone cannot recover either value reliably. |
| `clubCopy.omitted` | `copiedFrom.omissions` | Expand each known ID to its full English label in source order. Keep the original archive’s identifiers intact. Free text has no general inverse mapping. |
| Existing C0.7 name, version and omission text | Same fields | Preserve the original strings, punctuation, Unicode, order and repeated entries. Never discard an unknown description, infer an ID from a partial match or split descriptions on commas. |

Read and validate the original template before conversion. Reject dual metadata objects, unknown fields, invalid types, duplicate JSON property names and sizes above 64 KiB. Expanding labels can push a valid legacy draft above 64 KiB. In that case the Workshop explains the limit and leaves the original intact. Reading the old edition still works.

**Replay policy.** Leave `templates`, `history` and `seasons` untouched on read. Use `copyDetails` for display only. Replay with the archived template, including its original property order, and its archived initial context. Compare the complete serialized season including the template. Do not normalize the stored edition, discard metadata during comparison, look up live teams or recompute its qualification paths from current official rules. Conversion applies only to a new write via `sharedTemplate`. A saved edit updates the chosen draft through the existing revision check. The original archived season stays unchanged.

**Compatibility boundary.** The unmodified C0.7 reader still rejects raw `clubCopy` records. Use the patched Workshop to re-export a legacy template before importing it there. For a legacy archive that must remain accessible on both versions, keep its original record and use a separately verified compatible copy. The original `b913b2d` binary cannot open `copiedFrom` records. Metadata compatibility does not make newer club timeline or player databases loadable by an older club engine.

### Reproducible acceptance records

The tests create records from each producer’s July 2026 Gibraltar pack with eleven clubs and seed 45. The browser seeds the first two templates and their archived editions in a clean profile. The engine tests also cover both parents and this build. These checks use the real copy builders, validators and simulators.

| Template and archive ID | Producer | Metadata | Expected matches |
| --- | --- | --- | ---: |
| `Gibraltar 5C` | `b913b2d`, C0.5 and C4 | `clubCopy` | 125 (110 regular and 15 championship) |
| `Gibraltar C07` | `034aaf8`, C0.7 and C4.5.3 | `copiedFrom` | 135 (110 regular, 15 championship and 10 lower pool) |
| `Gibraltar patched` | `db5fe72`, C0.5 and C4 | `copiedFrom` | 125 |
| `Gibraltar integration` | `adfef91`, C0.9 and C4.5.3 | `copiedFrom` | 135 |
| `Gibraltar current` | Integrated build, C0.9 and C4.5.3 | `copiedFrom` | 135 |

1. Read each original template, open each archived edition and replay before selecting a source save. Require exact season equality. Reopen the library after reload.
2. Download each template, import the download into the pinned C0.7 reader and verify its disclosures. Import both original files into the patched reader, then simulate and save new records. Require the C0.7 runtime to replay both newly saved editions exactly.
3. Compare both original template records, history summaries and complete seasons with their pre-test copies. Compare the entire club `list` and `timelines` stores, including both source saves. All must remain identical.

### Copy behavior

Choose the club timeline and open **Library → Copy a format**. The editor reads the current edition’s season and the running save’s domestic rules. A preview without a simulation uses the installed engine. C2 omits the domestic catalogue, C3B uses version 1, C4 uses 2 and C4.5 uses 3, 4 or 5. C4 explicitly disables the new catalogue switch under C4.5. The adapter reads supported league, ranking and edition overrides into detached values. It never writes the club database. The competition view also keeps records-only entries such as LTU.4 and LVA.4.central from offering **Next season** in a C4 save under C4.5.

**What survives a copy.** An accessible notice identifies the competition, season, source version and omitted rules. It stays with the draft, exported template, saved template and archived report. Selecting another timeline preserves edits and warns when its engine version differs. Copy again to adopt that timeline’s format. The notice describes the original adaptation. Later manual edits can change the format. Generic competition copies remain approximations. Split tables carry points and start fresh match statistics. Special final pools, nonstandard ranking rules and external qualification are outside the copied format.

### Acceptance results

With the 1 July 2026 C0.9 packs, seed 45 and identical participants, both the preview and played editions produced the following results.

| Gibraltar National League, GIB.1 | C4 | C4.5.1, C4.5.2 and C4.5.3 |
| --- | ---: | ---: |
| Clubs | 11 | 11 |
| Double round robin | 110 | 110 |
| Championship pool, places 1–6 | 15 | 15 |
| Lower pool, places 7–11 | 0 | 10 |
| Total fixtures | 125 | 135 |

- Both formats passed full points carry, correct pool membership, one championship trophy, JSON round-trip and deterministic replay. The C4.5 copy explicitly omits European qualification playoffs and Rock Cup dependencies. LTU.4 identifies omitted head-to-head wins and disciplinary tiebreakers. Invalid version IDs, omission codes, duplicates, extra fields and unsafe identifiers are rejected.
- A JSON-restored C4 save advanced under C4.5 matched the original C4 engine’s entire serialized state through 29 June 2027. Separate tests exercised per-edition points and tiebreaker overrides without mutating their source.
- Chrome at 320, 390 and 1280 CSS pixels loaded private July data, alternated between source versions, saved and reopened drafts, exported and imported JSON, simulated, replayed, reloaded and resumed the original timelines. Both complete `chronicle_pitch_clubs` stores (`list` and `timelines`) matched the initial snapshots. Tests use new isolated browser contexts.

## Using the workshop

Open **Competition Workshop** on the launch page, in the national sidebar or beside **Club timelines** in an open club save. The launch page uses the current national save when available and otherwise builds a seeded 2026 world. To use clubs, create a club timeline first. Choose it in the editor, then add participants from its loaded packs. National and club selections can share a field.

1. **Guided** offers seven layouts. Choose groups and knockouts, a cup, a league, a league phase with playoffs, a league split, two divisions or qualification with a second chance. Changing the field in Guided recalculates standard paths. Use Advanced to keep an exact structure or assign direct entries. Undo retains the last 30 edits, including replaced drafts.
2. In **Teams**, filter by source, association or name. Fill by rating, add individual teams, reorder the list for manual draws or assign explicit seed positions. Advanced mode exposes entry stages, pots and region overrides. Fill pots by Elo for a directly entered stage and adjust individual assignments. A star identifies an active managed plan.
3. In **Format**, select a stage card to change its rules. Advanced mode adds independent or connected stages, scheduling order, direct entrants, qualification paths and promotion links. Arrows trace qualification. Start offsets are relative to the competition opening day.
4. In **Rules**, set the dates, frequency, central venues and hosts, points, tiebreakers and seed. Expand **Preview fixtures** for known dates, venues and opponents. The estimated range includes possible replays. Check the calendar warnings before playing. **Simulate** commits an entire edition. Choose a stage in Results to inspect tables, incoming and outgoing qualification, scores, deciders and available team sheets. Filter fixtures by team. Player statistics cover tracked matches only.
5. **Library** stores editable templates, edition reports and workshop trophy totals. Filter by source timeline. Replay verifies the archived inputs and results. A recurring edition can advance with its new Elo, player condition and division membership. Each advancement saves a separate edition. The original definition remains reusable. **Workshop editions & trophies** also opens read-only reports from **Chronicle & Trophies** and the club **History** tab.
6. **Duplicate** saves a new template. **Copy** opens a detached draft. Use **New template** to leave a saved template and start again. On small screens, new, duplicate and JSON actions are under **Template tools**. Save edits before leaving. JSON exchanges only the definition. Import requires the referenced teams to be available in the selected world and club save.

For a 25-team finals example, replace the field with 25 participants and apply **Groups & knockout**. Six groups have sizes 5, 4, 4, 4, 4 and 4. Ranks 1–2 send twelve teams. A second path with first and last rank 3, skip 0 and take 4 fills the round of 16. An independent consolation bracket could use rank 3, skip 4 and take 0 for the remaining two.

## QA audit against the original objectives

The audit baseline is local commit `11d4f1c`. This pass keeps the competition editor and its data independent of official save formats.

| Objectives | Findings and changes |
| --- | --- |
| 1–2 · Templates and team sources | Changing the active club save could leave a stale source filter. The picker now resets for a different timeline, explains empty results and removes stale draw references with departing teams. Mixed fields use both source snapshots. |
| 3–4 · Formats and sizes | Odd league phases and odd playoff fields were always rejected. Schedules now support every feasible parity within the fixture budget. Guided leagues above 64 entrants default to one meeting. Roster changes in standard guided layouts resize the paths, divisions and group counts. |
| 5–6 · Draws and ties | A shared manual order could not express different draws at each stage. Added stage overrides, pair exclusions, pot filling and seeding by qualification order. A bye could send the top two seeds into an immediate meeting. New seeded cups can reseed survivors after each round. Existing two-leg, replay, bronze, extra-time and penalty behavior is retained. |
| 7–8 · Rankings and advancement | Previously every path drew from a cross-group pool. Paths can now select a particular group. Overlapping group-specific and cross-group selections for one rank are rejected. Results show who qualified and where they went. |
| 9–10 · Movement, calendar and venues | Independent divisions previously conflicted even with different grounds. Explicit starts may overlap where dependencies and venue bookings permit. Division presets run concurrently. Date checks use round-specific match counts. Preview and play share the same schedule code. |
| 11 · Guided and visual editing | Connecting a stage previously proposed duplicate finishing places. The suggested path now starts after ranks already allocated. Added contextual control labels, keyboard-scrollable result tables, a recoverable draft history and per-team fixture filters. |
| 12 · Format copying | A copied league phase could pair two direct qualifiers against each other. The playoff and round of 16 now seed by qualification path. Copy tests cover both local club catalogue dates and archived national finals. |
| 13–14 · Storage and validation | The parser previously accepted duplicate JSON names and a stale tab could overwrite or recreate a template. File imports reject malformed UTF-8 and duplicate names including escaped aliases. IndexedDB checks the saved timestamp atomically on edit and deletion. Reopen Library to refresh or duplicate a conflicted draft. Conditional draw restrictions are checked against the actual seeded qualifiers on a detached snapshot. |
| 15 · Timeline integration | Previously the reports were visible only in the workshop. Both timeline histories now open linked results on demand. Managed matches also expose 5B player totals. Workshop trophies and ratings stay separate from official totals. |

## Integration

- `src/workshop/Entry.tsx` uses the existing deferred view. Application hooks are limited to navigation, timeline props and lazy history disclosures. CSS lives under `.cw`. The national builder and Workshop share the pure eligibility and league target helpers in `simulator.ts` and `fixedLeague.ts`. Match simulation, official domestic and UEFA rules and both save schemas are unchanged.
- `sources.ts` reads active national identities, including alternate histories, and current club editions or preview packs. It snapshots ratings, enabled plans, relevant rosters and player form. Club strength uses observed Elo, the available estimate or a 1450 fallback. Source timelines are read-only. The shared club match interface supplies consistent rules for mixed fields, national teams and clubs.
- `copies.ts` reads public engine exports for supported league details. Standard national group finals, straight knockouts and single tables can use archived participants when available. Custom national finals use the host and eligibility rules described above. Competition copies adapt supported structure only. They omit official exceptions, historical results, official access lists, protected draws and disciplinary rules. Domestic cups use a generic bracket. League copies support one or two meetings, matching ranking criteria and compatible sequential splits. A 36-team European copy uses a league phase, knockout playoff, two-leg rounds and neutral final.
- `plan.ts` checks the graph in dependency order, field sizes, occupied finishing places, group and tie capacity, draw feasibility, date windows, venue availability, repeat overlap and division links. Manual order fills groups cyclically or pairs consecutive teams with byes last. Seeded opening ties protect high seeds and award them byes. Entry-path seeding puts direct entrants first and then follows the incoming paths in list order. Pots permit one team from each pot per group or opening tie. Separate regions is a hard constraint. Regional draws cluster teams by association or region. Backtracking stops after 40,000 search nodes and reports the limit. For restricted downstream draws the editor runs a detached deterministic projection after static validation and reuses it on Simulate. Updating the seed or roster recalculates the projection. A failed edition cannot commit partial results.
- `simulate.ts` reuses `roundRobin`, `leaguePhase`, `standings`, `playMatch`, deterministic keyed random streams and 5B workload operations. Each match has an independent key. Away goals use a deterministic regulation probe of the return leg before extra time. Replays reverse the venue once and then apply the chosen deciders. With penalties disabled, remaining ties use higher pre-match Elo and then the home side. Shootouts do not count as goals. Optional local Elo uses K=24 and the match result before penalties. The next edition increments the seed by one.
- `library.ts` uses a separate IndexedDB database, `chronicle-pitch-workshop` version 1. Templates, history summaries and full editions are separate stores. Reports and their summary commit together. Each archived edition includes the template, input snapshot, stage outputs, movements and final context. It can replay after a page reload without fetching the original roster. A storage failure leaves the simulated report available in memory with a warning. Official timeline backups exclude this database.

## Template schema v1

The exact type and closed runtime schema live in `src/workshop/schema.ts`. Export a guided template for a working example. The original v1 fields are required, including inactive options. Optional extensions are listed below. Imported files must be UTF-8 JSON up to 65,536 bytes. Unknown properties, unsafe or missing IDs, duplicate entries, invalid types, unsupported versions, invalid dates, out-of-range values and invalid plans are rejected before replacing the draft. No ratings, executable rules, player data, fixtures or result state are imported.

| Field | Meaning |
| --- | --- |
| `version`, `name`, `seed` | Integer 1, display name up to 80 characters and unsigned 32-bit seed |
| `start`, `interval`, `frequency` | ISO date in 1800–9899, 1–30 days per round and 0–10 years between starts. Zero years means one edition |
| `teams` | Ordered array of 2–128 objects with `id` (n: or c: plus source ID), `entry` stage ID, `pot` 1–128 and `region` override or empty string |
| `neutral`, `hosts`, `venues` | Central-ground flag, participating host IDs and up to 64 distinct ground names. Empty venues allocate automatic grounds |
| `points`, `order`, `rated` | Win, draw and loss integers from −10 to 20, ordered criteria from the schema and workshop Elo switch |
| `stages` | 1–12 unique stages with `id`, `name`, `kind` (groups, league, phase, cup, playoff), `paths`, `groups`, `games`, `legs`, `draw`, `separate`, `neutral`, `trophy`, `awayGoals`, `third`, `replay`, `extra`, `penalties`, `carry` and `offset` |
| `paths` | Up to 24 incoming paths per stage with `from`, inclusive one-based `rank` and `through`, then `skip` and `take`. Zero take selects all remaining places |
| `swaps` | Up to 11 links with `upper`, `lower` and `count` for exchanges between directly entered round robins |

The following extensions preserve reads of original v1 templates and archives. Older workshop builds with a closed schema will reject definitions containing the new fields.

- Optional `clubCopy` holds `code`, `season`, `version` and `omitted`. Version IDs are limited to the supported C2, C3B, C4 and C4.5 engine revisions in `copyVersions`. The nonempty omission list accepts unique keys from `omissions`. This metadata is descriptive only. It cannot select an engine, load a save or supply executable rules. Add new supported version IDs and acceptance cases together.
- Optional `copiedFrom` contains exactly `name` (1–120 characters), `version` (1–32 characters) and `omissions` (1–16 plain text entries, each 1–400 characters). The version string is descriptive and does not select a rules engine. A template can contain either copy object or neither. New writes use this representation.
- A path may provide `group`, a one-based source group. Omit it to compare all groups. Use one selection method per source rank. With a specific group, the rank range, skip and take refer to places within that group.
- A stage may provide `positions`, an ordered subset of participant IDs used for manual or ranked draws. Remaining teams follow the main participant order. The optional `avoid` array accepts up to 128 unique pairs of distinct participant IDs. Restrictions apply when both teams enter the opening draw.
- The `qualified` draw option seeds by entry path. The optional boolean `reseed` orders remaining teams by initial seed before each new seeded cup round. Omission retains the original bracket behavior and replay stream.

Equal ranks across groups use points and comparable criteria per game, then seeded lots. Head-to-head criteria only apply within a table. A single playoff round lists winners and byes before losers, each in draw order. Cup places use the final and optional bronze result, then elimination round and Elo within the same eliminated cohort. A split carries all points, half rounded down or none. New pool match totals start at zero.

## Limits and follow-up

- Maximum 4,096 fixtures per edition including possible replays. Groups need at least two teams. A league phase needs fewer games than teams and an even product of games and field size. An odd field uses balanced distance classes on a rotating circle. An odd playoff awards one bye. Cup brackets accept every count from 2 to 128. Draw protections apply to the opening draw. Pot numbers and region overrides are shared. Stage-specific manual orders are optional.
- Automatic stages follow the latest reserved window. Explicit offsets may overlap unrelated stages. The preview reserves every possible replay. A named venue hosts at most one match per day. Staggered starts use days within the round interval. Advisories compare confirmed pairings with dated pending fixtures in loaded source competitions. Unresolved draws, future winners and unrelated calendars are excluded. These warnings do not block play. February 29 repeats fall on February 28 in non-leap years.
- Simulations are synchronous, full-edition runs. Repeat play is user-triggered. No in-progress fixture editing or automatic injection into official calendars. Results, title counts, player loads and Elo stay in the workshop. Imported templates resolve current source data. Use the archived edition for exact replay on the same engine version.
- Managed matches use the shared modern player adapter and its generated cover for unmanaged opponents. Historical national match laws, career aging, transfers, injuries in unrelated competitions and future political events are not re-simulated. Mixed Elo scales are approximate. Squad evidence stays in local saves.
- The workshop database is per browser and origin. Conflicting writes are rejected. There is no automatic merging or cross-device sync. Only saved drafts survive closing the editor. Mobile testing used Chromium emulation. Physical devices and screen readers remain unverified.

## Earlier verification at 78a4646

Used the locked dependencies and the verified checkout’s ignored C0.5 assets locally. See `C05-C4-5B-QA.md` to prepare them. Browser scripts use a loopback production preview and the existing `PLAYWRIGHT_MODULE` and `CHROME_BIN` variables. Loopback and Chrome required execution outside the default sandbox.

- `npm run build` passed TypeScript and Vite. The existing large-chunk warning remains.
- `npm run test:5c` generated 4,000 seeded valid templates across seven layouts. All 663,741 first-pass fixtures replayed identically after JSON decoding. Counts include 966 away-goals decisions, 2,721 shootouts, 3,443 replays and 3,116 extra-time matches. Additional checks cover every cup size, invalid input, overlapping paths, uneven groups, pots, regional separation, venues, split carry, movement, a leap-day repeat, mixed managed squads and unchanged source state. Copied editions produced 64 matches for the 2022 national finals, 189 and 153 for two European formats, 380 for England and 192 for the Austrian split.
- Compared complete serialized editions for all seven 16-team layouts against digests captured independently from `11d4f1c`. All matched. Additional checks exercised 683 balanced league-phase schedules, every playoff count from 2 through 128, first-round pairings against actual match dates and a seeded seven-team bye. The copy sweep exercised 433 local club packs and 101,475 fixtures. These tests check runnable adaptations and participant flow. They do not establish official rule equivalence.
- `npm run test:5c:browser` covered 320, 390 and 1280 CSS pixels, lazy loading, touch and keyboard input, overflow, validation, graph editing, download and import, duplication, IndexedDB reload, deterministic replay, promotion, mixed participation and entry from a live national timeline, linked history reports, a two-tab edit conflict, per-stage ordering, protected pairs, automatic pots, invalid UTF-8 and undo.
- Existing npm suites passed locally — `test:clubs`, `test:clubs:c4`, `test:clubs:expansion`, `test:clubs:long`, `test:clubs:catalogue-long`, `test:5b`, `test:engine`, `test:timelines`, `test:editions` and `replay`. The mobile smoke test passed separately.
- All eleven production-preview scripts passed. Run `node scripts/<name>Browser.mjs` for each of `stage5c`, `club`, `stage5b`, `timelines`, `save`, `access`, `edition`, `laws`, `playback`, `tables` and `performance`. The full save test restored 36 editions and checked navigation and playback at 320, 390, 768 and 1440 px. The performance check measured one startup script at 1,097,641 gzip bytes, verified offline backup access and retried a failed lazy view. The workshop editor chunk is separate at 22.42 kB gzip on this build.
