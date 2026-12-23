# Milestone 4B release checks

The comparison uses local production builds of 11ac39a and 4d2658e with the same approved ratings. The reference environment is the available Apple Silicon Mac running headless Chrome. Timing depends on device load. The size check counts first-party JavaScript and excludes fonts, analytics, CSS and later downloads.

| Measurement | Before | Beta 0.7.32 |
|---|---:|---:|
| Initial JS, gzip bytes | 1,873,219 | 1,084,039 |
| Median navigation to save controls, three cold profiles | 307 ms | 199 ms |
| Median of five batches of 500 England–Brazil friendlies | 149 ms | 138 ms |
| Same test with a four-association union | 280 ms | 168 ms |
| Heap after collection, fifth map and archive cycle | 36,076 KiB | 36,543 KiB |
| Heap after collection, sixth cycle | 36,104 KiB | 36,570 KiB |

The initial download fell 42.1%. Full fixture checksums matched in both seeded comparisons. The sixth cycle retained 466 KiB more than the baseline, with similar growth over the last cycle. Six cycles cannot rule out a leak on longer saves. The main script and map still exceed the bundler's size warning. The map, archive, world editor and guide require a connection the first time their chunks are requested. Save and recovery remain available when a view fails to load.

## Reproducing the checks

1. Run `npm ci` in a fresh checkout, then `npm run build`. Dependencies, compiled assets and the TypeScript cache are local outputs. Check `git status --short` after tests.
2. Run `node scripts/profile.mjs` to measure the initial scripts in the built page and compare deterministic simulation hashes. For a previous revision, copy the same profiling script to that revision's scripts folder.
3. Set `PLAYWRIGHT_MODULE` to an installed Playwright Core entry point and `CHROME_BIN` to a Chrome executable. Run `node scripts/performanceBrowser.mjs`. For the old build use `--baseline` to skip the new budget and retry checks. The test blocks external requests and uses fresh profiles. It measures the scripts requested on launch, exercises map and archive navigation and checks backup access and retry after a failed download.
4. Run `CHECK_PERFORMANCE=1 node scripts/saveBrowser.mjs` on an otherwise idle machine. It checks pause, reload and continuation to 2034. The recorded resume produced 134 visible updates with a maximum gap of 201 ms rounded up. Chrome reported no main-thread task of at least 50 ms during resume. The limits are 500 ms between updates and 200 ms per task. The activity line includes elapsed time while a checkpoint writes. Only completed years increase the saved progress bar.
5. Run `npm run test:engine`, `npm run replay` and `npm run test:editions`. For each of `classic`, `neutral` and `calibrated`, set `MATCH_MODEL` and run `ALL_SEEDS=1 node scripts/advancement.mjs 2`. The two seeds exercise every scheduled or recorded start in the 1904–2100 test range. Custom tournaments have separate shape and calendar checks.

The original save format remains in use. Future results can diverge from older builds when a ballot ties or new host facilities become available before kick-off. A resumed season uses the current rules and the saved seed. No completed result is recalculated by these changes.
