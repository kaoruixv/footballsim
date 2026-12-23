# Local integration of C0.4, C3A, C3B and Stage 5A

The source branches are C3A 104fb10, C3B 49d5727 and 5A 9cd8207. C0.4 is an external private research package. Its ZIP SHA-256 is 6cc54cd7e1af3aa1cb1a0fb1b9fefc2a7f49ec38854d5d20c1c2967bf2578083. Keep the generated public/clubs and dist directories private. Crest reuse rights are unresolved.

## Reproduce

Use the locked npm dependencies. Extract C0.4 to ../club-c0-4/club-c0. Keep prepared C0.2 and C0.3 directories in the sibling club-integration and club-c3a checkouts under public/clubs. To build these from scratch, use each checkout's clubs:prepare command with its corresponding absolute research build path. For custom locations pass the C0.4 build directory and a folder containing the two prepared c0-2 and c0-3 folders as arguments to prepareClubs.py.

```sh
npm run clubs:prepare
npm run build
npm run test:clubs
npm run test:clubs:expansion
npm run test:clubs:long
node scripts/clubMigration.mjs ../club-integration/public/clubs/c0-2
node scripts/clubMigration.mjs ../club-c3a/public/clubs/c0-3
npm run test:timelines
npm run test:engine
npm run test:editions
npm run replay
```

The importer verifies pinned digests before replacement. Subsequent preparation can reuse the validated legacy input cache. Older previews request their own core packs and reserves for linked simulations. Started simulations use embedded data. Supplementary squad, observation and crest views use current assets for the original start date.

## Scope and checks

- The two starts cover 245 and 188 sourced packs, 6,793 and 2,485 historical results, and 473 and 474 dated squad files. The observation view retains separate source records for 7,600 and 6,458 Transfermarkt players. Appearances cannot establish current registration. The importer preserves the ARM.2 and AZE.2 July display names and flags the two conflicting IDs for review.
- See C3B-COVERAGE.md for the regenerated matrix. The older C3B handoff describes the C0.2 baseline. Domestic rules remain provisional. 27 domestic entries per start remain historical only.
- Four catalogue runs through June 2029 checked 849,166 fixtures across 2,716 completed editions. Ten pilot runs through June 2036 checked 442,135 archived fixtures across 1,250 editions. Both legacy comparisons passed for both dates. Repeat preparation matched the built data byte for byte.
- Browser checks could not start in this sandbox. Local preview listen returned EPERM and a direct Chrome launch exited. With a permitted local preview and PLAYWRIGHT_MODULE and CHROME_BIN configured, run test:clubs:browser, test:timelines:browser, test:mobile and test:performance via npm. Also run the access, edition, laws, playback, tables and save Browser.mjs scripts. Confirm actual IndexedDB reload, mode switching and overflow on narrow screens. Vite still warns about large chunks.
- National timelines, engine checks, 625 audit runs, 273 completed editions, 100,000 match-law simulations and replay passed. The non-browser profiling script completed before the preview restriction.
