# C0.7 integrated verification

Local branch `codex/c07-latest-integration`. Includes the final C06 integration fix
352a5bf, C4.5 commit 368b78a, Stage 5C source-aware copy commit b625edd and
cherry-picked C5A 0f3feeb and national career revision 4883310. C0.8 is separate.

## Private database

Use `npm run clubs:prepare` with the sibling extracted C0.7 release and staged
C0.2 through C0.6 checkouts. The previous C0.6 runtime is preserved under legacy
for core/reserve requests, including its supplemental reserve inputs. The ZIP
and accompanying files matched their SHA256SUMS. The generated runtime matches
the C0.7 producer's staged files except 60 packs with redundant dated Elo
estimates removed where a published rating exists, as in C0.6. All 2,162 crest
files match. A repeated import matched the private build byte for byte.
The catalogue contains 433 packs and 13,323 historical results, including
771 additional scores relative to C0.6, and 2,107 detail files across the two
starts. Research evidence remains distinguished from verified ratings and
squad registrations.

## Verification

- Both production builds, TypeScript, public/private asset separation, club
  foundation, expansion, C4/C4.5, 5B and Workshop 5C passed.
- The Gibraltar regression covers C4 and C4.5 historical venue reconciliation,
  exact 125/135 Workshop fixture counts, championship and carryover, source
  immutability, and rejection of an extra historical meeting. The Workshop
  also checks C2, C3B and the new C4.5.2/3 rule versions.
- Nine pinned replay workloads passed across C0.5/C4, C0.6/C4.5.1 and
  C0.7/C4.5.3. The three new pins derive from an independent 58bb088 checkout
  with the same venue reconciliation and C0.7 runtime inputs. Legacy migration
  and original engine save replays passed from C0.2 through C0.6.
- National engine, timelines, editions, replay and match laws passed. The
  career expansion has 8,840 sourced player records, of which 6,220 have a
  final-cap year. All 211 current associations have some verified career data.
- Ten pilot runs and four full-catalogue C0.7 runs through June 2036 passed,
  covering 9,864 completed editions and 2,479,752 fixtures in the full runs,
  with no scheduling delays over 14 days. The latest C4.5 source branch also
  independently passed six C0.5 full-catalogue runs through June 2050.
- Exact historical seeded Estonia team outcomes use the original C0.5 inputs.
  Current C0.7 runs use general competition integrity and rollover checks.

## Browser acceptance

All 13 browser suites passed in headless Chrome 159 on the exact C0.7 candidate
`b87259e`. The independent run used an approved loopback preview and isolated
browser profiles after the original sandbox listener returned `EPERM`.
[C07-BROWSER-QA.md](C07-BROWSER-QA.md) records the tested commit, environment,
and results for each suite.

- At 320, 390 and 1280 CSS px, the Gibraltar Workshop copy produced 125 fixtures
  from `club-c4.1` and 135 from `club-c45.1` and the current `club-c45.3`. JSON
  round trips, saved template reload, and seeded replay passed. The source club
  saves stayed unchanged.
- Mobile import, reload and replay passed. The full save suite restored 36
  editions on mobile. IndexedDB checks passed for stale-tab conflicts, 12 club
  branches, worker retry, quota rollback, and national archive recovery.
- Both production previews started without downloading club data. The public
  build contained zero private club files. All six sampled catalogue, core,
  player, crest, and legacy payloads were served only by the private preview.

## Release-readiness checklist

