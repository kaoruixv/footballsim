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

This checklist applies to the tested candidate `b87259e`. The later shared
start-date change at `40e9270` needs separate verification if included in a
release candidate.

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
- [ ] Obtain clearance before redistributing the private club database and crest
  assets publicly.

Browser coverage used desktop Chrome and mobile emulation. Physical-device and
screen-reader coverage remain unverified.
