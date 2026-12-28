# FootballSim 1.5.0 database checkpoint

Branch `codex/150-database-cloud`. Verified private SQLite payload `2a2483ef` on `88cf9287`.
The worktree ran locally because the cloud executor was unavailable. Use the eight commits in
[revisions.txt](revisions.txt) and the [geography pins](geography/inputs.json). Both UEFA branches
had later uncommitted files. Reconcile those after their owners freeze and validate a new handoff.
The optional verifier needs local Git history, including the baseline and regional objects.

## Coverage and activation holds

| Start | Host systems | Distinct clubs | Feeders | Clubs with at least one dated placement |
| --- | ---: | ---: | ---: | ---: |
| 1 January 2026 | 145 | 17,057 | 8,886 | 3,812 |
| 1 July 2026 | 145 | 16,796 | 8,573 | 3,309 |

The [association handoff](handoff.csv) has two rows for each of 222 headings. The professional
OFC field is a separate host. [Fields](fields.csv) lists each observed competition, its groups,
role and distinct clubs. [Coverage](coverage.csv) also shows empty starts for observed tier/role
combinations. Generic reserve pools are separate. Counts include retrospective and provisional
evidence. A club can appear under several hosts, in successive stages or in a parallel system.
The dated column measures clubs with at least one dated report. It cannot certify a complete field.

### Regional review

| Workstream | Evidence and outstanding checks |
| --- | --- |
| UEFA West | England tier 8 has 176 clubs and Italy tier 4 has 162 at each start. Use the dated feeder field, licensing and regional allocation evidence. Review vacancies and lateral allocations. |
| UEFA East | Preserve parent and development restrictions. Resolve county qualification in Hungary, incomplete Greek and Bosnian feeder groups and edition licences. |
| AFC East | Keep Japanese transition and regional finals separate. Review K5 pathways, registry holds and incomplete second-phase fields. North Korea has January only. |
| AFC West | Afghanistan has July only. Confirm Yemen's second tier and Turkmenistan's zones. Read the licence category before applying any decision. |
| CAF | South Africa has 197 and 204 third-tier clubs. Coverage is partial. Review the combined-name dispute, Congolese reinstatements, Egyptian regional admissions and Sudan's qualifying dates. |
| Concacaf | Preserve closed systems, affiliate and reserve restrictions. Confirm Costa Rica group D, January regional teams in Honduras and lower fields in El Salvador and Trinidad and Tobago. |
| CONMEBOL | Brazil A/B are the playable scope. C/D are feeder only, with 20 and 96 clubs at each start. Keep state competitions parallel. Review Bolivia's partial departments, Ecuadorian qualification and Colombia's inconsistent tables. |
| OFC | Preserve the professional circuit separately. Solomon Islands and PNG local observations are archived. Check Vanuatu's regional reach, Solomon Islands pathways and the Tahiti second phase. |

Review [field exceptions](review-notes.json), [regional limitations](gaps.csv), the per-host review column
and the [identity handoff](IDENTITY-HANDOFF.md) together. The original gap lists predate the supplements.
Four Greek pairs and five Danish squad cases are resolved in the next two checkpoints. The 23 excluded raw keys include retired placements and registry holds.
All 15 prior cross-competition cases have a sourced [decision](membership-decisions.json). Raw observations survive.
The overlap test concerns competing league or feeder placements. Sudan's Elite stage, for example, repeats
earlier group participants. Qualification, state and feeder entries do not establish independent playable leagues.

## I2 · Strength evidence

Join `strength_evidence` on club_id. The 939 provider observations cover 530 clubs. Keep the original
system, value, source, provisional flags, observation date and publication evidence together.
785 ranking records and 2,841 performance rows are separate inputs. Preserve edition, points deductions,
shootouts and incomplete stage indicators where recorded. Do not use a ranking as an Elo observation.

[Cutoff review](rating-review.csv) covers both starts. The `rating_review` view retains individual locators.
405 January and 785 July reports have observations on or before the start with unverified publication timing.
The other observations are later or lack a precise day. Check provider terms and historical availability
before calibration. Preserve approved ratings and rerun the I2 crosswalk against the new club IDs.
No date filter authorizes automatic application. Keep estimated priors in the I2 workstream.

## I3 · Profiles and geography

Read `venue_evidence` with detail, edition and locator. Profile records come from the frozen baseline
and the geography handoff. Separate club city from ground location. 7,343 IDs have a ground name,
3,031 a city, 5,852 a location, 5,243 a capacity and 258 a coordinate pair. Coverage overlaps.
These are distinct IDs with an observation anywhere in the research period. Inspect source dates,
coordinateSource, capacitySource, basis, kind, from and until. A tournament host or an undated
ground reference cannot confirm a permanent home. Travel areas are estimates, including old placements.
Join the German [jurisdictions](geography/federations.json) by the dated pool index.
Use family, edition, host and subgroup for reserve and regional checks. The 582 affiliation rows
include regional parent evidence and review flags. Require explicit eligibility before applying movement.

## I5 · Competition access and artwork

Use `dated_membership` for cutoff review and `evidence_rows` for provenance. Keep retrospective
fields apart from dated decisions. [Pathways](pathways.csv) preserves association notes, source keys
and exceptions. Compare the previous UEFA review with the current edition. Resolve regional references in
the adjacent evidence or sources files. An unconfirmed boundary stays closed. Check `club_evidence`
categories access, affiliation and licence against regional exceptions. Consult [coverage](coverage.csv)
for seasonal changes. Calendar fixtures, qualification, licences and cup invitations require independent checks.

The [mapping audit](logos/README.md) describes the original private pack. [Staging](private-art.csv)
lists 1,212 entity claims over 1,136 unique originals. It includes historical and review-only variants.
35 originals already have a WebP in the pinned pack. Among unresolved links there are 625 club leads
including 560 private previews, plus 11 direct competition-code matches. Check organizer fallbacks,
edition, identity, author, attribution, trademark and redistribution separately. Retain rights metadata and
source URLs with every file. All new candidates stay private. Check all earlier catalogue references under their original attribution and reuse terms.
The private pack command uses macOS sips to thumbnail large rasters and preserves originals whenever smaller.
The 25,002,604-byte preview pack contains 304 thumbnails and 797 retained originals.
The manifest reuses the earlier WebP catalogue and references untouched vectors as private originals.

## Verification

Use a clean checkout of this branch with the pinned Git objects, Python 3.10+ and SQLite JSON support.
The optional pack arguments point to private folders outside Git. For a fresh preview, run
`python3 -B research/db150/logos/private_pack.py ../private-preview` on macOS before the last check.

```sh
python3 -B research/db150/build.py
python3 -B research/db150/validate.py
python3 -B research/db150/logos/validate.py ../150-logo-pack-final
python3 -B research/db150/logos/check_sources.py
python3 -B research/db150/check_handoff.py ../private-preview
git diff --exit-code HEAD -- research/db150
```

The isolated checkout reproduced the committed database and reports byte for byte. The checks compare
every prior seed link and raw ID, allow documented placement changes, verify first-day evidence,
check all 444 handoff rows, and validate both asset inventories. SHA-256 of the SQLite file at
`2a2483ef` is `c407e809a1022d643a534f1e52b2cabcadd753cb8ee059d532b3a59476782320`.
The eight regional checks used their submitted catalogues. Regional scripts that assume the
original competition-logo registry used disposable copies with that registry restored.
Recheck the regional pins after any input refresh. Keep this data private and out of the web package.
Full mixed runtime and browser QA belongs at the integration freeze.
