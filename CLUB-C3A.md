# C3A · Club database migration

Local QA branch `codex/club-c3a` starts at `c25616d`. The C1 save schema and C2 engine and rules are unchanged. C0.3 is a private research release. Keep both `public/clubs` and the resulting `dist` private. The repository ignores both.

## Prepare a clean checkout

Use the locked Node dependencies, Python 3.10+ and the extracted FootballSim-C0.3-UEFA-2026 archive. Keep the sibling input/crest-files directory next to build. With no argument the importer uses ../club-c0-3/build. Use a fresh worktree to avoid packaging older private releases alongside this one.

```sh
npm ci
npm run clubs:prepare -- /path/to/club-c0/build
npm run build
npm run test:clubs
npm run test:clubs:long
npm run test:engine
npm run test:editions
```

Install Playwright locally or set PLAYWRIGHT_MODULE to its index.mjs and CHROME_BIN to a Chromium executable. The browser tests serve the production build on loopback.

```sh
npm run test:clubs:browser
npm run test:mobile
npm run test:performance
node scripts/clubProfile.mjs
```

Choose **Enable club mode**, a date, then ENG.1. In the timeline choose **Clubs**, switch the league to **Detailed** and expand **Squad** or **Player observations**.

| Opening evidence | 1 January 2026 | 1 July 2026 |
| --- | ---: | ---: |
| Sourced competitions | 239 | 173 |
| Clubs | 3,579 | 2,610 |
| Earlier results | 6,027 | 2,485 |
| Clubs with dated squad references | 473 | 474 |
| FC26 player IDs | 13,146 | 13,174 |
| Premier League senior list entries | 455 | 443 |
| Clubs with match observations | 68 | 267 |
| Provider or archive ratings | 1,197 | 1,071 |
| Dated calibrated estimates | 199 | 150 |
| Seasonal estimates used | 185 | 74 |
| Low-confidence simulation seeds | 1,998 | 1,315 |

July also retains the generated FA Cup option. Support for playing competitions is still determined by C2. Membership-only packs can include retrospective participants.

## Historical and save boundaries

- The immutable opening date selects every pack, even after season rollover. Senior lists were published on 12 September 2025 and 5 February 2026 respectively. FC26 references are from 19 September 2025. Match appearances are a third independent source. None establishes the full registered squad on opening day. Undated FM26 and later editions are excluded. Player information is for display only. Transfers, player ability and contracts are outside C3A.
- The rating order follows the table above. Native EloFootball scores stay on their own scale. C3A uses supplied league priors, including result adjustments where available, as the final fallback for new simulations. This can change new seeded outcomes. Published ratings stay intact.
- Schema 1 saves keep their original database tag and embedded data. Older previews reconstruct seasonal-only estimates for missing dependencies and the UEFA reserve. Existing C0.2 saves retain observations and initials without retrofitting the new profiles. Unknown database versions fail validation. National storage is independent.
- Opening club mode requests only the date index. Core packs load in batches of eight. Squad and observation files require detailed mode and an explicit selection. A workspace holds up to 32 catalogue and detail promises keyed by date and path. Failed requests are evicted and closing the workspace cancels outstanding requests. Player lists stay outside saves.
- Both dates share 1,855 local crests. The importer checks byte counts and SHA-256 and withholds ambiguous identity links. Missing, disputed and failed images use initials. No external crest requests are made. Rights and historical crest versions are unverified.

## Updating the database

1. Validate the extracted research release using its own validator. Preserve the previous prepared directory outside public. Check changes in the source schema, player source dates, ID mappings, rating provenance and rights.
2. Update the version in src/club/release.json and adapt scripts/prepareClubs.py, the runtime validators, accepted save versions, labels and regression fixtures to the new contract. The manifest controls the staging and runtime path. Each date and the shared crest directory have separate digests.
3. Run preparation. It rejects duplicate JSON keys, duplicate FC26 IDs within a start, inconsistent club references, invalid cutoffs and incorrect image hashes. It checks the complete generated file set against the manifest before replacing a release. A digest mismatch prints candidate hashes and leaves the previous output intact. Review changes against the source before recording new hashes. Run preparation twice and require identical results.
4. For this migration, run `node scripts/clubMigration.mjs /path/to/prepared/c0-2`. It compares all core data except estimates and added profiles, then checks that opening an old preview yields exactly the previous simulation inputs and state for both starts. Extend this comparison with explicit ID mappings if a later release changes identities. Avoid joining on names.
5. Rerun the regression and profiling commands above in clean worktrees for both builds. Keep generated data and browser profiles outside commits.

## Local measurements

Five fresh Chrome contexts per production build on the same machine, using scripts/clubProfile.mjs for both revisions. Times are medians per phase including Playwright interaction and UI readiness. Memory is median live JavaScript heap after forced GC at the end of each phase. It excludes decoded images and browser process memory. The measurements cover the default January start. Small timing differences are within run-to-run variation.

| Metric | C0.2 at c25616d | C0.3 |
| --- | ---: | ---: |
| Home ready | 391 ms | 375 ms |
| Enable clubs to catalogue | 96 ms | 101 ms |
| Create ENG.1 to saved preview | 81 ms | 69 ms |
| Home heap | 21,348,928 B | 21,389,336 B |
| Catalogue heap | 22,926,584 B | 22,937,572 B |
| Preview heap | 23,134,096 B | 23,179,844 B |
| Deferred ClubApp gzip | 24.30 kB | 26.07 kB |
| Private club assets on disk | 3,883,954 B | 81,671,389 B |
| Complete uncompressed dist | 22,251,417 B | 100,044,541 B |

Crests account for 73,752,432 bytes. They load lazily in the Clubs view. Neither the home screen nor the catalogue downloads the image library. Vite still reports existing large chunks.

## Verification

The staged source matched the supplied ZIP across 5,815 checked files. Both imports matched the reviewed manifest. Cross-release comparisons passed for all 412 competition packs and both legacy preview starts. Club foundation, competition, bridge, integration and ten long simulations through June 2036 passed. National engine, editions, mobile, performance and the access, edition, laws, playback, tables and full save browser scripts passed.

The club browser suite passed at 360 and 1280 pixels, including forced crest failures, lazy squad retrieval, cache reuse, IndexedDB reload and national journal isolation. The foundation suite validated all 947 dated squad files.
