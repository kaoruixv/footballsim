# Football Simulator integration QA

Local branch `codex/c06-c45-5c-c5a-careers` combines C4.5 (585b442), Workshop 5C (78a4646), C5A (f3bed2e) and the national careers change (c112759 picked as 35028f9). The unrelated map work is excluded.

## Private data and builds

Run `npm run clubs:prepare` with the extracted sibling club-c0-6/club-c0/build and the prepared C0.2 through C0.5 sibling checkouts listed in scripts/prepareClubs.py. Alternatively pass the build directory and a directory containing c0-2 through c0-5 to that script. Raw research data and generated packs stay local. Run `npm run build`, `npm run build:private` and `npm run test:c5a:release`. The public build excludes private club files.

The importer prioritizes published Elo over duplicate estimates. This intentionally changes the original C0.6 pack fingerprints. Ability percentiles and research coefficients remain reference data. C4.5 retains repeated historical hosts where the number of meetings permits it. The Gibraltar regression checks that both games survive without an extra meeting.

## Verification

- Both builds and release separation passed. A fresh import matched the private build byte for byte.
- Both starts passed with 433 packs and 12,552 historical results in total. Workshop copied all 433 packs. Club foundation, bridge, integration, C4, C4.5, expansion, 5B and 5C checks passed.
- Four full catalogue runs through June 2036 covered 9,846 completed editions and 2,476,987 fixtures. Ten pilot runs also passed.
- Three seeded background and managed checks matched a separate 585b442 checkout with the same venue fix and C0.6 data. Migration checks passed for C0.2 through C0.5 on both dates. Saves generated with the older engines matched through June 2029.
- National catalogue and career checks, engine, editions, timelines, match laws and replay passed.
- All 13 browser suites passed in local headless Chrome with loopback access. This includes Workshop, clubs, 5B, C5A, mobile, saves, timelines, accessibility, tables, playback, editions, match laws and performance.
- Workshop format copies use the source timeline's rules. The July Gibraltar regression verifies 125 fixtures under C4 and 135 under C4.5, full points carry and a single championship trophy. Browser checks at 320, 390 and 1280 CSS pixels verified the fixture counts, JSON round trips, preserved omission notices, deterministic replay and unchanged club saves.
