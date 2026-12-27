# CAF research overlay · 27 December 2026

Built against FootballSim 1.4.2 at `7d6f040e` and its R6 global-v1 registry. This directory is independent of the runtime. The delivery consists of `caf.json` and its SHA-256 and coverage manifest in `coverage.json`. All other files support regeneration and review.

## 1.5.0 follow-up

Apply `regional-delta.json` after the original overlay and db150 additions. Merge its `addition_ids` into the association-scoped crosswalk only if existing values agree. Append the additions once. These are retrospective edition memberships, not evidence available on 1 July. The new identity records retain R6 seeds. The 15 July groups supplement the three already in db150. The January KZN-B row supersedes the original Ditlou hold. Use the distinct scoped names for Ditlou and Spartans. The North West status transfer remains disputed. No new Sudan start list or complete historical DR Congo pool was established.

The 48 additional T2 stadium rows include listed names for review. Ranking tables are independent evidence, not Elo. The 14 CAF positions are reported by iDiski Times, and 20 separate ISFHS observations cover the year ending October 2026. Do not sum the scales or use them for either earlier start.

`logo-manifest.json` covers the R6 overlay, the membership index from db150 at 975278e2 and this supplement. Multi-tier clubs count once per tier. `integration-assets.json` references 35 club and 14 competition files from the separate ac143c5f integration payload, including two organizer fallbacks. These files have no documented redistribution grant. Existing files take priority over alternate source pages. The five locally staged previews have source licence claims and credits in the manifest. Check uploader authority and trademark permissions before release. Parent links reuse existing files without copying them. Discovery links are not asset licences. Cup and super cup keys are proposed regional IDs where no integration ID exists. Coverage is limited to the listed competition inventory. CAF event branding remains withheld under section 5.1 of its terms.

Run the original build and validation first, followed by `python3 -B extend.py` and `python3 -B validate_delta.py /path/to/150-database`. The latter checks both starts in memory against the original integration snapshot, before the additions are applied. It verifies referenced and local file hashes and requires the separate integration checkout. It does not modify that checkout.

## Using the original data

Run from this directory with Python 3.10 or later.

```sh
python3 -B build.py
python3 -B validate.py
```

The second command imports an additive CSV projection through a temporary copy of the unchanged R6 importer and compares the result with the existing database. It leaves production files alone. It checks existing IDs, qualification and champion history, new keys, associations and deduplication. The projection preserves an existing membership when the same club, competition and season already exist. It flattens Sudan's stages, omits scheduled and provisional memberships, and retains CAF entries as participation evidence only. The full JSON preserves stage, group, provenance and profile detail.

- Join by the keys of `clubs` (engine IDs). Use `seed_id` in R6 CSVs. Keep `ids.json` stable through name corrections by moving the existing mapping. Honour `reuse` and `insert`. Keep `stage` records out of national-registry imports. Zanzibar is a separate CAF entrant without an R6 nation code.
- Read `memberships` as edition evidence. `simulated` and `feeder` specify requested depth. A place in a table does not establish a licence, a right to promotion, or eligibility in another season. No Jan/Jul save snapshot is asserted. The import test uses the research date as a conservative availability bound.
- Use `competitions` for the edition-specific sporting paths and known cup inventory. Null or missing information is unknown. Table notes describe the source table before subsequent playoff decisions. Egypt's first table precedes the split. Congo's second tier is interim. Sudan's Elite stage reuses six IDs and substitutes the two senior sides for their reserves. Conflicting reported places in Tanzania and Northern Cape B are blank.
- `continental_entries` covers initial CL and CC fields for 2025/26 and 2026/27. CAF announcements `caf25` and `caf` confirm totals. The four secondary entrant tables supply names and reported routes. A club may qualify through a title, a cup, a league position or a replacement berth. Do not infer future pass-down rules. CAF's licensing notice `lic` documents the separate licence requirement. Individual licence awards and later withdrawals remain unverified.
- `caf_ranking_2025` stores published CAF points and positions for matched identities. No conversion to Elo. Stadiums are reported season venues, including shared and temporary grounds. Club pages are leads for crest research only. No artwork or permissions are supplied. Review source and image rights before redistribution.
- Source tuples contain URL, publisher or credited author, and optional revision date. RSSSF data credited by country to the listed compilers and the Rec.Sport.Soccer Statistics Foundation. Wikipedia contributor credits follow each linked article's history. Source keys refer to the snapshot in `evidence.json` or `profiles.json`. Table tuples use association, tier, pool, local row reference, name, note, reported position, optional source override. Row references locate the captured evidence and may change on live pages. Native-script names are retained where no reviewed English alias exists.

## Outstanding coverage

See `coverage.json` for all held rows, including explicit exclusions. Missing or disputed pools must remain closed to automatic allocation. DR Congo lacks complete regional tables. Sudan covers only the December penultimate qualifying draw. The separate supplement resolves KZN Ditlou and records the North West dispute. Morocco's amateur table is provisional. Cup inventory, per-club licensing, venues, crest leads and rating evidence are partial. No fixtures were constructed.
