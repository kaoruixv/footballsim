# Performance workflow and benchmark register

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

Club simulations averaged 0.45 fewer goals than observed and produced more scoreless draws. Retain the existing goal model for seeded continuity. Any future recalibration needs a separately versioned policy and out-of-sample tests. Both simulated score hashes are asserted in the benchmark.
