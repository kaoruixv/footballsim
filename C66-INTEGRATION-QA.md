# C6.5–C6.6 integration QA · 25 December 2026

## Memory integration · 425a907e89ecdcb16e4fd08da248c0d5830abc15

Applied 67479be7fc9337fac3e4f4b8cdc8b6fed2c61a01 on codex/c66-memory-rc. Only club calendar and engine index code changed. Local rollback 5024601d, pre-release main 3bb4dd7f. Version remains 1.3.0. Earlier sections below retain their original revision scope.

- Local work/qa-c66-memory/status recorded 26 successful commands covering build, release, international engine, editions, historical sources, tactics, replay, legacy saves, upgrades, timelines, club UI, domestic and UEFA competition rules. Advancement checked 136,404 matches with zero errors. National matrix covered 9,379 years and 1,526,591 checks.
- National batch status verified 170/170 receipts, 5,901,153 fixtures, 1,527,864 team-only records and zero failures.
- January and July 2026 starts through July 2035 preserved 11,808 and 3,376 historical results and simulated 585,679 and 447,079 matches respectively. Observed 10 and 9 distinct association allocation patterns. Tests included manual edits, independent competitions, stale commands, movement, qualification and Elo checkpoints. See [PERFORMANCE.md](PERFORMANCE.md) for comparisons and limitations.
- Host browser-mjs8ur passed build and 11/11 suites covering club UI, club saves, both shared-calendar scopes, international, national, timelines, Workshop, worker, mobile and performance. Mobile coverage used browser emulation. Physical-device storage pressure remains untested.


## Provenance and rollback

All four inputs were clean at inspection and verified as ancestors. The branch began at C6.3. Use the common base to revert all C6 work, or the C6.3 tip to reproduce the state before merging UEFA and the GUI. Keep pre-integration saves separate because older engines do not recognize the combined policy suffix.

| Input | Commit | Evidence reviewed before merging |
| --- | --- | --- |
| Common base 1.2.1 | bdb9f5769e5fb721bfd7cfc9aff5dae3421cfe6b | Parent of architecture and GUI |
| C6.1–2 | 2ee13c7adf5f3cc6902febc8d07f5b0e0820fe1f | C6-SEASONS.md and local two-start and release logs |
| C6.3 | 8241c25568de7f301c3da54f8079756b85f45b38 | C63-DOMESTIC.md and local release and club browser logs |
| C6.4 | 6bd3453dddc4acd6d2cea4b08fefdf1f6b1e52c5 | C64-UEFA.md records standalone engine coverage only |
| GUI | 87e3670517a51cbcb04cb6b797ae65565c1f870c | CLUB-UI-REMAKE-QA.md and build, release and render logs. Browser work was outstanding at intake |

## Behavior and limitations

- +1 Season follows the selected edition to 1 July for winter leagues or 1 January for calendar-year leagues. It advances all competitions through the preceding day. Overlapping leagues stay in progress. Shared saves use the combined national calendar's existing event and year processing. Independent match, round and competition actions leave the clock alone.
- The club projection resolves domestic fixtures and movement before UEFA access. It reconciles January and July rating windows with explicit play dates. The season command rejects stale requests, missing fields, changed scores or opponents and unresolved dependencies before publishing. Existing workers and revision-checked IndexedDB transactions remain responsible for durability.
- The two policy flags coexist in the save version. Historical schema 1 saves retain their replay rules. No forced conversion or regeneration. Deferred opening competitions stay deferred. Strict delayed starts may have unknown fixtures and blocked European access. Old domestic-only policies retain provisional allocations. No historical results were invented.
- C63-DOMESTIC.md and C64-UEFA.md describe format and source limitations. The opening January cycle lacks prior tables for some places. Same-association eligible clubs may be used where source seasons are unavailable. The July Liechtenstein cup has one eligible entrant and awards a bye. Later seasons use projected rules.

## Executed checks

| Check | Result |
| --- | --- |
| scripts/clubAdvance.mjs | Both starts to 1 July 2035 with full background expansion, seed 19, one 9–2 edit, independent English completion and Conference League play. JSON storage round trip in 2027, stale retry rejection and final save replay passed. |
| scripts/clubSeason.mjs | Both boundaries, detailed and background play, 0–0 edits, playoff correction, stale actions, combined national advancement, unchanged original and deterministic retry from JSON passed. |
| scripts/clubDomestic.mjs | Cup doubles, outsiders, edits, promotion, relegation, roster upgrades, access, both late cutoffs and Workshop copy of a 380-game English league passed. Template JSON import, repeat simulation and unchanged source checked. |
| scripts/clubUefa.mjs | UCL, UEL and UECL draws, transfers, 108 unique league-phase clubs, titleholders, points, seeding, edits and replay through 2032–33. Background subset through 2028–29. |
| scripts/clubUi.mjs | Server-rendered navigation, crests, last five, match controls, new season action, score edits, replay adapter and unknown fixtures passed. |
| Historical checks | allHistoricalClubFixtures and strictHistoricalFixtures passed across 433 source packs. Both legacy club fixtures in work/c61-legacy validated and completed. |
| npm tests | engine, editions (276 complete, zero failed), tactics including 5B, timelines, national resume, national matrix and upgrade from dbb5accd passed. Matrix covered 170 timelines, 9,379 seasons and 1,526,591 checks. Workshop national copies retained 30, 112 and 16 fixtures. |
| Additional scripts | replay, verifiedFixtureCalendar, sonRegression, nationalImports (2,580), longTimeline (40 years) and advancement (1,318 runs, 136,404 matches) passed. |
| Production | npm run build and npm run test:release passed. Vite still warns about large chunks. |

