# C6.3 · Background domestic seasons and qualification

Local branch `codex/club-c63` starts at C6.1–C6.2 commit `2ee13c7adf5f3cc6902febc8d07f5b0e0820fe1f`.
Implementation commit `4ff6789c04aa1b240f1ff1a46dd71f38b042b566`.

## Audit and changes

Before C6.3, the calendar already shared the same schedule, Dixon–Coles score
sampler, standings, promotion and playoff builders across both detail levels.
A background fixture skipped player preparation and match detail, but save
preparation could still download the full roster index. The existing UEFA
pathways used a completed league table when available and otherwise ranked
reserve clubs by strength. Selecting UEFA linked its three competitions but
left absent domestic leagues outside the projection.

New C0.18 games use `seasonBackground` during `prepareSimulation`. Any UEFA
selection brings in all supported league cores, qualification cups and the
three European competitions. A local-only selection adds its linked domestic
pyramid and cups. Explicit detail choices take priority. Preview remains
selection-only. The existing competition selector, Table, Matches and History
read the projected editions. Opening one costs no new simulation or download.
Requesting detailed play can load dated roster slices for the current field.
A missing squad still permits a team-level result. An entirely background game
uses an empty real-only index and requests no player files.

The saved `background-v1` policy distinguishes new projections from older
schema 1 games. Existing started saves retain their original fields and rules.
The seed, source packs, edits, explicit fixtures and Elo windows drive replay.
Only pure date arithmetic is cached. No database, national simulation,
European draw, transfer, coefficient or match engine was replaced.

## Contract for C6.4 and C6.5

Import the following from `src/engine/club`. A **source year** of 2026 covers
the 2026 calendar-year editions and the 2026–27 winter editions. Both supply
the **entry year** 2027. Only editions that have opened are available.
Use `startSimulation` or `prepareSimulation` in the saves adapter to load
dependencies before calling the synchronous engine.

| Export | Meaning |
| --- | --- |
| `completeDomesticSeason(state, year, backgroundOnly = false)` | Return the projected state for open domestic editions in that source year. Pass true to leave detailed fixtures to the user. The shared clock and continental play remain under caller control. |
| `domesticSeason(state, year)` | Read completion, pending and deferred codes, final standings, exchange movements, winners and the next entry year's qualifications. A deferred or blocked edition prevents a claim of full completion. |
| `finalStandings(state, competition, year)` | Read ranked rows only for a completed league. Otherwise returns undefined. |
| `cupWinners(state, year)` | Map completed cup codes to stable club IDs. |
| `qualifiedClubs(state, entryYear)` | Read one row per club with association, competition, entry round, stage and optional source competition. |

The equivalent worker command is `{type:'completeDomesticSeason', year:2026, backgroundOnly:true}`.
Use `change` or `changeCombined` and persist the returned timeline atomically.
Normal advance and rollover already resolve due background fixtures. Read the
queries again after each edit. If a changed draw creates new unplayed fixtures,
finish the affected season again. Returned rows are read-only views.

The `domestic` stage reports nominations from completed associations using
the existing association order, league slots, cups and European playoffs.
The FA Cup and EFL Cup have distinct English routes. A duplicate or ineligible
winner yields to the next eligible league finisher. Liechtenstein has only
a cup route. Once European editions open, `access` reports their actual entry
lists, including titleholders, rebalancing and performance places. Later
transfers do not add nominations. A source may be absent for a published
opening list or a provisional entry without a completed source edition.

## Coverage and limits

| C0.18 start | League formats / league packs | Top / lower | Unique league IDs | Direct Elo / pack estimates | Historical results checked | Background universe including UEFA |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 January | 231 / 240 | 54 / 177 | 3,563 | 1,224 / 2,339 | 11,808 | 289 |
| 1 July | 176 / 184 | 54 / 122 | 2,717 | 1,082 / 1,635 | 3,376 | 234 |

