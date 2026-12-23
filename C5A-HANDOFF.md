# Stage C5A · Performance, reliability and independent QA

Worktree `work/club-c5a`, branch `codex/club-c5a`, based on `0939534` from `codex/club-c05-c4-5b-verified`. The audit used the prepared private C0.5 packs and their pinned C0.2–C0.4 inputs. The branch is local.

## Changes

- Public builds copy the flag artwork, licenses and notices from an explicit allowlist. The GitHub Pages build checks the resulting package before upload would run. `npm run build:private` writes the opt-in club preview to `dist-private`. The private preview and Vite development server omit the third-party analytics script.
- The national tournament, ranking, host voting, timeline and profile views load on demand. The club competition screen loads when a save opens. The national reference data has its own content-hashed chunk. Flags use individual 4:3 image files, which removes both sets of inlined flag artwork from startup CSS.
- Club calendar actions run in a dedicated worker once a simulation starts. A failed worker or storage transaction leaves the last committed revision available. The calendar shares adjacent date calculations within each projection. Save verification compares replayed editions individually to bound serialization allocations.
- Club writes request strict IndexedDB durability and keep the timeline and its summary in one transaction. Quota errors surface in the UI. Players can retry failed squad and observation requests. The tactics editor asks before using generated players after a failed reference download.
- Club catalogue filtering, fixture counts and club list sorting reuse computed results. Long names wrap within club cards, and competition controls stay inside narrow layouts.

## Production measurements

Apple Silicon, Node 26.15.0, Vite 6.4.6 and headless Chrome 159.0.815.113. Five cold browser contexts per build and width. Startup ends after the save control is visible and two animation frames have elapsed. Payloads sum gzip-compressed local response bodies, with external requests blocked and HTTP overhead excluded. Heap readings are live JavaScript bytes after requested GC. Matches rendering includes the click, visible filter and two animation frames.

| Measurement | 0939534 | C5A |
| --- | ---: | ---: |
| Public package files on disk, excluding the prepared packs for the baseline comparison | 18.51 MB | 16.40 MB |
| Default build with prepared packs present | 137.02 MB | 16.40 MB |
| Explicit private build | 137.02 MB | 134.90 MB |
| Initial local downloads, gzip at either width | 1,201,673 B across 3 responses | 1,019,010 B across 4 responses |
| Startup JavaScript, gzip | 1,097,034 B | 1,001,439 B |
| Startup CSS, gzip | about 103,950 B | about 16,890 B |
| Startup at 320 / 1440 CSS px, median | 213 / 212 ms | 157 / 157 ms |
| Startup live heap at 320 / 1440, median | 18.38 / 18.35 MiB | 15.91 / 15.88 MiB |
| Open club picker at 320 / 1440, median | 139 / 140 ms | 141 / 141 ms |
| Open club picker, additional gzip | 58,096 B | 52,810 B |
| Select and save one English league at 320 / 1440, median | 139 / 138 ms | 121 / 136 ms |
| Select and save one league, additional gzip | 7,300 B | 19,774 B |
| Table → Matches at 320 / 1440, median | 56 / 58 ms | 59 / 59 ms |

The first-use cost moves roughly 12.5 kB gzip into opening the first club timeline. Across five Table → Matches → Table round trips, the median post-GC increase from opening the timeline to the last return was about 425 KiB at 320 px and 422 KiB at 1440 px on the baseline, and 422 KiB and 418 KiB on C5A. This measures a short navigation loop. A separate national World Map ↔ Archive loop passed with post-GC samples of 35,125, 34,193, 34,501, 34,605, 34,625 and 34,653 KiB, down from 36,969, 36,083, 36,276, 36,588, 36,612 and 36,637 KiB.

Vite still warns about four raw chunks over 500 kB. The 3.70 MB national advancement worker loads on fast-forward. The 2.35 MB world map loads when opened. The startup application and national reference chunks are 2.04 and 2.21 MB raw. The reference filename stayed stable across the measured UI edits. The club projection worker is 111 kB raw and loads on a started timeline's first calendar action. No chunk warning threshold was raised.

### Club simulation