The original advancement audit reported 181 failures on both C6.3 and integration. Its player total included team-only goals. The corrected assertion excludes those and own goals from individual tallies. Team goals and match totals remain checked. No national scoring rule changed. Domestic tests now check rolling rank rather than frozen Netherlands/Portugal ordering and exercise both legacy and blocked linked cutoffs. The UEFA background test enables the domestic policy for the one-club bye.

## Long simulation and performance

| Start | Packs | Historical scores | Simulated matches | Verified moves | Elo windows | Distinct allocation patterns |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| January | 289 | 11,808 | 585,679 | 3,936 | 19 | 10 |
| July | 234 | 3,376 | 447,079 | 3,290 | 18 | 9 |

Every entry list covered 54 associations, with no duplicate entrants or placeholder clubs. The test checks each movement against next-season membership and the edited score against the archive.

Three fresh Node processes per build and start. Median for the same calendar advance to 1 July 2028, followed by validation. Run scripts/clubSeasonBench.mjs with the ISO start date from each checkout's root. The comparison uses the calendar command available on both builds. It excludes browser rendering, worker transfer and IndexedDB. Runs shared the host with other tests.

| Start | C6.3 → integrated advance | Replay | Peak RSS |
| --- | ---: | ---: | ---: |
| January | 5,779 → 5,751 ms | 2,035 → 1,973 ms | 1,331 → 1,329 MiB |
| July | 3,604 → 3,518 ms | 1,369 → 1,485 ms | 1,145 → 1,112 MiB |

July validation was 116 ms slower in the median. The ranges overlap. Long-history replay remains expensive. The following are individual season actions in one Node process. RSS is sampled after each action and includes earlier allocations. It is not a device memory estimate.

| Start | New date | Action ms | RSS MiB | Entrants | Moves |
| --- | --- | ---: | ---: | ---: | ---: |
| 2026-01-01 | 2026-07-01 | 592 | 874 | 237 | 164 |
| 2026-01-01 | 2027-07-01 | 2921 | 978 | 237 | 418 |
| 2026-01-01 | 2028-07-01 | 5064 | 1300 | 237 | 418 |
| 2026-01-01 | 2029-07-01 | 6972 | 1636 | 237 | 424 |
| 2026-01-01 | 2030-07-01 | 7704 | 2081 | 237 | 428 |
| 2026-01-01 | 2031-07-01 | 9397 | 2586 | 236 | 408 |
| 2026-01-01 | 2032-07-01 | 11608 | 2083 | 237 | 418 |
| 2026-01-01 | 2033-07-01 | 13449 | 2312 | 236 | 414 |
| 2026-01-01 | 2034-07-01 | 14778 | 2859 | 237 | 420 |
| 2026-01-01 | 2035-07-01 | 14644 | 2535 | 238 | 424 |
| 2026-07-01 | 2027-07-01 | 1852 | 2900 | 236 | 344 |
| 2026-07-01 | 2028-07-01 | 3114 | 3351 | 236 | 372 |
| 2026-07-01 | 2029-07-01 | 4039 | 2050 | 238 | 366 |
| 2026-07-01 | 2030-07-01 | 4627 | 2117 | 238 | 374 |
| 2026-07-01 | 2031-07-01 | 5530 | 2243 | 236 | 372 |
| 2026-07-01 | 2032-07-01 | 7418 | 2110 | 236 | 372 |
| 2026-07-01 | 2033-07-01 | 8763 | 2194 | 237 | 368 |
| 2026-07-01 | 2034-07-01 | 10350 | 2684 | 237 | 356 |
| 2026-07-01 | 2035-07-01 | 13521 | 2410 | 237 | 366 |

## Browser verification · 1029e2f907e30e76b504c655ab1c5fca0ebbd38e

The host runner recorded a successful production build and **11/11 suites passed** in work/qa-c66/browser-wx40Q6. Both combined scopes, club UI, club saves, international, national, timelines, Workshop, worker, mobile and performance passed.

- Club checks covered 320, 360, 390, 1280 and 1440 CSS pixels across suites. Interrupted season projection, reload and retry passed.
- Shared calendars advanced and reopened at 320 and 1280 px with 70 selected competitions, linked background leagues and all three UEFA pathways. Workshop replay preserved source stores.
- Mobile JSON import, reload, export and replay passed. Cold start median was 151 ms with 1,269,867 gzipped JS bytes. See PERFORMANCE.md.
- The host results supersede the earlier sandbox launch failures for this revision. Physical-phone storage pressure remains untested. The memory follow-up above supersedes this candidate.

## Reproduction

After building, run with PLAYWRIGHT_MODULE and CHROME_BIN configured on a browser-capable machine. Run each separately so a failed launch does not hide other results.

```sh
node scripts/clubUiBrowser.mjs
node scripts/clubBrowser.mjs
node scripts/combinedCalendarBrowser.mjs
node scripts/combinedCalendarBrowser.mjs --full-scope
npm run test:international:browser
npm run test:national:browser
npm run test:timelines:browser
npm run test:5c:public
npm run test:worker
npm run test:mobile
npm run test:performance
```
