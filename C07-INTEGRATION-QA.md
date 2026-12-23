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

## Browser acceptance and release limitation

The initial browser attempts in this restricted worktree encountered EPERM.
Independent local browser verification subsequently passed all 13 suites on
the exact C0.7 candidate b87259e, including mobile and IndexedDB. The additional
C4.5.3 Gibraltar checks and public/private HTTP asset checks also passed. See
[C07-BROWSER-QA.md](C07-BROWSER-QA.md) for the detailed receipt. The public
build intentionally excludes private club data; public redistribution still
requires a cleared data and asset bundle.
No private data is committed, and no changes are pushed, deployed or merged
into main.
