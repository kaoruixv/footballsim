# Stage 5C · Competition Workshop

Local branch `codex/stage-5c` starts at `0939534b08e862e163a643be6670243c41b43665` on `codex/club-c05-c4-5b-verified`. The new worktree is `work/stage-5c`. Keep the local C0.5 packs, badges and production build private. No release or deployment is part of this stage.

## Using the workshop

Open **Competition Workshop** on the launch page, in the national sidebar or beside **Club timelines** in an open club save. The launch page uses the current national save when available and otherwise builds a seeded 2026 world. To use clubs, create a club timeline first. Choose it in the editor, then add participants from its loaded packs. National and club selections can share a field.

1. **Guided** offers seven layouts. Choose groups and knockouts, a cup, a league, a league phase with playoffs, a league split, two divisions or qualification with a second chance. Reapply a layout after changing field size to recalculate paths. Undo retains up to 30 draft edits.
2. In **Teams**, filter by source, association or name. Fill by rating, add individual teams, reorder the list for manual draws or assign explicit seed positions. Advanced mode exposes entry stages, pots and region overrides. A star identifies an active managed plan.
3. In **Format**, select a stage card to change its rules. Advanced mode adds independent or connected stages, scheduling order, direct entrants, qualification paths and promotion links. Arrows trace qualification. Start offsets are relative to the competition opening day.
4. In **Rules**, set the dates, frequency, central venues and hosts, points, tiebreakers and seed. Check the fixture estimate and any validation message before playing. **Simulate** commits an entire edition. Choose a stage in Results to inspect tables, qualification, scores, deciders and available team sheets.
5. **Library** stores editable templates, edition reports and workshop trophy totals. Filter by source timeline. Replay verifies the archived inputs and results. A recurring edition can advance with its new Elo, player condition and division membership. Each advancement saves a separate edition. The original definition remains reusable.
6. **Duplicate** saves a new template. **Copy** opens a detached draft. On small screens, duplicate and JSON actions are under **Template tools**. Save edits before leaving. JSON exchanges only the definition. Import requires the referenced teams to be available in the selected world and club save.

For a 25-team finals example, replace the field with 25 participants and apply **Groups & knockout**. Six groups have sizes 5, 4, 4, 4, 4 and 4. Ranks 1–2 send twelve teams. A second path with first and last rank 3, skip 0 and take 4 fills the round of 16. An independent consolation bracket could use rank 3, skip 4 and take 0 for the remaining two.

## Integration

- `src/workshop/Entry.tsx` uses the existing deferred view. Only navigation and timeline props changed outside the workshop. CSS lives under `.cw`. The engine, official domestic and UEFA rule definitions, national save schema and club save schema are unchanged.
- `sources.ts` reads active national identities, including alternate histories, and current club editions or preview packs. It snapshots ratings, enabled plans, relevant rosters and player form. Club strength uses observed Elo, the available estimate or a 1450 fallback. Source timelines are read-only. The shared club match interface supplies consistent rules for mixed fields, national teams and clubs.
- `copies.ts` reads public engine exports for supported league details. Standard national group finals, straight knockouts and single tables can use archived participants when available. Legacy custom finals use eligible teams sorted by rating. Competition copies adapt supported structure only. They omit official exceptions, historical results, official access lists, protected draws and disciplinary rules. Domestic cups use a generic bracket. League copies support one or two meetings, matching ranking criteria and compatible sequential splits. A 36-team European copy uses a league phase, knockout playoff, two-leg rounds and neutral final.
- `plan.ts` checks the graph in dependency order, field sizes, occupied finishing places, group and tie capacity, draw feasibility, date windows, venue availability, repeat overlap and division links. Manual order fills groups cyclically or pairs consecutive teams with byes last. Seeded opening ties protect high seeds and award them byes. Pots permit one team from each pot per group or opening tie. Separate regions is a hard constraint. Regional draws cluster teams by association or region. Backtracking stops after 40,000 search nodes and reports the limit. Constraints involving unknown qualifiers are checked for possible capacity first and checked again on the actual draw. A failed edition cannot commit partial results.
- `simulate.ts` reuses `roundRobin`, `leaguePhase`, `standings`, `playMatch`, deterministic keyed random streams and 5B workload operations. Each match has an independent key. Away goals use a deterministic regulation probe of the return leg before extra time. Replays reverse the venue once and then apply the chosen deciders. With penalties disabled, remaining ties use higher pre-match Elo and then the home side. Shootouts do not count as goals. Optional local Elo uses K=24 and the match result before penalties. The next edition increments the seed by one.
- `library.ts` uses a separate IndexedDB database, `chronicle-pitch-workshop` version 1. Templates, history summaries and full editions are separate stores. Reports and their summary commit together. Each archived edition includes the template, input snapshot, stage outputs, movements and final context. It can replay after a page reload without fetching the original roster. A storage failure leaves the simulated report available in memory with a warning. Official timeline backups exclude this database.

