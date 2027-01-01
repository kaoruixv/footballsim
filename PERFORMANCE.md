# Performance workflow and benchmark register

## 1.6.1 initial JS release budget · 2027-01-01

Reproducer: `npm run build` then `npm run test:release` (initial HTML JS gzip sum). Fully merged baseline 1,501,613 bytes exceeding 1,404,963-byte budget. Extracted shared confidence primitives from club-only locality/reserve data: 1,426,389 bytes. Projected 964 exact World Cup finals records from unchanged calibration JSONL (generator checked by historical fixture gate): 1,340,518 bytes, 10.7% smaller, below budget by 64,445. Package, historical projection, national shared session, shared dynamics and deterministic Elo/replay passed. No time/heap improvement claimed; browser unavailable.

## 1.6.1 consolidation replay check · 2027-01-01

Re-ran the same eight-league seed-42 reproducer after V12 and Eastern survival integration: isolated detailed/background/future edits 0 calls (4.15/2.16/2.32 ms), dependent edit 824 calls (355.19 ms, two build passes/one resolve pass), reserved edit 3 calls. Late survival-sensitive edits now require dependent replay and strict save validation passes. Earlier 632-call baseline used different rating/policy inputs; this is not a controlled speed comparison. Heap/peak memory not remeasured.

## 1.6.1 dependent result correction · 2027-01-01

Reproducer: `node scripts/clubReplayDedup161.mjs`, July 2026, seed 42, eight European leagues (ENG.1 detailed; ENG.2, ESP.1, GER.1, ITA.1, FRA.1, NED.1, POR.1 background), advance through 6 January 2027; edit earliest English league result. Baseline uses the original `b94170c8` coaching replay; comparison uses committed-input signature + participant-history reuse, same fixture/edit and save configuration.

| Operation | Baseline match calls / elapsed | Corrected match calls / elapsed |
|---|---:|---:|
| Earlier dependent league edit | 6,122 / 597.78 ms | 632 / 242–321 ms (three observed runs) |
| Isolated scheduled score edit | Full-projection fallback (not timed) | 0 / 1.72–2.86 ms |
| Earlier future score edit with kickoff windows | Not measured | 3 calls |

Counts are telemetry from engine transactions; times are local single-operation observations, not browser end-to-end measurements. Cold strict save replay passes for each scenario, including manual kickoff windows and rapid distinct/deduplicated edits. Still rebuild competition dependencies for corrections that can change a draw, promotion, or subsequent results. No peak-memory benchmark conducted. Logs: `/tmp/fs161-correction-baseline.log`, `/tmp/fs161-correction-optimized.log`, `/tmp/fs161-replay-final.log`, `/tmp/fs161-replay-window.log`.


## Use existing instrumentation
- `npm run build`, then `npm run test:performance` runs `scripts/profile.mjs` and `scripts/performanceBrowser.mjs`.
- profile.mjs measures gzipped initial JS and seeded match simulation timing/checksum (warm-up + repeated samples). It asserts stable results across samples.
- performanceBrowser.mjs measures cold startup and loaded script bytes, repeated map/archive heap behavior, and lazy-view recovery. It uses production preview, Chromium and the existing assertions.
- Check branch-specific club, combined, projection, Workshop and mobile benchmark runners before creating new ones.
- Test both club snapshots (Jan/Jul 2026) when affected.

## Before changing anything
1. Reproduce the slow action on the requested baseline. Measure on the same machine, browser, seeded save/settings and build type.
2. Separate startup/load, match/round execution, calendar advancement, UI rendering, save/reopen and retained versus peak memory. Profile the actual issue first.
3. Select the top measured bottleneck. Reuse existing worker/lazy-loading/store patterns wherever compatible; avoid speculative rewrites.
4. Compare repeated samples (median and range, peak memory where measurable). Check seeded results, save compatibility, qualification and UI behavior as applicable.
5. Record the result, then move to the next bottleneck only if needed.

## Initial backlog: candidates to measure, not confirmed bottlenecks
| Scenario | Metric |
|---|---|
| Cold startup and mode selection | Initial gzip bytes / elapsed time |
| Both 2026 starts and save reopening | Time / peak heap |
| Long international/shared calendar and club seasons | Time / peak heap / deterministic state |
| Workshop and archive navigation | Retained heap after repeated cycles / interaction time |
| Low-width mobile and repeated state edits | Responsiveness / memory / correctness |

## Benchmark record (keep latest useful results)
| Commit / scenario / environment | Before | After | Correctness proof | Next step |
|---|---|---|---|---|
| No new measurements collected for this documentation change | — | — | — | Profile the highest-priority user-reported slowdown |

Do not claim speedups without comparable measurements. No invented values or thresholds; retain existing release budgets and assertions.

## 1.5.0 · Warm national calendar advance

Baseline `7fdc3292`, same host and storage double. Reuse the committed worker base for a national Workshop timeline advance if both ID/revision match; strict revision transaction remains authoritative. Cold reads, validation, error/recovery and result streaming unchanged. `node scripts/combinedWorkerProtocol.mjs` alternates cold/warm on the same restored saved revision, advances Jan 1–9 2027, checks complete result hash and one versus zero full timeline reads. Median of three: **189.4 ms cold / 94.5 ms warm** (50% reduction in the storage-double worker, not browser or disk latency). Earlier independent run 227.1/111.1 ms. Strict stale-revision and existing national commit receipt tests passed. Peak browser memory not measured; a previously retained worker is reused, not a second copy.

Opt-out replay: `node --expose-gc scripts/clubSeasonBench.mjs 2026-07-01 combined 2030-07-01` produced identical start, July 2027 and July 2030 hashes against the baseline with CNL off. Legacy advance wall times 587.4/2052.0 ms before and 560.1/1947.5 ms after (single-run; no speedup claim for normal club advance). Retained July 2030 heap both 394.7 MiB; peak RSS 1,164.8/1,155.6 MiB. Real Safari/Chrome timings and enlarged database integration still required.

## 1.5.0 · Shared match saves and timeline progress

Ported the verified `codex/142-performance` payload (3e57be35, 83afa7e5) to published 1.4.3 aed4b99f; final code c54bfd3a. Retains the newer independent league replay and annex qualification rules. National match changes reuse the last validated revision, omit unchanged archive prefix on warm requests, and receive only the strict commit receipt. Full validation and the transaction revision check remain; no storage schema or simulation policy change. The full worker remains idle for up to 60 seconds as before, now also following national workshop opens (additional retained world while idle).

Paired Node 26.15.0 Vite SSR measurements on the same Mac, seed 19, July 2026 combined ENG.1 (21 packs), half-year-v8/selective-v9/current scoring. The benchmark uses the same published base and candidate code, no browser or IndexedDB timings.

| Operation | 1.4.3 | 1.5.0 candidate |
|---|---:|---:|
| Advance to July 2027 | 735.8 ms | 598.2 ms |
| Advance July 2027–July 2030 | 3,044.7 ms | 2,004.7 ms |
| July 2030 matchday | 693.0 ms | 451.5 ms |
| July 2030 validation | 845.1 ms | 595.4 ms |
| July 2030 reply clone | 32.2 ms | 26.8 ms |
| July 2030 retained process heap | 389.1 MiB | 388.3 MiB |
| Process peak RSS | 1,089.8 MiB | 1,156.3 MiB |

Start, 2027 and 2030 checkpoint hashes identical. These are single-run probes, not general speed guarantees; candidate peak RSS rose. Previous 2050 evidence in `codex/142-performance:PERFORMANCE.md` is for its original commit, not this port. Re-run broader UEFA/expanded 1.5.0 configurations after integration.

The separate 2027 Nations League QF_first_0 repeated-match save model uses median of five warmed samples after GC, exact saved world hash 4f1c751e5963f132066d8e41f71e1acad4ceb17cb0e811aa7cc33133dcf34fa4 in both versions:

| Phase | 1.4.3 | Warm candidate |
|---|---:|---:|
| Request clone | 21.2 ms | 17.1 ms |
| Full stored state clone/read validation | 133.4 ms | 0 ms |
| Validate new national state | 5.9 ms | 5.2 ms |
| Storage-copy clone | 28.8 ms | 25.7 ms |
| Reply transfer clone | 30.1 ms | <0.1 ms |
| Sum of phase medians | 219.4 ms | 48.0 ms |