The benchmark uses real packs and every selectable competition, including records-only entries. There are 280 selections for the January start and 223 for July. A managed scenario configures one ENG.1 side with a reproducible generated roster and default instructions. Fixtures per second counts simulated fixtures across the entire run, including unmanaged games in the managed scenarios. Projection times include scheduling and standings and exclude load, browser rendering and IndexedDB. Node timings are individual measurements on the same host, so small differences vary between runs.

| Start and workload | Seed | Simulated / managed fixtures | 0939534 → C5A | Fixtures/s before → after |
| --- | ---: | ---: | ---: | ---: |
| January background to June 2029 | 19 | 193,180 / 0 | 3,147 → 2,902 ms | 61,385 → 66,568 |
| January background to June 2029 | 729 | 193,203 / 0 | 3,181 → 2,382 ms | 60,737 → 81,110 |
| July background to June 2029 | 19 | 144,338 / 0 | 2,137 → 1,614 ms | 67,542 → 89,429 |
| July background to June 2029 | 729 | 144,347 / 0 | 2,271 → 1,586 ms | 63,561 → 91,013 |
| January detailed, automatic to June 2028 | 19 | 132,217 / 0 | 2,048 → 1,938 ms | 64,559 → 68,223 |
| January detailed, plan paused to June 2028 | 19 | 132,217 / 0 | 2,049 → 1,931 ms | 64,528 → 68,471 |
| January detailed, plan enabled to June 2028 | 19 | 132,217 / 127 | 7,122 → 6,036 ms | 18,565 → 21,905 |
| January background, plan enabled to June 2028 | 19 | 132,217 / 0 | 2,311 → 1,617 ms | 57,212 → 81,767 |
| July detailed, automatic to June 2028 | 19 | 95,721 / 0 | 1,597 → 1,312 ms | 59,938 → 72,958 |
| July detailed, plan paused to June 2028 | 19 | 95,721 / 0 | 1,509 → 1,316 ms | 63,433 → 72,736 |
| July detailed, plan enabled to June 2028 | 19 | 95,721 / 97 | 5,226 → 4,273 ms | 18,316 → 22,401 |
| July background, plan enabled to June 2028 | 19 | 95,721 / 0 | 1,588 → 1,225 ms | 60,278 → 78,140 |
| January background, annual steps to June 2032 | 19 | 376,255 / 0 | 18,961 → 14,925 ms total | — |
| July background to June 2050 | 19 | 1,166,646 / 0 | 15,708 → 11,976 ms | 74,271 → 97,415 |
| January background to June 2050 | 729 | 1,474,699 / 0 | 23,791 → 15,070 ms | 61,986 → 97,857 |

The complete editions and options matched by SHA-256 in all 15 completed pairs. The 2036 catalogue suite passed seeds 19 and 729 for each start and matched the baseline's counts for all four runs, covering 9,478 completed editions and 2,418,001 fixtures in total. A smaller league and cup suite passed five seeds per start through June 2036, including both uint32 endpoints. The July 2050 run completed 5,019 editions with 1,210,288 scheduled or scored fixtures. January seed 729 also reached June 2050, with 6,314 completed editions, 1,534,550 fixtures and 422 MB of edition JSON. January seed 19 hit the Estonia issue below.

The baseline CPU profile put calendar date work and booking lookups among the largest costs. The six annual commands on January seed 19 grew from 1.01 s to 3.99 s on C5A because each command builds the history again. The result grew to 119 MB of edition JSON and 139 MiB of live heap. The July 2050 snapshot occupied 335 MB as edition JSON and about 344 MiB of post-GC heap versus 352 MiB on the baseline. Peak RSS in that run rose from about 1.37 to 1.52 GiB. In a separate July 2029 validation run on the same 50.9 MB edition snapshot, validation took 2,409 → 2,106 ms and process peak RSS was about 903 → 511 MiB. Browser worker messages still copy the snapshot, and the full-catalogue 2050 runs were engine benchmarks.

## C4.5 reference comparison

The C4 reference check requires `--domestic-version=2` and verifies that the engine identifies the state as `club-c4.1`. The original `0939534` digests remain the pass criteria. The benchmark also reports separate hashes of the selected C0.5 inputs and projected editions, so an edition change is visible even when a rule change already changes the options in the combined hash.

