# Private C0.5, C4 and 5B integration

Use codex/club-c05-c4-5b-verified in work/verified-c05. The first merge (210011e) combined the C0.5 importer on 5B (08bfa8f) with C4 (7d76f57). Unrelated national squad edits in work/qa-c05 were left in place and are excluded. The verified branch includes the congestion fix and additional regression tests.

## Local data

C0.5 ZIP SHA-256 4c72b45c09a5dfcf22bc07f6f84a9f53b37f72b64b12a657cbf9bb9574ac91da. Keep the database, images and generated dist private. The build, badges and original crest inputs matched the archive. Use the locked npm dependencies and run npm run clubs:prepare with the extracted club-c0 under ../club-c0-5. Provide prepared c0-2, c0-3 and c0-4 directories under the public/clubs directories of sibling club-integration, club-c3a and combined-qa respectively. Alternatively pass the absolute C0.5 build path and a parent of all three legacy directories to scripts/prepareClubs.py. Subsequent imports can reuse the validated legacy cache.

- Both dates retain 433 packs and 9,278 historical results in total. Additional research scores, disputed records and incomplete fixture candidates remain outside official standings. C4-COVERAGE.md describes the simulated rules and partial coverage.
- January and July have 837 and 547 clubs with evidence, 16,044 and 9,709 domestic Transfermarkt observations, 1,112 and 939 previous-close ratings and 420 and 253 calibrated dated estimates respectively. The two dates overlap. The private importer stages 2,126 crests after review exclusions.
- Current evidence is separate from confirmed registration. Detailed management uses scoped Transfermarkt references when no dated squad file exists. A later move, duplicate ID or observation on or after the selected start date excludes a player from this fallback. Match reports and EFL labels remain reference-only. Positions or abilities may be estimated. Started simulations retain their inputs. Old previews use pinned core packs and reserves. Supplemental displays use the latest assets for the selected historical date.

## Checks

Repeat import matched production data byte for byte. TypeScript and Vite passed with large chunk warnings. Run test:clubs, test:clubs:c4, test:clubs:expansion, test:clubs:catalogue-long, test:clubs:long, test:5b, test:timelines, test:engine, test:editions and replay using npm run. Run node scripts/clubMigration.mjs with each legacy path. Both dates passed those three comparisons. The national suite included 625 audits, 273 editions and 100,000 match-law simulations.

The C0.5 January seed 729 produced a Q1 return leg between Torpedo Kutaisi and HJK with no shared rest window in 60 days. The calendar now looks until season end and warns on delays over 14 days. Long postponements remain possible. The new test also rejects a date beyond season end. Four catalogue projections through June 2036 covered 9,478 completed editions and 2,418,001 fixtures. Ten smaller pilot projections covered 1,250 editions and 442,153 fixtures. Counts across suites overlap. The 5B suite includes an evidence-only Bulgarian team with JSON replay and 5,000 managed finals.

All browser suites including mobile, IndexedDB and performance preview were blocked on loopback listen EPERM. Rerun test:clubs:browser, test:5b:browser, test:timelines:browser, test:mobile, test:performance and the other Browser.mjs checks in an environment permitting a local preview. No public hosting or redistribution was performed.

The 5B benchmark against ../combined-qa ran 100,000 matches per engine and mode. Default result hashes matched the pre-5B club and national baselines. Managed mean goals were 2.40345 for clubs and 2.64050 for national teams.