Two archived editions sent before, zero after. ~78% reduction in modeled save work only; real fixture simulation, worker startup/dispatch, disk I/O, UI rendering and playback are excluded. Cold saves still validate the authoritative snapshot. Browser and Safari end-to-end testing are pending, not inferred from Node timings.

Reproduce baseline from the 1.4.3 checkout: `node --expose-gc --input-type=module - baseline < ../150-performance/scripts/sharedMatchBench.mjs`; candidate: `node --expose-gc scripts/sharedMatchBench.mjs candidate`. For seasons use `node --expose-gc --input-type=module - 2026-07-01 combined 2030-07-01 < ../150-performance/scripts/clubSeasonBench.mjs` on baseline and `node --expose-gc scripts/clubSeasonBench.mjs 2026-07-01 combined 2030-07-01` on candidate. Local logs in ../qa-150-performance. Progress labels reflect completed season/calendar/transfer batches, not ETA estimates.

## 1.4.2 R1 · Calendar and save lifecycle

Compared `74cd0c41e11f74031b36ab34b723b1433524fb26` with `72b8f428949aad624de754532a1694a5246cd39e` on the same Linux Cloud host. Build each revision separately and use the later runner with `BENCH_DIST=/path/to/previous/dist node scripts/clubLifecycleBench.mjs`, then `node scripts/clubLifecycleBench.mjs`. Browser and Node versions match the explicit league benchmark below. Three fresh 1280 × 860 Chromium contexts per start per build, alternating January and July, seed 19, default Club ENG.1 settings. All times are median milliseconds (min–max).

| Step | January before | January after | July before | July after |
|---|---:|---:|---:|---:|
| Launch to mode picker | 1538 (1177–4227) | 2521 (2507–6738) | 2242 (916–8136) | 2839 (1346–3415) |
| Clubs to 303 entries | 1287 (861–1932) | 2123 (1472–3664) | 1545 (1070–5125) | 1558 (1379–3241) |
| Create preview | 493 (260–630) | 371 (213–1078) | 326 (212–771) | 404 (239–612) |
| Start simulation | 2837 (2027–11783) | 1752 (1412–4736) | 4237 (2162–6230) | 1684 (1540–2191) |
| Open started save | 9176 (1694–10445) | 1409 (1311–2103) | 3439 (1627–3736) | 1890 (1442–5001) |
| First upcoming match | 205 (110–1249) | 281 (181–283) | 141 (69–150) | 166 (77–317) |
| Rest of round | 327 (84–585) | 134 (131–144) | 124 (94–147) | 136 (117–477) |
| Play next matchday | 4352 (1901–6350) | 288 (214–415) | 2671 (1373–2705) | 362 (349–440) |
| +1 Season | 2816 (2115–16523) | 1209 (719–1479) | 4511 (3255–5172) | 2589 (2150–4605) |
| Reopen after rollover | 2206 (2157–12772) | 2711 (1496–3243) | 3390 (2434–3653) | 2204 (2091–4953) |

- The first two rows time navigation and catalogue availability. All other rows time a DOM click until the saved revision appears and controls are enabled. Open and reopen start from the picker and include full save validation. A single match precedes the partial round. Separate ten-game rounds are measured below. These are short local samples with high variability. Launch and single-match medians rose for both starts, as did January reopening after rollover and July’s partial round.
- The shared clock hit simultaneous league fixtures in January and EFL cup games in July. Only independent regular games on a single day before settlement can reuse the pre-day ledger. Draws, phase changes, final rounds, coaching and settlement still use full projection. Workers started per session fell from five to three, with none launched between the first open and rollover. A fresh worker still validates each reopen.
- All saved timeline SHA-256 values agreed between builds and repetitions at creation of the simulation, after the partial round, after the shared matchday and after rollover. Only generated ID and save time were excluded. The replay check also compares a warm multi-league day and cup fallback with rebuilding from packs and the event log.
- The Club projection worker entry shrank from 10,206,070 to 4,329,102 uncompressed bytes. National selection evidence loads separately when needed. Total JS stayed near 47.1 MB. No core packs before selection, then 21 distinct January or 20 July core requests, no roster slices at default settings. Detailed selections fetch at most eight slices concurrently. Opening schedules load only for participating competitions. Temporary database-only ranks no longer build and sort empty standings.
- Median page JS heap after forced GC at rollover was 25,629 → 25,658 KiB (January) and 25,937 → 26,000 KiB (July). After reopening it was 24,515 → 24,535 and 25,059 → 25,092 KiB respectively. These measurements exclude workers and peak memory. They show no retained page heap reduction.

### Repeated league actions on the final build

Using the explicit league protocol below, the initial 1.4.1 samples and the follow-up production build gave the following medians in milliseconds. No new worker started in the 32 follow-up actions. All four result digests matched 1.4.1. The full round excludes the opening round.

| Start and mode | Match 1.4.1 | Match follow-up (range) | Full round 1.4.1 | Full round follow-up (range) |
|---|---:|---:|---:|---:|
| Jan Club | 1777.0 | 174.0 (159–180) | 1550 | 138 (102–171) |
| Jan Club + National | 3874.5 | 119.5 (100–199) | 3237 | 110 (107–158) |
| Jul Club | 3455.5 | 167.5 (132–363) | 3512 | 144 (116–186) |
| Jul Club + National | 5471.5 | 112.5 (67–154) | 5326 | 129 (92–131) |

## 1.4.2 R1 · Explicit league play

Compared 1.4.1 `171045909bf6705a86385b3be23e1449a8d35a6f` with `c9b6d71bad788c9816d881cf3f037f105e13eef2`. Linux Cloud, Node 24.22.3, Vite 6.4.6 production, Playwright 1.62.1 and headless Chromium 156.0.8078.79 at 1280 × 860. Timings are local measurements, sensitive to browser load and storage.

| Start and mode | Action | 1.4.1 ms, median (range) | R1 ms, median (range) | R1 through two animation frames, median ms |
|---|---|---:|---:|---:|
| Jan Club | Match | 1777 (1494–1807) | 164.5 (134–268) | 260 |
| Jan Club | Round | 1550 (1456–2391) | 209 (205–243) | 290 |
| Jan Club + National | Match | 3874.5 (2939–4194) | 166.5 (125–258) | 345 |
| Jan Club + National | Round | 3237 (3142–3499) | 147 (135–232) | 255 |
| Jul Club | Match | 3455.5 (2508–3847) | 166.5 (132–196) | 266 |
| Jul Club | Round | 3512 (3408–4419) | 119 (119–165) | 239 |
| Jul Club + National | Match | 5471.5 (4141–7202) | 222 (217–446) | 358.5 |
| Jul Club + National | Round | 5326 (5168–6172) | 310 (266–326) | 455 |

- Build both revisions separately with `npm ci` and `npm run build`. From R1 with the browser variables in TESTING.md, run `BENCH_DIST=/path/to/1.4.1/dist node scripts/clubActionBench.mjs`, then `node scripts/clubActionBench.mjs`. The July Club baseline above is an isolated repeat with `BENCH_CASE=2026-07-01-club` because an engine probe overlapped the initial July Club run.
- Each fresh page creates a seed 19 ENG.1 timeline at the first of the month with default levels and 21 linked editions. Play the first remaining round (4 games in January, 10 in July), then three full ten-game rounds on Overview, then four single matches on Matches → Upcoming. Only the last seven actions contribute to the table. The timer runs from the DOM click to the new saved revision with the busy indicator gone. The final column adds two animation frames. Launch, reopen, input device latency and idle restart are outside the samples.
- On the January Club round, the median from sending work to receiving the result fell from 1468 to 47 ms. The median IndexedDB put-to-completion interval was 20 then 45 ms. The July combined round took 4910 then 104 ms from dispatch to the saving notification. Saving to commit took 94 then 102 ms. Writes remain strict and atomic. UI message delivery can overlap rendering, so these intervals do not isolate CPU time.
- Eight new workers per scenario became zero during active play. One worker retains a snapshot for up to 60 seconds idle. Closing, a mismatched snapshot, a full national transfer or a failed job discards it. A warm combined fixture uses the committed revision and avoids reading and replaying both worlds. Unchanged editions, national calendar, packs and rosters stay in place. A regular league update sends only changed fixtures, standings and replay metadata. A cold worker still uses the full handoff. No peak or retained heap improvement was measured.
- All four baseline SHA-256 digests matched for the saved editions, explicit fixture IDs, rating history and kickoff windows (38 explicit games in January and 44 in July). No other competition was played and the date stayed fixed. The R1 browser runner also verifies stale-revision rejection. `node scripts/clubFixtureReplay.mjs` independently validates saves after out-of-order play, advancing the clock and editing. It covers detailed squads, background play and Scotland’s split. Legacy policies, coaching, settings changes, phase boundaries and edits retain full projection. No timing claim for those paths or the entire catalogue.