The comparison used `585b442` in the existing `../club-c45` checkout. The harness read that checkout's engine and prepared packs with Vite caching in a temporary directory. The version 3 values serve as integration evidence for that commit. C4.5 calendar and progression changes are handled by their integration tracks.

All three C4 workloads passed on C5A and C4.5 in version 2, including C4.5 replay validation. The edition hashes matched across both checkouts. The C0.5 input hash for each workload matched across the version 2 and version 3 runs. Explicit version 3 passed replay validation in all three cases and produced different edition hashes and fixture counts. A second run using the checkout default selected version 3 and reproduced each explicit-version digest. All three workloads completed at their listed horizons.

| Reference workload | Editions completed, v2 → v3 | Fixtures scheduled or scored, v2 → v3 | Managed fixtures, v2 → v3 |
| --- | ---: | ---: | ---: |
| January seed 19, background through 30 June 2029 | 833 → 863 | 253,039 → 258,336 | 0 → 0 |
| July seed 729, background through 30 June 2029 | 609 → 619 | 188,017 → 189,838 | 0 → 0 |
| January seed 19, detailed with management through 30 June 2028 | 572 → 592 | 192,015 → 195,999 | 127 → 128 |

Version 3 edition SHA-256 values, in the table's order.

- January background · `a218e1f272d58565ec3467e8a74f4c2fb8fb09597365ba6078a2b1814051afda`
- July background · `c0f88fbef5dc5d353e672185b2ea8a3451a7d6f6cfa9123d8662f828bf759eae`
- January managed · `1bc086051c39f7a57bc7dc2acd9e48a5e26315b87b879756d53060e83fdd6099`

Run the version 3 projections and replay checks from this worktree.

```sh
npm run bench:c5a -- ../club-c45 2026-01-01 19 2029-06-30 background automatic one --domestic-version=3 --validate
npm run bench:c5a -- ../club-c45 2026-07-01 729 2029-06-30 background automatic one --domestic-version=3 --validate
npm run bench:c5a -- ../club-c45 2026-01-01 19 2028-06-30 detailed enabled one --domestic-version=3 --validate
```

For the compatibility run, use `--domestic-version=2 --check --validate` in the same commands. Omit the version flag to observe the comparison checkout's own default.

## Browser compatibility and recovery

The standard sandbox returned loopback listen `EPERM`. An approved local preview and isolated headless browsers ran the suites with external page requests blocked.

| Browser | Desktop / touch layout | Storage and recovery |
| --- | --- | --- |
| Chrome 159.0.815.113 | C5A at 320, 390, 768 and 1440 CSS px. Existing club and tactics suites at 360 and 1280. | Worker failure and retry, reload, stale-tab write, branching and injected quota rollback. Separate national save, alternate timeline, archive and previous-revision recovery checks. |
| Playwright Firefox 162.0.1 | C5A at 320, 390, 768 and 1440 CSS px. Narrow viewport with touch events. | Worker advance, reload, stale-tab write, branching and injected quota rollback. |
| Playwright WebKit 27.2 | C5A at 320, 390, 768 and 1440 CSS px. | Worker advance, reload, stale-tab write, branching and injected quota rollback. |
| Installed Safari | WebDriver session blocked because Allow Remote Automation is disabled. | Safari-specific behavior and physical-device behavior remain open. |

Three engines restored a six-season desktop history, opened earlier results and round-tripped 12 independent branches. Both object stores kept their old state when a quota exception was injected after the summary write was queued. The tests read back the last good branch and committed further changes after the failure. The browser storage APIs reported about 10.0 GiB in the Chrome and Firefox test profiles and 1.0 GiB in WebKit. These are origin estimates from the test profiles. Native disk exhaustion was outside the fault-injection test. The national suite also recovered a separate timeline after corrupting the active archive in its isolated profile.

Cold national startup fetched zero club resources. The January club picker fetched one 40,436 B catalogue. Creating the selected league fetched its single core pack. The table fetched zero crests or player records. The club list fetched only its visible or nearby competition crests, at most the 20 members of the sampled league. Background browsing fetched zero squad or detail files. Opening a squad fetched one scoped record, and subsequent opens reused the validated response. Separate tests checked player observation requests, retry, missing crest fallback, July packs and linked cup requests. A file audit checked 4,164 crest references across the two current sets of core packs against the 2,126 staged crest files and found zero missing.