This checklist records the baseline candidate `b87259e` and the independent
verification of the shared-calendar change at `40e9270` detailed below.
The [C0.9 calendar checks](#independent-verification-of-2fbd219) and the
[final career-integrated checks](#career-integrated-c09-candidate) are recorded
against their respective candidates. The [0.8.0 browser acceptance](#080-browser-acceptance)
applies to `8053b5a` on `codex/release-080`.

- [x] Reproduce the prepared C0.7 runtime and preserve C0.2–C0.6 migration inputs.
- [x] Build both production packages and pass the public package check with the
  private inputs staged locally.
- [x] Pass all nine versioned replay checks, legacy save migrations, and the
  national engine and edition regressions.
- [x] Pass the pilot and all-catalogue club simulation checks through June 2036.
- [x] Pass all 13 Chrome browser suites, including Gibraltar Workshop copies,
  mobile save replay and IndexedDB recovery.
- [x] Verify the public/private asset boundary in the packaged files and through
  both local production previews.
- [x] Verify the shared-calendar engine and both production builds at `40e9270`.
- [x] Verify combined timeline creation, advance, IndexedDB reload, branch
  isolation and quota rollback in Chrome at 320 and 1280 CSS px. Cover both
  C0.7 snapshot anchors and the January 2027 run with 70 competitions.
- [x] Pass the final regression on `a80dd0d`, including 57 checks and 20 Chrome
  runs covering Workshop, +1 Year, and the 70-competition calendar.
- [x] Check all 11,341 career records by evidence category, with focused checks
  for final-cap boundaries, documented exceptions, aliases and suspensions.
- [x] Open and continue a combined `a2dd5c0` save with its IDs and 326 played
  fixtures intact. Replay both calendars on `a80dd0d` and verify reload.
- [x] Match all nine legacy club replay pins and verify both production builds
  and the public/private asset boundary on the career-integrated candidate.
- [ ] Obtain clearance before redistributing the private club database and crest
  assets publicly.

Browser coverage used desktop Chrome and mobile emulation. Physical-device and
screen-reader coverage remain unverified.

### 0.8.0 candidate `8053b5a`

- [x] Verify automatic score corrections in Chrome, including affected group
  fixtures and knockout advancement, unchanged unrelated scores, workload
  consistency, and matching reload and repeat-edit results.
- [x] Pass the maintained Chrome acceptance suite, including `+1 Year`, mobile
  save replay, IndexedDB recovery, both Gibraltar formats, the three national
  Workshop copies, and the 70-competition combined timeline.
- [x] Build both production packages. Verify the public release allowlist and
  private asset exclusion in the files and through both local previews.

Remaining coverage and clearance for this candidate

- [ ] Firefox, Safari, physical mobile devices and screen readers remain
  unverified. Chrome coverage used desktop and mobile emulation.
- [ ] Real storage exhaustion and eviction remain unverified. Chrome exercised
  quota rollback and denied storage through fault injection.
- [ ] The GitHub Pages Ubuntu/Node 20 job remains unverified in this local run.
- [ ] Repeat acceptance on a later application candidate before release. The
  subsequent career changes on this branch are outside the `8053b5a` run.
- [ ] Public redistribution of the private C0.9 club database and crests still
  requires clearance. The public package excludes those assets.

## Shared Club + National calendar on C0.7

The local integration branch includes `40e9270`, cherry-picked from
`7de1f2f`. The January 2027 test used seed 19 and covered all 54 UEFA
domestic top flights, 13 tier-two and tier-three entries across England,
France, Germany, Italy and Spain, and the three UEFA club competitions.
The 1 January start uses the July 2026 C0.7 snapshot. The engine preserved
118 published UEFA qualifying ties and simulated the missing results and
subsequent rounds.

| 2026–27 competition | League matches played at 1 January | League matches remaining at 1 January |
| --- | ---: | ---: |
| Champions League | 108 | 36 |
| Europa League | 108 | 36 |
| Conference League | 108 | 0 |

- `npm run test:combined` passed. Both calendars produced the same January
  state whether started directly or replayed from October. Advancing through
  March completed all three rounds of 16 and left eight quarter-final legs
  scheduled in each competition.
- `npm run test:combined:browser -- --full-scope` passed at 320 and 1280 CSS px.
  Both runs selected all 70 competitions, opened each UEFA match view and
  resumed the combined save at 1 April 2027. The standalone Club list kept
  its separate saves.
- The C4.5 checks, all nine pinned replays, both production builds and the
  public package exclusion check passed.

### Independent verification of `40e9270`

A fresh build of `40e92701b7bb3bcb156f84fd1792fd654f965cc8` with the prepared
C0.7 inputs passed `npm run test:combined`, both production builds, and the
public package exclusion check. The engine tests checked published UEFA
dates, replay across a split advance, independent branches, and separate
standalone club starts.

- The committed browser test passed in headless Chrome 159 at 320 and 1280
  CSS px. It created a combined timeline at 1 January 2027, advanced both
  calendars to 1 April, and reopened the revision from IndexedDB. The
  standalone Club picker excluded the combined save.
- The full-scope browser test from `4dedda2` also passed against the
  `40e9270` build at both widths. All 70 selections persisted across reload.
  The Champions League, Europa League and Conference League retained the
  expected league fixture counts and each had 16 played round-of-16 legs
  after the April reload.
- Supplemental IndexedDB checks covered the snapshot boundary. 30 June 2026
  used the January snapshot at 320 px, and 1 July used the July snapshot at
  1280 px. Both club and national payloads matched exactly after reload.
  Each branch advanced independently and reopened with identical saved
  payloads while the source stayed at its earlier revision. An injected quota
  failure preserved both calendars and the save summary, and retry succeeded.

## Shared Club + National calendar on C0.9

The local branch uses C0.9 for new timelines. Run `npm run clubs:prepare`
with the extracted `../club-c0-9/club-c0/build` and the prepared C0.2–C0.7
inputs. The importer also accepts the research build path and a directory
containing the prepared legacy versions. It reuses the verified legacy cache
on subsequent runs if the original directories are unavailable.

| Source snapshot | Competition packs | Recorded results | Player observation files |
| --- | ---: | ---: | ---: |
| 1 January 2026 | 245 | 11,319 | 1,418 |
| 1 July 2026 | 188 | 3,546 | 1,072 |

Independent offline reconstruction reproduced all 4,238 files in the research
build. The app importer preserved the integration branch's rating precedence.
Compared with the producer's runtime, it removed duplicate Elo estimates from
28 January and 32 July files where published ratings already existed. All
other dated data and crest files matched. The integration fingerprints are
recorded in [`src/club/release.json`](src/club/release.json). The private package includes
the dated C0.7 inputs for existing saves, including their player evidence and
reserve clubs.

The 1 January 2027 save used the July 2026 C0.9 snapshot and the same 70
competition codes as the C0.7 check. It retained the same 118 published
qualifying ties. The seed 19 lead-in produced 108 played league-phase games in
each UEFA competition. The Champions League and Europa League had 36 league
fixtures remaining each. The Conference League league phase was complete.
By 1 April each competition had completed 16 round-of-16 legs and scheduled
eight quarter-final legs. Both calendars matched the direct January start
when replayed in steps, and a C0.7 combined save also resumed and matched its
direct replay.

- `npm run test:combined:browser -- --full-scope` passed in Chrome at 320 and
  1280 CSS px. The browser loaded the July C0.9 packs, showed the source
  snapshot and simulated lead-in, and reopened the combined save at 1 April.
- The nine C0.5–C0.7 pinned replays and both snapshots for each supported
  legacy database passed. The C4 and C4.5 Gibraltar Workshop tests produced
  125 and 135 fixtures in Chrome at 320, 390 and 1280 CSS px.
- Both production builds passed. The private club bundle matched the staged
  runtime byte for byte. The public package contained zero private club files.

### Independent verification of `2fbd219`

Verified `2fbd2197b54b585e3ff4a63b56fe79df7f2618d7` from a clean archive
with the staged C0.9 runtime. The tests used headless Chrome 159 in isolated
profiles on loopback.

- [x] **Combined engine and browser reload.** `npm run test:combined` passed
  with 118 published qualifying ties and all three UEFA editions. The
  full-scope browser suite created, advanced and reopened all 70 selections
  at 320 and 1280 CSS px. The April save retained the shared date and
  completed rounds of 16, and the standalone Club picker stayed separate.
- [x] **C0.7 combined save migration.** Created saves in the C0.7 browser build
  from `034aaf8`, then opened them on the same origin under C0.9 with their
  original IndexedDB records. The January snapshot was exercised at 320 px
  and the July snapshot at 1280 px. Both saves retained their original
  database and engine labels and their embedded packs. After advancement,
  the club and national payloads matched the corresponding continuations
  in C0.7 and matched again after reloading under C0.9. Deferred squads and
  player observations used the legacy C0.7 endpoints. The standalone
  C0.7 migration script also passed for both snapshots.
- [x] **Private asset exclusion.** Both production builds and the public
  package check passed with both C0.7 and C0.9 inputs staged. The public build
  contained zero club files. The private build copied all 11,660 files of
  the C0.9 runtime, including nested C0.7 data, byte for byte. A local HTTP
  test confirmed that 11 sampled catalogue, core, reserve, squad, detail
  and crest payloads were available only in the private preview. The
  standalone C0.7 asset root was excluded from both builds.

## Career-integrated C0.9 candidate

The final regression tested `a80dd0d5e60ae721b05d817a8fc6344bd8e5f9f0` on
`codex/c09-careers-0737`. It includes career commits `2fb7d87` from
`7a5f35e` and `a80dd0d` from `bdc0ea8` over the verified `a2dd5c0`
Workshop and shared-calendar base. Both builds used the same prepared C0.9
data. The [career QA receipt](C09-CAREERS-FINAL-QA.md) records 57 passed
checks, including 20 Chrome runs, with exact commands and log paths. The
[Workshop baseline receipt](C09-WORKSHOP-FINAL-QA.md) records the checks at
`a2dd5c0`.

| Career evidence | Records |
| --- | ---: |
| Verified debut and final cap | 8,251 |
| Debut with open end | 2,821 |
| Uncapped for the association | 151 |
| Estimated window without verified debut | 118 |
| **Total non-placeholder records** | **11,341** |

- A combined save created by `a2dd5c0` reopened in the same IndexedDB
  profile. Continuing it preserved the timeline ID, database and engine
  labels, and every stored match payload for the 10 played club fixtures
  and 316 played national fixtures. The club continuation matched the base.
  Candidate replays matched each other in both calendars, including after
  reload.
- Future national selections and scores changed with the revised career
  evidence. For example, Burundi's 2026 lineup used Bonfils-Caleb Bimenyimana
  in the candidate after Saido Berahino's final cap was recorded as 2025.
  These future fixtures replayed deterministically on the candidate.
  All nine pinned club digests matched the baseline.
- The three national Workshop copies produced 30, 112 and 16 fixtures,
  and both Gibraltar archive formats replayed. The `+1Y` test completed
  the saved World Cup once, and the 70-competition shared calendar reopened
  after advancing to April.
- Both production builds passed. The public package contained zero club
  files and served none of the sampled private payloads. The private
  package matched the staged C0.9 runtime and its nested legacy data.

The final run covers Chrome desktop and mobile emulation. Native Safari,
physical devices, screen readers, and independent re-sourcing of every
career record remain outside this receipt.

### C0.8 upgrade decision

Skip a separate C0.8 **application integration** for this candidate. Its data
is cumulative in C0.9, and the C0.8 and C0.9 validation receipts report
byte-identical offline rebuilds. Their baseline SHA-256 chain matches the
archives:

- C0.7: `aade5b617c3287d74d1ac9c50ac0e7fe7a1d5af98a7be3b097b90ea434d18430`
- C0.8: `3bb19c1a973d210d1917356383b020588280483cecddf5df514020344ff9bbb5`
- C0.9: `a50cc8f10e3ac230aa634a3ca78ed06bf5159d97c35c679daa53c6add6e14399`

Read-only comparison of the producer's staged core packs in this handoff
found zero lost competition codes, club memberships, historical result IDs,
or changed existing result bodies at either cutoff, for both C0.7→C0.8
and C0.8→C0.9. The C0.7/8/9 archives passed their ZIP checksum checks.

| Snapshot | Packs | C0.7 results | C0.8 results | C0.9 results | C0.9 detail files |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2026-01-01 | 245 | 10,012 | 11,054 | 11,319 | 1,418 |
| 2026-07-01 | 188 | 3,311 | 3,546 | 3,546 | 1,072 |
| Total | 433 | 13,323 | 14,600 | 14,865 | 2,490 |

C0.9 keeps 2,162 crests. Do not treat the cumulative result counts as a
guarantee of playable formats or complete squad registrations. Preserve the
C0.8 archive for reproducibility. Before omitting C0.8 legacy loader support,
confirm no real C0.8-labelled preview/save was created or exported by a test
checkout; if one exists, stage and pin C0.8 core/reserve inputs and test its
migration too. Never rewrite an older save's database or engine version to
make it pass validation.

The integration importer preserves C0.2–C0.7 and the C0.6/C0.7 supplemental
reserve inputs. C0.9 uses the reviewed dated detail files and keeps
`c09_prior` as context for future editions. The C0.8 research archive remains
available for comparison.

### Calendar semantics and minimum acceptance

The only real club-data snapshots are **1 January and 1 July 2026**.
A **1 January 2027** combined start is a **simulated lead-in from 2026**:
club data anchors at 1 July 2026 and the seeded club engine advances through
31 December 2026. The national world initializes in January 2026 and runs
its own scheduled simulation up to the same first-unplayed-day cursor.
There is no observed 2027 squad, Elo or result snapshot. Explicitly display
the source snapshot date, simulated lead-in and simulated results in the
preview. Do not present the selected date as a historical data cutoff.
The handoff shares a date and commits both worlds together; it does not
implement a transfer market or establish a new seasonal Elo-update policy.

Use these regression gates when retesting a career-integrated candidate:

1. **Combined calendar** — `npm run test:combined`; exact Jan/July anchors,
   June/July boundary selection, non-anchor date, January 2027 simulated
   lead-in, and an advance across the March 2027 international window.
   Verify the same seed with one-step and split advances, inclusive through
   date vs first-unplayed-day convention, both engines advance atomically,
   published UEFA fixture preservation, year rollover, no duplicate team/date
   bookings or future match results, fork immutability, and rejected
   out-of-sync saves. Include detailed England and background linked UEFA
   competitions, and standalone national/club modes unaffected.
2. **Career eligibility** — `node scripts/careerAudit.mjs`, `npm run test:engine`,
   `npm run test:editions`, `npm run test:timelines`, `npm run replay`.
   Check debut/final-cap bounds, verified cap years, uncapped squad selections,
   aliases and incomplete careers without inventing caps. Confirm newer
   evidence does not mutate stored past national match results.
3. **Database, gameplay and saves** — `npm run clubs:prepare`, `npm run clubs:coverage`,
   `npm run test:clubs`, `npm run test:clubs:c45`, `npm run test:clubs:expansion`,
   `npm run test:clubs:catalogue-long`, `npm run test:5b`, `npm run test:5c`.
   Confirm both full catalogues (433 packs, 14,865 historical results) and
   2,490 detail files with date/identity/evidence validation, historical score
   retention, promotion/relegation, UEFA routes and Gibraltar Workshop copies
   (125/135 fixtures). Preserve all original C0.5, C0.6 and C0.7 pinned replay
   workloads with explicit database/ruleset selectors; C0.9 needs independent
   reference runs for new pins, not a blanket replacement of previous digests.
   Run `npm run test:c5a:determinism` and `npm run test:c5a:legacy` with the
   version-aware harness. Run `scripts/clubMigration.mjs` against each
   preserved C0.2–C0.7 staged runtime (C0.8 if required), including linked
   reserve inputs and a C0.7 preview loaded under the new release. Resume
   already-started club and national timelines, import/export and advance an
   already-started combined C0.7 calendar, verify unchanged snapshot/seed/
   checkpoints, and JSON-replay equality with the original engine and
   data. Preserve old stored national facts even if future selection uses
   newly verified career data. Explicitly document any intentional future
   projection change from the new career evidence.
4. **Browser and packaging** — `npm run build`, `npm run build:private` and
   `npm run test:c5a:release` plus all 13 suites in C07-BROWSER-QA.md and the
   new `npm run test:combined:browser` (320 and 1280 px, add 390 px).
   Create January 2027 combined save, confirm simulated lead-in disclosure,
   switch club/national views, advance, reload, reopen, fork, export/import
   and resume from IndexedDB on real desktop/mobile-emulated Chrome; check
   no overflow, console errors, requests for wrong snapshot, or cross-mode
   mutation. Exercise stale tabs/quota rollback and absent-data public
   startup. Check HTTP catalogue/core/detail/squad/crest/legacy access in
   private mode and absence in public mode. Browser EPERM in the integration
   sandbox is not a pass; use the independently permitted local runner used
   for C0.7. Log exact candidate commit and runtime fingerprints.

The candidate-specific C0.9 results above identify the checks run and their coverage.

## 0.8.0 browser acceptance

Independent QA ran a clean archive of
`8053b5a0670db57bfb284a1c8b89162858793854` using the prepared private C0.9
runtime and a fresh lockfile install. All 27 recorded checks passed, including
19 headless Chrome runs. The sandbox returned loopback `EPERM` on the initial
attempt. The approved local runner completed the browser suite in isolated
profiles. The separate 0.7.38 and 0.7.39 changes fall outside this candidate.

- In the maintained AFCON group test, a score correction saved without a
  dialog. All 12 played results reopened with exactly one score changed.
  The managed Euro group test recalculated dependent ratings and preserved
  the other five scores and the original and projected fixture dates.
- In the managed semifinal test, Switzerland replaced Croatia in the final
  against England. The new final produced the champion and the other 49
  scores stayed the same. Both managed cases preserved tournament identity,
  match payloads and workload records across IndexedDB reload and produced
  the same results when the original save was reimported and edited again.
- The parked World Cup completed once on `+1 Year` with played results intact.
  Mobile import, reload and replay passed, and the full save suite restored
  36 editions. The shared calendar advanced to April and reopened with 70
  competitions at 320 and 1280 CSS px. Both Gibraltar archives replayed with
  125 and 135 fixtures, and all three national Workshop copies passed.
- The public build contained zero private club files. The private build
  matched all 11,660 staged club files byte for byte. Only the private preview
  served the 11 sampled current and legacy asset paths. Vite retained its
  large-chunk warnings.

No public-package blocker surfaced within the verified scope. The
[independent browser QA receipt](RELEASE-080-BROWSER-QA.md) records the
commands, log locations and coverage limits.