## C6 browser QA · 2026-12-25

b9d9a473 → 786b78e6, Node 26.15.0, Vite production, same Mac. Reproduce with npm run build, node scripts/profile.mjs and npm run test:release. Baseline log in work/qa-c66/browser-cqIo4u/performance.log, candidate in work/qa-c66/lazyprofile3 and lazyrelease3.

- Initial JS gzip 2,605,475 → 1,269,862 bytes (−51.3%). Budget unchanged at 1,404,963. New timelines load the deferred squad CSV on launch. Existing saves load it before validation. Workers retain synchronous data. Package checks compare the built CSV with its original.
- Five seeded samples per scenario. England median 57 → 57 ms (56–61 → 55–62). Union 56 → 57 ms (56–58 → 55–82). Both checksums identical.
- Candidate numbers measure static entry and Node simulation only. See the later Chromium run below. First-launch network cost was not isolated. No peak-memory improvement inferred.

Launch fix e708867e. Browser run fcCRsK on 1dbba25d measured 1,269,862 bytes for all three cold starts before navigation failed. Fixed build static initial gzip 1,269,867 bytes. England and union medians 57 and 58 ms, unchanged checksums.

Chromium host run browser-wx40Q6 at 1029e2f9 passed. Three cold start screen measurements at 1440 × 900 were 184, 151 and 150 ms (median 151 ms). Initial JS gzip was 1,269,867 bytes each time. Post-GC heap after six map/archive cycles was 44,710, 39,118, 39,177, 39,340, 39,542 and 39,565 KiB. Lazy-view failure, offline backup and retry passed. These samples do not measure peak memory in long club saves.

## C6 replay indexes · 2026-12-25

Compared 5024601d with 425a907e (67479be7 port), Node 26.15.0, seed 19, background UEFA. Local work/qa-c66-memory contains the probes and raw logs. Time and RSS varied under concurrent QA. Each pair shows baseline → candidate.

| Start through June 2028 | Advance ms | Save validation ms | Live heap MiB | Process maxRSS MiB |
| --- | --- | --- | --- | --- |
| Jan 2026 | 10,229 → 7,025 | 3,730 → 2,473 | 385.1 → 349.0 | 992 → 1,022 |
| Jul 2026 | 6,235 → 4,572 | 2,382 → 1,931 | 356.6 → 325.2 | 928 → 1,030 |

Medians of three fresh processes per build and start using scripts/clubSeasonBench.mjs with validation and SHA-256 probes (bench.sh). Separate heap.sh samples kept the last replay indexes reachable across two explicit GC calls. Process maxRSS medians rose 3% and 11%, with overlapping ranges. No demonstrated peak-memory improvement.

Chromium desktop initial JS gzip stayed at 1,269,867 bytes. Median of three cold loads increased from 151 to 261 ms during concurrent QA. Post-GC heap after six map/archive cycles was 39,565 → 39,577 KiB. Both runs passed the performance gate. Recheck cold loads in isolation before attributing the difference to the patch.

| Start to July 2035 | Live heap MiB | Index delta MiB | Highest season-end RSS MiB | Validation ms |
| --- | --- | --- | --- | --- |
| Jan 2026 | 690.6 → 564.8 | 176.4 → 55.8 | 3,202 → 2,700 | 18,990 → 10,207 |
| Jul 2026 | 567.6 → 481.3 | 118.0 → 41.9 | 2,483 → 2,248 | 10,305 → 8,953 |

One fresh process per build and start using node --expose-gc ../qa-c66-memory/long.mjs YYYY-MM-DD from each checkout. The scripts/clubAdvance.mjs sequence edits an ENG.1 match, finishes England and Conference League, then advances season by season. During final validation retain the last Calendar.open fixture, booked and fixed indexes. Measure heapUsed after two GCs, clear those indexes in the probe only and repeat to estimate their contribution. Season-end RSS samples exclude between-season spikes. SHA-256 over serialized editions and rating history matched per start across builds in both scenarios.

## Integrated club simulation initialization (2026-12-25)
- Reproduce with `node scripts/clubEloBegin.mjs` in the RC. Ten edited/forked ENG.1/ENG.2 starts (five seeds each Jan/Jul 2026); actual local packs and roster metadata with file-backed fetch.
- Direct pre-change prepare + begin: 22–48 ms; worker-payload structured-clone + begin and return clone: 26–51 ms. Logs `../club-elo-table-begin.log` and `../club-elo-table-begin-after.log`. This is not browser wall-clock or peak-memory evidence; no speedup claimed. The worker keeps synchronous projection off the UI thread. Actual IndexedDB/Chrome cold-start timing remains a host release gate. Replay equality and pre-start edit preservation asserted.

## 1.4.0 R4 · Club match reports · 2026-12-26

Measured on macOS arm64, Node 26.15.0, Vite SSR. Initial profile at `cca00f3146dbb46dd776ba52b214e20acf8ec050`. For the final paired run, the baseline worktree at `40c4e745b2525d8bc5321b6bd00d0381059edf2a` had identical src and club-data trees and only QA/doc changes. R4 was `10c76fe92caedbc5a9c3469721a4bf8e92aac8f3`. From the baseline run `node --expose-gc ../140-match-parity/scripts/clubMatchProfile.mjs --baseline`, then from R4 run `node --expose-gc scripts/clubMatchProfile.mjs`. Logs in `/tmp/r4-before.log`, `/tmp/r4-final-{baseline,profile}.log`.

One warm-up and five measured runs per row. Times are median milliseconds per batch with min–max in parentheses, excluding JSON hashing, GC and UI rendering. The first six rows are simulation. The remaining rows measure transient reports independently.

| Scenario | Fixtures | 1.3.1 | R4 |
|---|---:|---:|---:|
| January background | 4,812 | 3.21 (2.83–3.95) | 3.24 (2.90–4.37) |
| January detailed without XI | 4,812 | 15.61 (13.47–16.69) | 17.66 (16.49–19.28) |
| January detailed with squads | 60 | 30.84 (28.13–44.14) | 29.69 (26.81–39.52) |
| July background | 1,020 | 1.16 (0.86–1.46) | 1.15 (1.12–1.23) |
| July detailed without XI | 1,020 | 4.11 (3.71–4.77) | 4.24 (4.23–5.01) |
| July detailed with squads | 60 | 32.80 (29.00–40.98) | 28.46 (27.32–37.35) |
| January competition totals / full background reports | 802 | — | 5.39 (5.23–5.58) / 11.83 (11.21–12.50) |
| July competition totals / full background reports | 170 | — | 1.25 (1.12–1.62) / 3.21 (2.92–3.42) |
| January / July full squad reports | 60 each | — | 1.66 (1.65–1.84) / 1.85 (1.81–1.92) |

The competition table skips playback events. Background fixture JSON averaged 186 bytes in both versions. All six complete fixture batch hashes matched the initial and paired baselines, including named players. Peak RSS for the whole benchmark was 1,104,400 KiB before and 1,053,696 KiB after, including Vite, world setup and hashing. This does not isolate report heap use. No speedup or memory reduction inferred.

### Result distributions

C0.18 counted league results from January (ENG.1, ESP.1, ITA.1, GER.1, FRA.1) and July (SWE.1, NOR.1). The club counterfactual uses the same pairings six times, v6 snapshot ratings, chaos 55 and seeds 1404–1409. International uses the actual 2026 group-match simulator with the home team hosting, rotating eight European nations under seed 1404. Benchmark-only samples never enter saves. The populations, ratings, home advantage and competitions differ.