## Template schema v1

The exact type and closed runtime schema live in `src/workshop/schema.ts`. Export a guided template for a working example. Each field is required, including inactive options. Imported files must be JSON up to 65,536 bytes. Unknown properties, unsafe or missing IDs, duplicate entries, invalid types, unsupported versions, invalid dates, out-of-range values and invalid plans are rejected before replacing the draft. No ratings, executable rules, player data, fixtures or result state are imported.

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

Equal ranks across groups use points and comparable criteria per game, then seeded lots. Head-to-head criteria only apply within a table. A single playoff round lists winners before losers, each in draw order. Cup places use the final and optional bronze result, then elimination round and Elo within the same eliminated cohort. A split carries all points, half rounded down or none. New pool match totals start at zero.

## Limits and follow-up

- Maximum 4,096 fixtures per edition including possible replays. Groups need at least two teams. A league phase needs an even field and an even number of different opponents below field size. A single playoff round needs an even field. Cup brackets accept every count from 2 to 128. Draw protections apply to the opening draw. A manual order is shared across stages.
- Stages run sequentially, including independent divisions. The preview reserves every possible replay and the peak venue load. A named venue hosts at most one match per day. Staggered starts use days within the round interval. No conflict check against unrelated official calendars. February 29 repeats fall on February 28 in non-leap years.
- Simulations are synchronous, full-edition runs. Repeat play is user-triggered. No in-progress fixture editing or automatic injection into official calendars. Results, title counts, player loads and Elo stay in the workshop. Imported templates resolve current source data. Use the archived edition for exact replay on the same engine version.
- Managed matches use the shared modern player adapter and its generated cover for unmanaged opponents. Historical national match laws, career aging, transfers, injuries in unrelated competitions and future political events are not re-simulated. Mixed Elo scales are approximate. Squad evidence stays in local saves.
- The workshop database is per browser and origin. No automatic cross-tab conflict resolution for template edits. Mobile testing used Chromium emulation. Physical devices and screen readers remain unverified.

## Verification

Used the locked dependencies and the verified checkout’s ignored C0.5 assets locally. See `C05-C4-5B-QA.md` to prepare them. Browser scripts use a loopback production preview and the existing `PLAYWRIGHT_MODULE` and `CHROME_BIN` variables. Loopback and Chrome required execution outside the default sandbox.

- `npm run build` passed TypeScript and Vite. The existing large-chunk warning remains.
- `npm run test:5c` generated 3,000 seeded valid templates across seven layouts. All 497,499 first-pass fixtures replayed identically after JSON decoding. Counts include 712 away-goals decisions, 2,144 shootouts, 2,554 replays and 2,488 extra-time matches. Additional checks cover every cup size, invalid input, overlapping paths, uneven groups, pots, regional separation, venues, split carry, movement, a leap-day repeat, mixed managed squads and unchanged source state. Copied editions produced 64 matches for the 2022 national finals, 189 and 153 for two European formats, 380 for England and 192 for the Austrian split.
- `npm run test:5c:browser` covered 320, 390 and 1280 CSS pixels, lazy loading, touch and keyboard input, overflow, validation, graph editing, download and import, duplication, IndexedDB reload, deterministic replay, promotion, mixed participation and entry from a live national timeline.
- Existing npm suites passed locally — `test:clubs`, `test:clubs:c4`, `test:clubs:expansion`, `test:clubs:long`, `test:clubs:catalogue-long`, `test:5b`, `test:engine`, `test:timelines`, `test:editions` and `replay`. Browser regressions passed for `test:mobile`, `test:clubs:browser`, `test:5b:browser` and `test:timelines:browser`.
