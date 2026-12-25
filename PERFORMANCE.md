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