| Sample | N | Goals/game | Home win | Draw | Away win | 0–0 | 4+ goals |
|---|---:|---:|---:|---:|---:|---:|---:|
| Observed club | 972 | 2.781 | 45.99% | 24.07% | 29.94% | 5.86% | 30.14% |
| Club simulation | 5,832 | 2.335 | 42.39% | 27.83% | 29.78% | 11.25% | 20.46% |
| International simulation | 5,832 | 2.616 | 44.39% | 27.14% | 28.46% | 8.71% | 27.04% |

Club simulations averaged 0.45 fewer goals than observed and produced more scoreless draws. Existing saves retain that model for seeded continuity. The follow-up below tests a separately versioned policy for new saves. Both simulated score hashes are asserted in the benchmark.

## Club scoring calibration

Implementation `ce1c3a8c62e02d3408cfd8e6dddce1b3c9dd8ede` on `codex/140-match-parity`, following R4 `13919309`. Reproduce with `node scripts/clubScoring.mjs`. The comparison reads 15,600 counted regulation results from validated C0.18 packs. These include 416 results outside the 15,184-match playable combined-calendar audit. It runs the actual match generator with v6 snapshot strengths, chaos 55 and six matched seeds (1404–1409). No score is passed to the simulator. This compares distributions, not forecasting accuracy. The dated strengths can reflect matches in the sample.

### Cause and model

The old league mean was 2.52 × 0.95 = 2.394 goals before large mismatches. Symmetric form noise preserves that mean in expectation. Dixon–Coles redistributes probability among four low scores, preserving expected goals before numerical safeguards. Changing the draw parameter alone cannot address the shortfall.

- Fit on 10,945 January domestic results outside the original seven-league comparison. Subtract the existing large-gap bonus before rounding the means. First division 2.77, second 2.68, pooled lower divisions 3.07. Matching the observed home share of goals gave a 40-point home edge, also used for Elo settlement. Matching draw frequency gave a league correlation of −0.07 before the existing gap taper.
- For a league with pre-start results, add ten matches at its division mean to the counted goals and divide by the counted games plus ten. This weight minimized match-weighted absolute error on the later portion of the fit leagues among 0, 10, 25, 40, 60, 90, 150 and the division mean alone. Exclude extra time, shootouts, annulments, edits and post-start results. The estimate stays fixed across seasons. No per-match or per-league calibration table enters saves.
- No domestic knockout sample with separate regulation evidence was available. Cups and UEFA use the first-division baseline. Ties retain the existing 0.90/0.95 relative intensity, −0.10 low-score correlation and extra-time rules. These are assumptions, not fitted knockout estimates.

### Held-out distributions

The original R4 sample is part of the 4,655 held-out results (five January leagues, all July leagues and UEFA). The first two comparisons use only division rates, as on a start without recorded games. The final comparison takes each held-out domestic league's median fixture date, gives the model only earlier scores and evaluates all matches from that date onward. These cohorts overlap.

| Sample and model | Games | Goals/game | Home win | Draw | Away win | 0–0 | 4+ goals |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original R4 observed | 972 | 2.781 | 45.99% | 24.07% | 29.94% | 5.86% | 30.14% |
| Original R4 legacy | 5,832 | 2.335 | 42.39% | 27.83% | 29.78% | 11.25% | 20.46% |
| Original R4 calibrated | 5,832 | 2.709 | 41.17% | 25.67% | 33.16% | 7.61% | 29.36% |
| All held-out observed | 4,655 | 3.222 | 45.71% | 21.72% | 32.57% | 5.31% | 38.45% |
| All held-out legacy | 27,930 | 2.370 | 42.27% | 28.68% | 29.05% | 10.44% | 21.36% |
| All held-out calibrated | 27,930 | 2.809 | 42.04% | 25.55% | 32.41% | 6.89% | 30.98% |
| Later domestic observed | 2,246 | 3.343 | 45.86% | 20.70% | 33.44% | 4.50% | 40.43% |
| Later domestic legacy | 13,476 | 2.387 | 41.99% | 28.55% | 29.46% | 10.29% | 21.87% |
| Later domestic division only | 13,476 | 2.826 | 42.13% | 25.30% | 32.57% | 6.78% | 31.45% |
| Later domestic with earlier scores | 13,476 | 3.080 | 42.42% | 24.53% | 33.04% | 6.40% | 36.65% |

The later domestic shortfall fell by 73%. High-scoring July lower divisions remain difficult. Home wins remain low and moved further from observed on the original R4 subset. Check an independent season before changing the home edge again. The script also reports the full 0, 1, 2, 3 and 4+ histogram and verifies aggregate improvement.

## Club scoring refinement

New 1.4.0 club timelines use `club-goals-v2` at `ac04409702e1af11a7d497deddc1a8eb2b8f91e6`. The previous section describes v1. Keep that replay path and the unmarked 1.3.1 path intact.

### Evidence and choices

- Fit on 11,747 pre-January winter results and 1,690 early summer results from C0.18. For each calendar-year league split at the median fixture date, keep the entire cutoff day for evaluation. Use only counted regulation scores. The previous study had seen summer aggregates, so these are temporal checks on known leagues. Four July results from the new Moldovan winter season are outside this split.
- Matching the home share of goals after adjustment for strength gave an edge of 42 Elo points in winter, 55 in summer and 44 pooled. Use 45 across competitions, up from 40, including settlement. Explicit overrides and neutral venues retain precedence. Winter and first-tier scoring means stay unchanged.
- The old fallback grouped lower leagues across calendars. Early summer means were 3.09 in tier two (518 games), 3.34 in tier three (417) and 4.95 in tiers four and five together (223). Use those priors on both start dates, retaining ten games of prior weight and only immutable pre-start results for the local mean.
- The ratings also underestimated wide margins. For a Poisson pair the expected squared margin equals total intensity plus the squared expected margin. A uniform shift of ±s in the home share adds 4 × total² × s² / 3 at equal strength. Excess squared margins suggested s of 0.347 and 0.486 in summer tiers three and four-plus. Use conservative widths of 0.33 and 0.45, scaled by twice the smaller scoring share. A separate seeded draw reallocates chances before form noise without raising the total. Exclude knockout ties. No change to the draw correction or player data.

### Held-out checks