The C5A tests exercised keyboard entry, tap interaction, minimum target size for the main calendar action, both theme contrasts and page overflow. Axe-core 4.11.1 reported zero violations for the sampled WCAG A and AA rules on the national start, club picker, club standings and club list at 320 px in both settled themes. Existing Chrome checks also passed 200% CSS zoom for national groups, careers, rankings and metrics, keyboard map selection, and playback and navigation on touch layouts. Screen-reader testing remains open.

Two-date migration checks passed for C0.2, C0.3 and C0.4. Separate checks used the historical C2, C3B and C4 engine implementations to produce JSON-round-tripped 2028 saves. C5A validated the saves and advanced them to 2029 with identical states in all six comparisons. The C0.5 suite also replayed saved managed rosters and edited results. National and club mode switches preserved their own IndexedDB records.

## Prioritized outstanding issues

| Priority | Issue | Integration owner |
| --- | --- | --- |
| P1 | January seed 19 fails when all 280 competitions are enabled and the projection reaches the `EST.3` 2039 survival playoff. The `EST.2` incumbent exists, but the challenger candidate list is empty. The same `Missing survival entrant` failure occurs at `0939534`. C5A reproduced it with the earlier cutoff of 31 December 2039. Decide the correct eligible-club or vacancy outcome and add a rules regression. | C4.5 |
| P1 | Long all-catalogue saves still retain full historical fixtures. Replay validation rebuilds the projection, branches duplicate snapshots on disk, and worker serialization still crosses the main-thread boundary. A versioned checkpoint or compact log format needs migration and quota testing before promising years-long browser runs. Club saves also lack the national mode's portable backups and checkpoint recovery. | Storage and performance |
| P2 | Map topology and the national fast-forward worker carry large payloads. National references remain a startup dependency of the existing synchronous engine and also contribute to the worker's size. Separating the national data lifecycle would need coordination with national player career work. | National engine and UI |
| P2 | Native Safari settings blocked WebDriver. Physical iOS and Android devices, screen readers and low-memory device limits remain unverified. | Release QA |
| P2 | Competition licensing, crest reuse rights and research coverage remain prerequisites for any public club-data release. Current default packaging continues to exclude that data. | C0.6 and release |

## Reproduce and release checklist

```sh
npm ci
npm run build
npm run test:c5a:release
npm run build:private
npm run test:c5a:browser
npm run test:c5a:browser -- --firefox
npm run test:c5a:browser -- --webkit
npm run test:c5a:browser -- --axe
npm run test:c5a:browser -- ../verified-c05 --baseline --measure
npm run test:c5a:browser -- --measure
npm run test:c5a:legacy
npm run test:c5a:determinism
npm run bench:c5a -- . 2026-01-01 19 2050-06-30 background automatic
npm run bench:c5a -- . 2026-07-01 19 2029-06-30 background automatic one --validate
```

Prepare the private data using [C05-C4-5B-QA.md](C05-C4-5B-QA.md) before the private, migration or benchmark commands. Use `PLAYWRIGHT_MODULE` and `CHROME_BIN` for installed Chrome. Install Firefox and WebKit for their Playwright runs and use `PLAYWRIGHT_BROWSERS_PATH` if installed outside the default path. Set `AXE_SOURCE` to the local `axe.min.js` file for the optional scan.

- [x] Built both public and private outputs with the private input directory present. The public package contains zero club files and retains the flag artwork and license notices.
- [x] Ran public app engine, national timeline, historical edition and replay suites. The edition checks covered 625 audited inputs, 273 completed editions and 100,000 match-law samples.
- [x] Ran club foundation, integration, C4, Stage 5B, catalogue-long, pilot-long, compatibility and pinned determinism checks.
- [x] Ran the C5A browser checks on three engines and the existing Chromium club, tactics, access, edition, playback, laws, tables, performance, timeline and save suites.
- [ ] Resolve the all-catalogue Estonia survival playoff defect before certifying the January 2050 projection.
- [ ] Qualify long-catalogue club storage limits and complete physical mobile and assistive-technology testing before broader club release.
- [ ] Keep distribution limited to the allowlisted public build until the private data has separate release approval.
