# C4 · Domestic and continental competition accuracy

Local branch `codex/club-c4` starts at `83a9371` on `codex/club-c04-c3-5a`. C4 uses the existing private C0.4 release, C1 storage, C2 simulator, C3A/C3B competition packs and integrated 5A build. No raw data, player or tactical changes are required. No publication step was run.

[Regulatory evidence](C4-SOURCES.md) links individual rules to source material and records exceptions. [Competition coverage](C4-COVERAGE.md) lists each edition and upward path. Rebuild that document with `npm run clubs:coverage` against prepared C0.4 packs. The C3B matrix remains a baseline.

## Scope

| Start | Leagues with progression | Cups with progression | Of these, deferred to next edition | Historical only | Additional linked UEFA competitions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 January 2026 | 221 | 37 | 163 | 19 | 3 |
| 1 July 2026 | 171 | 36 | 21 | 13 | 3 |

Across the two starts the matrix contains 280 domestic codes. Eight previously historical-only entries became playable in January and fourteen in July. Both gain four cup options. Deferred openings preserve missing historical results. No complete rulebook is certified. Future seasons reuse the last implemented structure unless a transition is defined. They are simulation projections.

## Implemented and verified examples

- **Continental entry.** [July selectors](src/engine/club/july.ts) combine published opening ties with named later entries. The full July field has 237 distinct entrants. Tests cover Liverpool and Betis performance places, Shakhtar and Sporting titleholder vacancies, lower-division Torreense, the 1 July Czech field, and Paris first in the Champions draw. January uses its own 2025/26 results. [Generated access](src/engine/club/pathways.ts) processes league, cup, league cup and association playoff places, holder duplication, qualifier rebalancing and two performance places. Winter and annual competitions feed the following European season.
- **UEFA progression.** [Qualifying and finals](src/engine/club/europe.ts) link three competitions, preserving the two paths, byes and loser transfers. [Draws](src/engine/club/draw.ts) use seeded pairing, protected countries, pot quotas and home balance. The last 16 feed fixed halves and inherited return legs. [Scoring](src/engine/club/coefficients.ts) distinguishes club and association totals, including advancement bonuses and the five-year window. The competition view shows entrants, pots, performance associations, season totals and moved dates.
- **Domestic tables.** [Catalogue](src/engine/club/catalogue.ts), [format rules](src/engine/club/formats.ts) and [league construction](src/engine/club/domestic.ts) cover the Belgian transition from 16/17 to 18/15 with both tiers present, Austrian 2025/26 rounding and 2026/27 full carry, Romanian lower pools, different Spanish two-team and multi-team comparisons, English and Portuguese tie orders and dated adjustments. The January checks include Sheffield Wednesday −18 and Hamilton −15. July retains annulled Lithuanian games.
- **Exchange.** [Progression](src/engine/club/progression.ts) and [regional rounds](src/engine/club/regional.ts) handle the six-team Championship playoff, Italy's conditional Serie B survival tie, Dutch periods, two Spanish cross-group paths, Italian national rounds, German regional champions, Welsh runners-up and Finnish cross-group promotion. [Eligibility](src/engine/club/eligibility.ts) handles identified reserves and senior-team relegation. Unavailable destinations close the exchange. Missing peer tables suppress the shared playoff with a warning. Direct qualifying places can still move. Regional assignments prefer explicit regions, then opening groups, then available places.
- **Added leagues.** Denmark's third and fourth tiers, Finland's third tier and three fourth-tier groups, and Latvia's two third-tier zones now progress at both starts. Latvia keeps two zone tables and carries mutual results into a separate final table. July also enables second tiers in Azerbaijan, Montenegro, Cyprus, Slovenia and the Federation of Bosnia and Herzegovina, plus two Slovenian third-tier groups.
- **Cups.** [Cup templates](src/engine/club/cups.ts) support tier-based draws, entry rounds and hosting rules. England has conditional qualifying replays, European exemptions and adjusted preliminary sizes. The Italian cup has 44 entrants with a complete field. Spain delays four Supercopa entrants, Germany uses early draw pots and France reverses certain ties. [Additional cups](src/engine/club/specialCups.ts) include the English and German super cups, four-team Spanish Supercopa and Scottish League Cup. The July Scottish draw uses eight named groups, shootout bonuses and five byes, totalling 95 fixtures.
- **Calendar.** [Scheduling](src/engine/club/calendar.ts) reserves supplied fixtures first. Generated matches seek three calendar days of separation, fall back to two with a warning, and stay inside the season. Transfers share European ordering so a postponed elimination precedes the receiving fixture. [Date windows](src/engine/club/windows.ts) include 2025/26 knockout dates and 2026/27 competition windows. International breaks cover selected top-flight dates through 2028. Winter pauses are competition-specific.

## Reproduction and results

The private packs must already be available to `npm run clubs:prepare`. Use `npm ci` with the committed lockfile. No network is needed for simulations. The browser check used a local Chrome executable and the installed Playwright module via `CHROME_BIN` and `PLAYWRIGHT_MODULE`.