Run `node scripts/clubScoringRefined.mjs` for summer. Pass `../club-data/uefa-research.sqlite3` to include the independent winter check. Read-only local archive SHA-256 `81adadd4462f2cc48a7d20588a8747c255a54369915530d542edd9f66eb67932`, source `xgabora_matches` from [Club Football Match Data](https://github.com/xgabora/Club-Football-Match-Data). Of 3,917 January–May 2026 results, 3,535 had both candidate IDs in the corresponding January pack. Exclude the other 382 without guessing. No archive data ships with the game.

Use fixed January v6 strengths, chaos 55 and paired seeds 2400–2423. Each real pairing receives 24 draws per policy. This evaluates distributions with earlier league results, without season progression. Rows overlap. Each cell lists **observed / v1 / v2**, with shares in percent. Wide means a winning margin of at least three.

| Real games | Goals/game | Home | Draw | Away | 4+ goals | Wide |
|---|---:|---:|---:|---:|---:|---:|
| Winter 3,535 | 2.739 / 2.663 / 2.663 | 43.71 / 41.68 / 42.26 | 26.42 / 26.26 / 26.23 | 29.87 / 32.06 / 31.51 | 29.28 / 27.68 / 27.66 | 14.79 / 14.28 / 14.39 |
| Summer 1,835 | 3.487 / 3.156 / 3.256 | 45.83 / 43.07 / 44.47 | 20.27 / 24.21 / 22.13 | 33.90 / 32.72 / 33.40 | 42.94 / 38.22 / 40.32 | 23.43 / 17.11 / 21.64 |
| Summer tiers 2–5, 1,262 | 3.716 / 3.387 / 3.531 | 46.43 / 43.77 / 45.57 | 17.99 / 23.66 / 20.69 | 35.58 / 32.56 / 33.73 | 47.15 / 43.22 / 46.32 | 26.86 / 18.03 / 24.62 |
| Summer tiers 4–5, 244 | 5.389 / 4.486 / 4.926 | 48.36 / 45.32 / 49.37 | 12.30 / 19.57 / 11.73 | 39.34 / 35.11 / 38.90 | 72.95 / 64.48 / 72.81 | 44.26 / 25.82 / 45.99 |
| Combined 5,370 | 2.995 / 2.831 / 2.865 | 44.43 / 42.15 / 43.01 | 24.32 / 25.56 / 24.83 | 31.25 / 32.29 / 32.16 | 33.95 / 31.28 / 31.99 | 17.75 / 15.25 / 16.87 |

Without earlier scores, summer tiers 2–5 rose from 2.886 to 3.537 goals per game. Home wins remain 1.42 percentage points low overall. Winter tiers 2+ still average 2.615 against 2.698, summer tier two draws remain high (24.59% against 18.73%), and tiers four and five slightly overshoot home wins and wide margins. The deepest sample is small and geographically concentrated. Check another season before further adjustments. Keep the independent archive outside runtime and the standard QA gate.

## Independent seasons and home favourites

Implementation `0b580d2ed3e1c29d4cf75096713e26be0907d3bd`. Only new 1.4.0 timelines pin `club-goals-v3`. Earlier sections describe the retained v1 and v2 models.

### Reproduction and scope

Run `node scripts/clubScoringSeasons.mjs /tmp/r4-independent-Matches.csv` with [Matches.csv at 25882a58](https://github.com/xgabora/Club-Football-Match-Data/blob/25882a58a736daf7ece3781940eac17ae1117a66/data/Matches.csv), SHA-256 `ef224cf2c252f07a842b3bcfd4ba5c718c25cedd8937ffa174a74b86b5ba4221`. Keep the file outside the repository. Use full-time scores, paired pre-match Elo, chaos 55 and 24 paired seeds (3400–3423). No imputed ratings. One March 2019 Greek fixture lacks both scores and is excluded.

- Check v2 on 2023–24 and calendar 2023, with 2021 and 2022 starts for replication. The full 2023 cohort uses division priors alone and covers 5,565 of 9,789 rows. Separately use pre-January scores for winter leagues and pre-July scores for calendar-year leagues, evaluating only subsequent games. The full and later samples overlap. These compare distributions using dated ratings, without simulating the historical standings.
- Across seven starts (2015–18 and 2021–23), 222 league-seasons gave 34,981 later results, 20,678 with both ratings. Including earlier league scores cut match-weighted absolute error in league means from 0.258 to 0.158 before mismatch adjustments. Only 22 of 6,788 winter tier 3+ games had both ratings. No extension to those tiers.
- A trial based on absolute rating gaps improved the 2017 and 2018 starts but worsened close fixtures on the 2026 archive (2.5528 vs v2 2.6297 and observed 2.6684). Discarded. Clear home favourites had a goals shortfall in each of the seven starts. Reserve 2015–16 and 2016–17 for confirmation of the narrower rule. The 2026 archive is a recheck using January snapshot strengths, via `node scripts/clubScoringRefined.mjs ../club-data/uefa-research.sqlite3`.

### Decision and results

Retain the 45-point edge and all division means. Only regular non-neutral winter tier 1–2 league games with a home rating lead above 100 receive 0.002 additional expected **total** goals per point above 100, capped at 0.45. This conservative ramp follows the larger shortfall above 250. Apply the existing scoring share and goal-rate multiplier. Exclude ties and explicit home-advantage overrides. No additional random draws. Same inputs outside scope must give identical v2 and v3 scores. Progression after changed results can still diverge on new timelines.

Each cell lists **observed / v2 / v3**. Shares are percentages. Counts are real matches, not simulation draws.

| Sample | Goals/game | Home wins | Draws | 4+ goals |
|---|---:|---:|---:|---:|
| Full 2023, 5,565 | 2.772 / 2.746 / 2.783 | 43.52 / 42.67 / 42.99 | 26.18 / 24.93 / 24.64 | 31.03 / 29.56 / 30.31 |
| Full 2023 home favourites, 1,150 | 3.040 / 2.764 / 2.942 | 67.91 / 66.16 / 67.72 | 20.43 / 21.07 / 19.64 | 37.13 / 30.18 / 33.79 |
| Confirmation, 5,730 | 2.643 / 2.553 / 2.587 | 45.46 / 41.97 / 42.19 | 25.46 / 26.34 / 26.18 | 27.73 / 25.43 / 26.19 |
| Confirmation home favourites, 1,075 | 2.944 / 2.627 / 2.807 | 69.77 / 65.48 / 66.67 | 18.51 / 21.64 / 20.80 | 35.16 / 26.73 / 30.81 |
| All seven later samples, 20,678 | 2.686 / 2.666 / 2.700 | 44.72 / 42.29 / 42.55 | 25.73 / 25.60 / 25.41 | 28.37 / 27.94 / 28.70 |
| Prior 2026 comparison, 5,370 | 2.995 / 2.865 / 2.879 | 44.43 / 43.01 / 43.13 | 24.32 / 24.83 / 24.74 | 33.95 / 31.99 / 32.32 |

The remaining home-win gap varies by season. In the later 2023 subset v2 was already close (42.53% against 42.44%), and v3 rose to 42.90%. Across the seven later samples, v3 still underproduces draws and overproduces margins of three or more (15.96% against 15.04%). For the 2021–23 later samples the mean overshoots by 0.046. No general increase in home advantage or intensity.

Summer check from Estonia's four III liiga regional standings, using the W/D/L and GF/GA fields in each archived table. Wins equal losses and goals for equal goals against per group. Summed goals divided by matches gave [2021](https://en.wikipedia.org/w/index.php?oldid=1385351164#III_liiga) 2,492/463, [2022](https://en.wikipedia.org/w/index.php?oldid=1387109875#III_liiga) 2,641/484 and [2023](https://en.wikipedia.org/w/index.php?oldid=1377390985#III_liiga) 2,276/422. A standalone 5.40 tier-five prior missed [2024](https://en.wikipedia.org/w/index.php?oldid=1377982766#III_liiga) (2,152/420 = 5.124) by more than the existing 4.95. Keep the pooled fallback. These are aggregate checks only, with no inferred fixtures or identities.

## Close league draws and winning margins

Implementation `f6a7eb3c9c3e71fbd98063943dd8296936828cea`. Reproduce with `node scripts/clubScoringMargins.mjs /tmp/r4-independent-Matches.csv` using the [same pinned archive](https://github.com/xgabora/Club-Football-Match-Data/blob/25882a58a736daf7ece3781940eac17ae1117a66/data/Matches.csv) and checks above. The shared loader also excludes the unscored Greek entry on 10 May 2015. No raw data enters the game.

**Diagnosis.** In the seven v3 seasons, 11,737 tier 1–2 winter fixtures with a raw rating difference of at most 100 had too few draws (27.60% vs 28.90%) and too many wins by at least three (12.45% vs 11.33%). Away wins by three or more accounted for 0.93 percentage points of the excess. Across the other 8,038 fixtures draws were already high (22.33% vs 21.29%). The Dixon–Coles low-score adjustment cannot directly correct large margins. Lowering away scoring would compound the 2026 scoring shortfall.

**New saves.** In regular, non-neutral winter league matches in those two tiers within 100 points, v4 subtracts 0.06 from each team's regulation intensity before Dixon–Coles sampling, then adds one shared Poisson count of mean 0.06 to both scores. This preserves each expected rate before numerical safeguards and reduces margin variance. The conservative value limits the increase in scoreless draws seen at larger trial values. Keep v3 rates, xG, home advantage and favourite adjustment. Skip ties, deciders, explicit home advantage, fixed scores and intensities below 0.11. Outside scope, the same inputs must reproduce v3 scores exactly. Later tournament paths may diverge on new saves.

**Independent checks.** Use both pre-match ratings, chaos 55 and 24 paired seeds per fixture. Development uses 3400–3423. Confirmation uses 4400–4423 on the later portion of four unused seasons starting 2011–14 with pre-January results, and separately July–December 2024 with no local results. Each cell lists **observed / v3 / v4**. Shares are percentages. Counts are real matches. The pooled row combines only the first two rows.

| Sample | Draws | Margin ≥3 | Goals/game | Home wins |
|---|---:|---:|---:|---:|
| 2011–14 starts, 7,007 close | 28.47 / 27.41 / 28.05 | 11.80 / 12.54 / 11.76 | 2.535 / 2.625 / 2.627 | 44.78 / 41.92 / 41.63 |
| 2024 start, 1,434 close | 30.54 / 26.50 / 27.76 | 11.44 / 13.33 / 12.46 | 2.581 / 2.714 / 2.712 | 43.24 / 42.27 / 41.80 |
| Independent pooled, 8,441 | 28.82 / 27.26 / 28.00 | 11.74 / 12.67 / 11.88 | 2.543 / 2.640 / 2.642 | 44.52 / 41.98 / 41.66 |
| Seven v3 seasons, 19,775 winter tiers 1–2 | 25.81 / 25.46 / 25.91 | 14.96 / 15.87 / 15.41 | 2.678 / 2.689 / 2.688 | 44.72 / 42.51 / 42.38 |
| 2026 replay, 1,758 close | 28.16 / 27.61 / 28.47 | 12.06 / 12.57 / 11.68 | 2.668 / 2.630 / 2.627 | 42.49 / 42.08 / 41.82 |
| 2026 replay, all 5,370 | 24.32 / 24.74 / 25.02 | 17.75 / 16.99 / 16.70 | 2.995 / 2.879 / 2.879 | 44.43 / 43.13 / 43.04 |

Pooled residual standard errors clustered by 92 league-seasons are 0.51 points for v4 draws and 0.47 for large margins. Results vary by season. The 2011 start worsened on both measures and the four-season top tier overshot draws. Home wins slipped 0.32 points in the independent pool. In the earlier 2026 comparison, both targeted rates got closer within scope but moved farther away across all competitions. Monitor home wins and draws on further recent data before widening the rule.


## Shared match dynamics experimental policy

Payload `0673e472` on `codex/150-match-engine` (base `7fdc3292`). Both policies run through the same engine; v5 and default national paths are retained as controls. Experimental national selection and player workloads add real cost; do **not** claim a general performance improvement. No browser or memory-profile equivalence claim.

Reproduce from this worktree with installed dependencies:

```bash
node scripts/sharedMatchDynamics.mjs
node scripts/sharedMatchCalibration.mjs
node --expose-gc scripts/sharedMatchTimelineBench.mjs legacy
node --expose-gc scripts/sharedMatchTimelineBench.mjs experimental
```

### Calibration and balance

Observed club scores are from the existing C0.18 opening archives (972 scored games, seven first divisions); ratings use the pinned V8 openings. These are retrospective diagnostics, not an independent time-forward holdout; only eight seeds per fixture and no named rosters. National scores use the existing `scripts/fixtures/calibration-conmebol.csv` held-out 2018–2026 qualifying editions (269 actual matches), preceding epoch strength anchors, matched venue where available and 16 draws per match. Independent fixtures do not validate longitudinal morale. Figures rounded; sample draws are not additional real results.

| Sample/model | Goals/game | Home wins | Draws | Margin ≥3 |
|---|---:|---:|---:|---:|
| Club observed | 2.781 | 45.99% | 24.07% | 15.95% |
| Club v5 | 2.790 | 41.85% | 25.18% | 16.10% |
| Club v6 | 2.805 | 42.04% | 24.82% | 16.15% |
| National observed | 2.409 | 50.93% | 26.39% | 20.07% |
| National legacy | 2.744 | 44.70% | 22.00% | 21.07% |
| National shared-v1 | 2.747 | 43.56% | 22.35% | 20.66% |

Mixed results, especially national home wins; do not switch production defaults. Tactical matrix uses eight plans (six existing presets plus all-positive and all-negative), all ordered pairs, equal ratings and 320 paired seeds: 20,480 matches per policy. Points/game range v5 1.325–1.376, v6 1.288–1.374; all-aggressive 1.376→1.288. This is a limited team-level stress sample, not proof no exploit exists. Five neutral strength gaps test 2,000 seeds each plus same-seed home matches; v6 home win shares at −400/−200/0/+200/+400 are 5.05/14.50/37.75/64.50/81.40%. Goal/card/shot consistency, saved kickoff journal, fixed-score edit and recovery regressions also pass.

### Runtime/determinism

Node/Vite SSR, same machine and scenario, three runs per policy, GC before each timeline run. Historical combined 2026 start was deliberately excluded from national timing after it produced zero newly played matches because of strict historical holds. National benchmark uses **fictional 2032–33** shared calendar (996 played); club July 2026–June 2028 ENG.1/2 background (1,878 simulated games, no rosters, V9). Timing excludes clone, validation and hashing; peak RSS includes Vite and both scenarios in the process, not heap or browser memory.

| Workload | Retained policy | Experimental |
|---|---:|---:|
| 20,480 team-level tactical games, median | 65 ms | 122 ms |
| 4,304 independent national games, one run | 821 ms | 1,238 ms |
| 996 national calendar games, median | 325 ms | 750 ms |
| 1,878 club calendar games, median | 212 ms | 220 ms |
| Process peak RSS (KiB) | 1,416,048 | 1,234,336 |

Within each policy all three timeline result hashes were identical, and round-trip validation passed; different policies intentionally produce different simulated outcomes. Peak RSS is a single process observation per policy, not a memory regression verdict. National runtime and calibration are activation blockers. Retain prior performance workstream improvements; optimize AI selection and workload lookups before default activation. Browser checks blocked by localhost `EPERM`, not a measured browser performance result.

## Club fixture replay during finalisation · 2026-12-28

Base 888e738d, macOS arm64 Node 26.15.0 Vite SSR. CPU profile of a detailed season showed assignRoles and lineup work dominating repeated fixture replay. Reproduce with the scripts/combinedWorkerProtocol.mjs database and changeCombined setup, July 2026, ENG.1 ESP.1 ITA.1 FRA.1 GER.1 detailed, real squads, seed 19, V9, fixed id benchmark and saved 1. Time three synchronous advances of the same begun timeline through 2027-06-30, excluding load and hashing. Median (range), seconds:

| Phase | Base | Per-club replay |
| --- | --- | --- |
| Finalising club results to first national calendar callback | 3.72 (3.64–3.91) | 1.89 (1.78–1.91) |
| Full combined advance | 5.48 (5.28–5.80) | 2.89 (2.74–3.04) |

Full timeline JSON SHA-256 matched all six runs (6c44add4…3d55). January 2026 club-only through December with the same settings also matched (78c67f2c…e20c). Browser, storage and heap not measured.

## All playable · 2026-12-28

Node 26.15.0 Vite SSR, ClubDatabase via built public files. Use the Selection All playable preset, resolveSelection, prepareSimulation with real-only squads, current V9 seed 19. Advance one year from July 2026 Club + National through June 30 2027. Single runs during QA, excluding setup, disk save and rendering. 386 playable competitions (195 numbered tiers), 395 loaded, 819 editions.

- Both original 888e738d and 0477fa3b exhausted the Elo replay limit. Earlier Russian Cup entrants depended on spring league positions. Using the same opening-field draw on both sides, background took 26.29 s with baseline coaching.ts and 23.24 s with fixture reuse. Identical edition JSON SHA-256 2d2bf5bcf687db88402e405b63f576b22f3b8b8983f7dd20f9c76dc77545aec3, 79,150 scored fixtures including history.
- All playable set to Detailed with 2,151 real squads took 170.82 s, including 26.52 s to project the first half-year, 20 rebuild passes, 79,148 scored fixtures. Edition hash 4f61b3d9…9e56. January 2026 club-only background through December finished in 12.63 s. Timings are local observations with concurrent QA.

## 1.5.1 · Lightweight club match retention

Baseline `06e08667` (pre-change July trace) and paired Detailed/Lightweight runs on the candidate with the policy disabled/enabled, Node 26.15.0 on the same Mac. Seed 19, ENG.1 + ENG.2 selected (existing linked pyramid), identical dated real rosters and V8 ratings, advance to July 2027. ENG.1 stays Detailed while ENG.2 and automatic background leagues use Lightweight. Three samples per mode; time is median, RSS is process high-water mark including Vite/SSR overhead. Commands: `node --expose-gc scripts/clubLightweightBench.mjs 2026-01-01` and again with `--lightweight`; repeat for `2026-07-01`. Logs in `../qa-151-lightweight/`.

| Metric | Jan Detailed | Jan Lightweight | Jul Detailed | Jul Lightweight |
|---|---:|---:|---:|---:|
| Serialized engine state | 11,149,275 B | 6,970,721 B (-37.5%) | 8,160,293 B | 4,941,453 B (-39.4%) |
| JSON serialization | 31.62 ms | 20.69 ms | 28.07 ms | 18.38 ms |
| Calendar advance | 3,752 ms | 3,718 ms | 2,022 ms | 2,012 ms |
| Peak process RSS | 1,156.5 MiB | 1,027.1 MiB | 1,201.2 MiB | 1,031.7 MiB |

Both modes produced identical score/winner and rating history SHA-256 hashes for each anchor. Earlier pre-optimization July compact run advanced in 2.21s versus 1.82s on baseline; skipping discarded award, assist attribution and statistics closed that regression. Main simulation CPU time is effectively unchanged in the final paired measurements; tactical/lineup/availability calculations intentionally still run. These figures are *engine JSON* and process RSS, not IndexedDB storage, physical device, browser render or cold startup. Roster download and computational cost can increase when an explicitly chosen lightweight league was previously team-only; no universal speedup claim. Actual known scorers are kept; unavailable squad data is not invented.

## 1.5.3 · Warm shared-calendar preparation and transfer

Baseline `cb7956da`, seed 19, V9, 15 explicitly selected European top divisions in Lightweight mode (121 January/111 July loaded editions after linked fields). Profiled the real combined-worker handler with cloned messages and a strict IndexedDB storage double: warm committed save, advance the first calendar day. The full reply was 10.02 MB in January and 8.34 MB in July (sum of JSON message sizes, not on-wire bytes). The reply transfer alone consumed approximately 30/27 ms, with a large immutable origin repeatedly cloned.

The worker now reuses exact-reference origin packs, engine options or their immutable roster/reserve fields, unchanged edition positions and an unchanged national calendar only on a negotiated warm revision. Full reads and changed national calendars retain the normal transfer. The receiver checks the source ID/revision, expected edition count and field omission contract before publishing; the atomic save is unchanged. Earlier browser-owned preparation now reports the actual data-load or worker startup stage rather than the generic Preparing timeline. No scoring, seeded draws, storage schema or pruning change.

`node --expose-gc scripts/combinedTimelineTransferBench.mjs 2026-01-01` and again with `--reuse`; repeat July. Three samples per mode, median, macOS arm64 Node 26.15.0:

| Measurement | January full | January reuse | July full | July reuse |
|---|---:|---:|---:|---:|
| Full handler elapsed (ms) | 63.6 | 42.2 | 132.9 | 110.4 |
| Transfer phase (ms) | 29.8 | 1.3 | 27.2 | 13.9 |
| Structured-clone work (ms) | 27.9 | 1.1 | 25.2 | 11.6 |
| Reply JSON size (MB) | 10.02 | 0.226 | 8.34 | 4.41 |
| Process peak RSS (MiB) | 1,153 | 1,174 | 1,338 | 1,161 |

January calendar unchanged, July national results changed. Both scenarios independently reconstructed the exact persisted club snapshot and current national calendar; full stored SHA-256 matched each baseline/candidate sample. `node scripts/combinedWorkerProtocol.mjs` additionally checked full cold-read equality, exact revision and invalid-count rejection, strict commit receipts and stale-tab rejection. Logs `../qa-153-timeline/perf-*.log`. The process high-water mark includes SSR, test storage, and benchmark validation; it does not establish a browser memory improvement. Worker-model latency excludes disk I/O, browser scheduling and rendering; cold startup and full simulation CPU are not optimized by this transport change. Actual Chrome/Safari end-to-end timing is not claimed.

Single larger probe: repeat July with `--all` and `--all --reuse` (386 selected competitions, 395 packs and 413 editions after first-day advancement; all eligible leagues Lightweight, feeder-only pools retained). Same complete stored/view hash `f5d498a5…e29f`. Full worker-model elapsed 902.7 → 801.1 ms, transfer 105.0 → 53.6 ms, structured-clone work 102.7 → 51.2 ms, reply JSON size 38.30 → 17.95 MB. Process RSS 1,556 → 1,615 MiB. One observation per mode, not a median or measured simulation CPU improvement; logs `perf-all-{baseline,candidate}.log`.

## 1.6.0 · Wide-selection save startup (bulk release transport)

Baseline `2d8b3873` (match-performance integration on `2bbd4a16`), payload `da6f05bf`, macOS arm64, Node 26.15.0. `BENCH_RTT=120 node --expose-gc scripts/clubStartupBench.mjs 2026-07-01 --all` instruments the actual loader, preparation and combined worker, with the existing cloned IndexedDB storage double and a fixed artificial wait per requested file. July seed 19 V9, 445 selected competitions, 482 editions. Earlier baseline used the original per-file loader; `--individual` on candidate exercises missing-bulk fallback as a control (includes two failed bulk requests). One observation per build/latency; startup stage sum includes save, transfer, verification/serialization overhead, not browser rendering or real user network.

| Model | Before | After |
|---|---:|---:|
| 120 ms artificial per-request latency, load + prepare | 5.95 s | 0.56 s |
| 120 ms startup model (including combined worker) | 7.36 s | 1.95 s |
| 500 ms artificial latency, load + prepare | 25.15 s | 1.82 s |
| 500 ms startup model | 27.34 s | 3.97 s |
| Successful startup data requests (120 ms) | 373 | 3 |
| Uncompressed requested data (120 ms) | 8.503 MB | 8.510 MB |

Exact full saved snapshot hash matched all July runs (`fabe8134814f…`); January 538 selections/555 editions also matched the canonical per-file preparation and persisted view. Above threshold (48 requested codes/slices), use optional build-generated core and deduplicated roster aggregates; existing per-member validators, selected order, source checks, original individual files and prior database versions remain intact. Missing aggregate falls back to original transport; malformed content fails. The two dates add 19.66 MB uncompressed derived static files to the public distribution, validated against source files during release packaging. Peak process RSS for the 120 ms probe was 1,472 → 1,578 MiB (single observations), not browser heap; no memory improvement claimed. Real network conditions, compression, UI rendering and Safari have not been measured. Logs `../qa-160-start-performance/`.

## T2 calendar reads

Node 26.15, Vite SSR, seed 1701, background ENG.1 / ENG.2 / SWE.1, half-year-v9. Create using the c0-18 core packs, then completeDomesticSeason for the opening English year. Median of 11 performance.now() samples of effectiveClubState on a fresh shallow state copy was 3.33 ms (Jan 2026) and 2.92 ms (Jul 2026). Repeating on the same snapshot with the weak cache or reading an untouched initial state took under 0.01 ms. These are read times only. First access with pending scores rebuilds competition formats across loaded seasons, so large multi-season views can cost more. No extra reports or standings are serialized.

## 1.6.0 calendar integration vs 1.5.3 · 2026-12-29

Compared 14c4d72c with e18cf78b plus T2 1fb61699 and T3 48374ad6 after conflict resolution. macOS arm64, Node 26.15.0, Vite SSR, same dependencies. Two processes per case with version order reversed on the second pass, three samples each including the first. Times are median [range] in ms. Concurrent QA may affect timings.

| Workload | 1.5.3 | Integrated | Highest process RSS MiB, before → after |
|---|---:|---:|---:|
| National 2032, 996 fixtures | 321 [284–437] | 344 [307–512] | 1,044 → 1,266 (joint national and club process) |
| ENG.1/2 July 2026 to July 2028, 1,878 fixtures | 227.5 [197–249] | 250 [226–279] | same process |
| Combined Jan 1, 2026 | 36.4 [34.7–40.0] | 42.7 [40.0–47.6] | 1,170 → 1,280 |
| Combined Jul 1, 2026 | 135.8 [116.4–148.4] | 148.5 [140.3–161.4] | 1,265 → 1,256 |

- Run `node --expose-gc scripts/sharedMatchTimelineBench.mjs legacy` (seed 1506). Validation passed and all six runs matched across versions for both world and club state SHA-256 (08257316 and a6ab44f5 prefixes).
- Run `node --expose-gc scripts/combinedTimelineTransferBench.mjs 2026-01-01 --reuse`, then repeat with 2026-07-01 (seed 19, 15 selected leagues). Opening-day worker handler includes cloned storage and transfer, excludes browser rendering and disk. Reconstructed snapshot and national view matched storage every time. Stored hashes were stable within each version and differed between versions (Jan 1f4c8b4c → bda2feec, Jul e2ab1f03 → b07df189). Reply bytes rose from 225,805 to 356,346 and 4,405,897 to 4,433,755 respectively. Median pre-save time rose from 7.6 to 10.0 ms and 87.3 to 97.7 ms. Profile pre-save work and January reply contents before tuning. RSS includes test setup and validation.
- Adding `--all` in July verified exact reconstruction at scale in one run each. Selection grew from 386 to 444 competitions and 413 to 481 editions. Handler time was 944.6 → 1,095.6 ms and peak RSS 1,454 → 1,364 MiB. The larger workload prevents attributing this difference to calendar code alone.

## 1.6.0 calendar performance fixes · 2026-12-30

Same Mac, Node 26.15.0, Vite SSR, 1.5.3 `14c4d72c`, integrated `580d43ef` and the optimized tree in this commit. Ran the two commands above with the same seeds and both Combined dates. Three independent processes per case per version, three samples each including the first. Rotated version order (old/pre/new, new/old/pre, pre/new/old), sequential runs. Median [range] in ms. The earlier six-run 7–17% gap varied on retest, especially for national and club. Use these paired measurements for comparison.

| Workload | 1.5.3 | Integrated | Optimized | Highest RSS MiB, old/pre/new |
| --- | ---: | ---: | ---: | ---: |
| National 2032 | 326 [302–488] | 336 [314–520] | 288 [257–438] | 1236 / 1256 / 1261 |
| Club through July 2028 | 237 [218–262] | 256 [219–283] | 236 [206–281] | same joint process |
| Combined Jan, 15 selected | 42.4 [36.4–53.9] | 44.5 [40.2–51.3] | 39.6 [37.5–46.8] | 1274 / 1271 / 1268 |
| Combined July, 15 selected | 136.3 [124.1–145.8] | 160.7 [145.8–183.4] | 36.9 [35.1–47.5] | 1279 / 1296 / 1258 |

- Inspector CPU sampling at 150 μs across nine national advances identified repeated bid scoring and rest checks. Hoisting invariant bid assessments and indexing blocked days reduced inclusive openYear samples from 3,039 to 671 and preserved ballot arithmetic and RNG order. Club CPU profiling (`node --cpu-prof --expose-gc scripts/sharedMatchTimelineBench.mjs legacy`) showed Calendar.game self time 175→137 ms after sharing day reservations and narrowing lookup work. Club latency is at parity within variation.
- January changed only 16 fixtures in two editions. Share league rules and opening ledgers per batch, read single-window Elo directly, and reuse immutable role lists. A separate 100-advance January compute probe fell from 4.15 to 3.19 ms per call. Worker replies use exact previous-revision references for ratings and unchanged fixture rows. January reply 356,346→40,959 bytes, median transfer 1.7→0.3 ms. July had zero due games and 111 identical editions. Reuse those domestic editions inside the settlement period with no edits or policy changes. July compute 106.6→3.4 ms, reply 4,433,755→154,371 bytes. Save cloning dominates both optimized Combined cases. This models worker + structured clone, excluding disk and rendering.
- All replay assertions and snapshot/calendar reconstruction checks passed. All 27 national and club runs per workload retained the same hashes (08257316, a6ab44f5). Both Combined stored hashes matched the prior 1.6.0 per start (bda2feec, b07df189). Separate migration probe loaded January and July Combined records generated by both prior commits, validated, advanced through day 10 directly and via a storage round trip after day 1, and compared the full club and national states.
- July `--reuse --all` scale check (one sample each). 1.5.3 had 386 selections/413 editions at 856 ms. The two 1.6.0 builds had 444 selections/481 editions and identical stored hashes (015cfa5d), 975→924 ms. Full global admission logic still runs here. Different catalogues prevent a like-for-like comparison.

## Integrated calendar follow-up · 2026-12-30

Benchmarked the requested `d0a7da32` separately. The fix builds on its successor `900b1aeb` to preserve national fixture order and save ownership. Same Mac arm64, Node 26.15.0, shared dependencies and Vite SSR. Use the commands and seeds above from each checkout. Five sequential rotations, each revision in each position once, three samples per process including the first. Median [range] in ms. Combined times include simulated storage and worker transfer, excluding disk and rendering.

| Workload | 1.5.3 14c4d72c | a29f2307 | d0a7da32 | 900b1aeb | Fixed |
|---|---:|---:|---:|---:|---:|
| National 2032 | 371.0 [296.0–666.0] | 311.0 [260.0–507.0] | 304.0 [250.0–450.0] | 267.0 [237.0–421.0] | 321.0 [249.0–515.0] |
| Club to July 2028 | 254.0 [205.0–328.0] | 245.0 [220.0–283.0] | 242.0 [210.0–310.0] | 223.0 [199.0–285.0] | 244.0 [197.0–333.0] |
| Combined Jan | 40.5 [36.5–52.5] | 39.1 [35.9–48.6] | 40.1 [35.3–46.0] | 40.7 [36.1–55.3] | 41.3 [35.1–68.0] |
| Combined July | 132.1 [122.9–182.2] | 37.3 [33.9–43.8] | 38.3 [35.6–47.6] | 37.5 [34.7–47.5] | 38.5 [33.5–56.5] |
| July full catalogue | 883.8 [863.1–963.7] | 998.8 [921.2–1065.2] | 979.2 [966.0–1121.1] | 936.2 [875.8–963.0] | 794.2 [784.1–850.2] |

- Full catalogue uses the updated runner from this checkout against each working directory, `node --expose-gc scripts/combinedTimelineTransferBench.mjs 2026-07-01 --reuse --all --samples=5` (one process per revision). Selection counts 386 / 444 / 445 / 445 / 445. Only the last three share identical stored state. Median compute fell from 746.5 to 609.6 ms vs 900b1aeb. A separate five-sample pass before tuning measured 876 / 846 / 878 / 916 ms, so differences between earlier versions varied.
- Inspector at 150 μs around three full July `changeCombined` advances from the same open save showed repeated fixture scheduling, including irrelevant cup lookups and repeated weekday and ranking work. Index FA reservations by date, check cup edition membership before building pairing keys, derive weekdays from UTC offsets and hoist coefficient lists out of the comparator. Inclusive schedule samples fell from 5,943 to 4,140. No change to admission, historical cutoffs, RNG or persistence.
- Maximum process RSS MiB in table order, including setup and validation. National + Club 1243 / 1254 / 1154 / 1245 / 1173, January 1251 / 1261 / 1269 / 1298 / 1254, July 1273 / 1267 / 1321 / 1369 / 1250, full catalogue 2031 / 2035 / 1916 / 1831 / 1988. Full catalogue RSS varied across processes (2021 on the earlier 900b1aeb run). No retained-heap improvement inferred.
- Timing varied even on untouched national code. A second check paired two persistent Node processes, one warmup then 12 pairs per workload. Alternated which process ran first, waiting before each runner's GC and timing section. Median individual paired elapsed changes below, negative is faster. January is approximately at parity, with save cloning dominating both 15-selection cases.

| Fixed vs | National | Club | Combined Jan | Combined July |
|---|---:|---:|---:|---:|
| 1.5.3 | −18.2% | −8.0% | −1.7% | −69.9% |
| a29f2307 | −0.9% | −5.0% | −0.8% | 0.0% |
| d0a7da32 | −0.5% | −7.4% | −0.6% | −1.0% |
| 900b1aeb | +3.4% | −0.4% | 0.0% | −1.0% |

National and Club hashes matched across all revisions (08257316, a6ab44f5). Combined hashes matched all 1.6.0 revisions for both 15-selection starts (bda2feec, b07df189), and all three 445-selection builds at scale (01130f5d). The migration probe above passed January and July records from all four earlier revisions. Direct vs resumed states matched, with identical before/after hashes for all eight saves.