The automatic universe includes 55 qualification cups and three UEFA codes.
Russia has a domestic pyramid and remains suspended in the repository's access
model. All 53 eligible league associations plus Liechtenstein have routes.
The 9 and 8 records-only divisions in [the format matrix](C45-ACCURACY.md)
retain their source records without invented progression. July's 2,716 active
league rows in the first full cycle exclude one club with only annulled results.

The January opening winter has 91 completed leagues and 94 deferred leagues
without opening results. Its 2026 calendar-year leagues belong to the next
qualification cycle. The July opening cycle completes 170 leagues and defers
six lower divisions. By source year 2027 all 231 and 176 league tables and
55 cups per start completed. The common knockout model supplies 22 additional
association cups. Available senior clubs, byes, compressed opening dates and
draws are projections. They do not reconstruct a historical bracket. July
contains one eligible Liechtenstein club, FC Vaduz, which gets a disclosed bye
without a fictitious opponent. January has two entrants and an editable final.

For January's first 2026–27 entry list, 48 of 237 places per tested seed lack
a completed source edition. The prior summer tables are absent and Malta has
no opening scores. These places use the existing same-association strength
fallback. Every 2027–28 and 2028–29 entry in the runs below traced to a source
competition. Late shared starts keep unsourced matches unresolved. When there
is no settled European history at rollover, the two performance places use the
baseline order provisionally and the affected editions show a warning.

## Verification

Run `node scripts/clubDomestic.mjs` and `SEED=729 node scripts/clubDomestic.mjs`.
The tests start with only UEFA.cl selected. They use the real database loader
with local files replacing HTTP. Node 26.15.0 on Apple M5 Pro. Each timing is
one run in milliseconds. Finish and advance are independent branches from the
opening state. Advance runs through 30 June 2028 with half-year Elo enabled.
Replay validates the complete advanced save. Timings exclude browser rendering,
worker message transfer and IndexedDB writes.

| Start | Seed | Prepare | Finish opening source year | Advance | Replay | Simulated fixtures | UEFA entrants by year from first rollover |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| January | 19 | 227 | 251 | 5,782 | 1,993 | 144,381 | 237 / 236 / 236 |
| January | 729 | 200 | 246 | 5,437 | 1,954 | 144,378 | 237 / 237 / 237 |
| July | 19 | 311 | 432 | 3,158 | 1,282 | 98,990 | 236 / 237 |
| July | 729 | 311 | 432 | 3,169 | 1,256 | 99,027 | 237 / 237 |

Across four runs, 486,776 simulated fixtures, 1,798 completed league editions,
534 cup outcomes and 3,442 movements checked against next-season membership.
All ten projected access lists covered 54 associations, with 2,367 total club
entries, zero duplicates within a list and zero placeholders. Each completed
European competition had 36 league-phase clubs. Full edition JSON reached
59.3 MB and 40.3 MB respectively. Long histories still grow with fixtures
and replay work.

The suite checks an Andorran double, outsider cup win, league correction,
archived cup edit, a Liechtenstein final changing the actual UEFA entrant,
background-only completion in a mixed save, lazy roster upgrade, storage copy,
replay and both delayed historical cutoffs. The historical audit compares
source IDs, opponents, dates, scores and counting status.

Additional passing checks include `node scripts/clubSeason.mjs`,
`node scripts/allHistoricalClubFixtures.mjs` (433 source packs),
`node scripts/strictHistoricalFixtures.mjs`, two prior schema 1 save recoveries,
`npm run test:engine`, `npm run test:editions` (276 completed, zero failures),
`npm run build` and `npm run test:release`. Vite retains large-chunk warnings.
Headless Chrome tests use `scripts/clubBrowser.mjs` at 360 and 1280 px and
`scripts/combinedCalendarBrowser.mjs` with and without `--full-scope` at
320 and 1280 px. They cover IndexedDB recovery, linked league history,
Workshop copies, shared calendar isolation and both mobile and desktop layouts.