| Check | Result |
| --- | --- |
| `npm run test:clubs:c4` | Passed coefficient examples, transfer scoring, eight titleholder and duplicate scenarios, infeasible pot stress, published qualifying entries, inherited return rights, postponements, conditional reserve eligibility, missing groups, special cups and legacy rules. |
| `npm run test:clubs` | Passed both starts, 6,793 and 2,485 cutoff-safe results, branches, edits, detail settings, deterministic resume, background links, aggregate corrections and all 32 English division selections per start. |
| `npm run test:clubs:expansion` | Passed two seeds per start through June 2029, including partial saves and JSON validation. |
| `npm run test:clubs:catalogue-long` | Passed all four full-catalogue runs below. Checks include expected table and fixture counts, zone finals, replay triggers, cup elimination, league membership, duplicate bookings, cross-season movements, 108 distinct European league-phase clubs, country and pot limits, transfer destinations and dates. |
| `npm run test:clubs:long` | Passed five seeds per start through 30 June 2036, including 0 and 4294967295. |
| Legacy compatibility | `node scripts/clubMigration.mjs <prepared-release>` passed both starts against C0.2 and C0.3. A separate local comparison loaded the base engine at seed 45, restored 29 June 2028 snapshots on C4 and advanced both to 29 June 2029. Edition JSON matched for C2 and C3B on both dates. |
| `npm run test:engine`, `test:editions`, `test:timelines`, `replay` | Passed national regressions including 625 integrity runs, 273 completed historical editions with zero failures and 100,000 match-law samples. |
| `npm run build`, `npm run test:clubs:browser` | TypeScript and Vite passed with a large-chunk warning. Chrome passed at 360 and 1280 pixels for lazy loading, navigation, saves and isolation. |

All catalogue runs advanced through 30 June 2036. Fixture counts include historical games and scheduled fixtures in open editions. Completed archive counts exclude open editions.

| Start | Seed | Completed archives | Fixtures checked | Movements checked |
| --- | ---: | ---: | ---: | ---: |
| January | 19 | 2,660 | 680,166 | 5,907 |
| January | 729 | 2,660 | 680,199 | 5,889 |
| July | 19 | 2,079 | 528,778 | 5,358 |
| July | 729 | 2,079 | 528,828 | 5,373 |

## Integration with C0.5 and 5B

1. Keep the C0.4 release path readable. New timelines use `club-c4.1` and `options.domesticVersion = 2`. Existing `club-c3b.1` uses 1 and `club-c2.1` omits it. Saved inputs remain authoritative. Replaying older editions uses their old rules. Start a new timeline to use C4. The outer save and IndexedDB formats are unchanged.
2. Merge [UI contract](src/club/contract.ts), [bridge](src/club/bridge.ts) and [engine types](src/engine/club/types.ts) together. Preserve optional fixture `originalDate` and edition `entries`, `pots`, `performanceSpots`, `coefficients`, `finalPool` and `poolWinner`. Coefficient totals for all three competitions reside on the completed Champions edition. Reserve the generated codes `ENG.Shield`, `GER.Supercup`, `ESP.Supercup` and `SCO.LeagueCup` or replace the generators when publishing corresponding packs.
3. [Database loading](src/club/database.ts) supplements the UEFA reserve file with same-start core records when needed. Preserve stable club IDs and names, qualifying tie IDs and order, the dependency slots and the separate start dates. Recheck July selectors and ordinal bands after any pack change. A stable participant and coefficient feed would remove these selectors. Rerun the browser count checks and regenerate the matrix if C0.5 changes the catalogue.
4. The optional engine inputs `reserveParents[clubId]`, `regions[clubId]` (destination competition code) and `postponements[competition/season/matchId]` (ISO date within 14 days after the target) are serializable. There is no editor for those mappings. Existing ranking overrides accept disciplinary totals. 5B can supply them when available. Keep result keys stable and read the final fixture date for availability, rest and tactics. No new score, lineup or player interface is required.

## Remaining work

- Import annual pre-start club and association scores and discipline. Until then July seeds use relative bands, January lacks pre-league qualifying totals and association access order changes only from 2032/33. Missing divisions can produce strength-ranked substitutes and flagged placeholders. Recheck exceptional UEFA vacancies, administrative bans, political draw exclusions, city conflicts and television constraints. A logged pot change may be necessary when the initial pots cannot meet country limits.
- Finish the regional licence and reserve registry, relegation cascades without loaded feeders, later German restructuring, Dutch period replacements, Serie C cup identity and local vacancy decisions. Several lower divisions have a league table only. The matrix identifies remaining historical-only entries.
- Complete unrepresented cup qualifying fields, early regional restrictions, exact Coppa Italia bracket positions and variable Scottish invitations. Generated dates, rest windows and held-over formats beyond the researched seasons remain assumptions. The tests check consistency and selected historical cases. They cannot establish every federation's rules.
