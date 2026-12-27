# FootballSim 1.5.0 private research database

Open FootballSim-1.5.0.sqlite read-only. From repository root, rebuild with
`python3 -B research/db150/build.py` and check with `python3 -B research/db150/validate.py`.
Python 3.10+ with SQLite. Run with assertions enabled. The first line in revisions.txt is the shared
1.4.2 parent. Remaining lines pin eight research trees, copied without changes. UEFA West uses
the committed handoff only. The club-data, club engine and global seed paths also match 69840c24.
No runtime registration, saved-game conversion or asset redistribution.

## Reading the database

* club stores the preferred name and home affiliation. identity maps all raw keys including historical
  keys to the research ID. seed_id links UUIDs. alias labels are observations, never globally unique.
  crosswalk.csv contains 78 West continuity links, Wellington Phoenix across OFC and AFC, eight explicit
  legacy keys, and 31 candidate continuity links. The latter require unique same-association names,
  nonoverlapping dates and an R3 key in Greece, Romania, Wales or Northern Ireland. They are reversible
  research links. Do not rewrite saves or combine first and reserve team records by name.
* observation has one record per source row. evidence_rows maps these to dates. membership combines
  matching reports by date, ID, competition, edition and group. Join evidence_rows on those columns
  for raw keys, dates, status and provenance. A ref with a numeric suffix uses a zero-based row in
  west/west.json memberships, uefa-east/members.jsonl, afc-east/region.json, afc-west/regional.json,
  caf/caf.json, concacaf/memberships.jsonl, conmebol/archive.json, or global-clubs/ofc/delta.json.
  conmebol-history uses historical_memberships. prior and associate use global-clubs/ofc/context.json.
  R6 uses global-clubs/competition_memberships.csv. Baseline refs point to repo files. Companion files
  retain source credits, exceptions, affiliation flags and licensing details.
* January maps to 2025/26 and Clausura, July to 2026/27 and Apertura. Calendar 2026 maps to both
  starts for retrospective season coverage. Japan's transition tournaments are January only.
  Neither season membership nor a dated observation proves eligibility on opening day. Do not use
  these research tables directly in simulation. Unverified dates stay unverified. No expired
  season is rolled forward to fill a gap.
* overlap.csv flags 15 club/start combinations across ARG, YEM, JAM, MDV and VIE. These may represent
  successive seasons or promotions. uncontested excludes them. dated_membership additionally requires
  a baseline record or dated source or conservative known-by bound by the start. Regional holds on
  licensing and promotion still apply. held excludes 41 identity/registry candidates and 13 retired Portuguese placements from date mappings.
  review.csv lists 16 unresolved same-name sets, including possible reserves and local namesakes.
* coverage.csv counts distinct clubs by host system, tier, role and date. Counts include retrospective,
  provisional and overlapping edition evidence. Fields count competition/group pairs, including stages.
  Zero means no mapped evidence. Blank tier keeps state, parallel, regional or other special fields
  without asserting a national ladder. OFC is a professional competition host and KIR/TUV are
  reference-only associates. The host count is not a count of FIFA associations. Do not sum clubs
  across roles. pool_counts.csv covers the original reserve pools separately. Playoffs are not feeders.
  R6 cup evidence remains archived. Qualification and other non-league research stays in source trees.

## Association audit · 27 December 2026

associations.csv compares the 222 domestic headings in the [competition index](https://en.wikipedia.org/wiki/List_of_association_football_competitions)
with mapped evidence. index.json records the checklist and workstream assignments.
143 headings have domestic or associate fields at both starts, Afghanistan only in July and North Korea only
in January. The other 77 include systems outside the expansion targets, registration holds and Liechtenstein.
OFC Pro appears separately in coverage.csv. Empty columns list observed tier/role combinations with
zero mapped clubs for that date. They include seasonal format changes. A blank review or a positive
count does not certify a full roster or imply promotion rights.

additions.json contains supplemental fields and source URLs. Each additions:j:k observation refers to
zero-based field j and club k. addition-ids.json freezes the association and label mapping.
All supplemental evidence is retrospective. field_review stores exceptions from review-notes.json.
Two Costa Rican and two Congolese superseded places remain in observation only. Bolivia's departmental
leagues run alongside national competition and Tahiti's second phase follows the first, so those
combinations are excluded from simultaneous league conflict counts. retired.json preserves the old
Portuguese keys. Western continuity links refer to 2026 entrants only. Historical labels remain in alias.

## Open dependencies

gaps.csv preserves regional reports as received, including limitations later addressed here.
Use associations.csv and coverage.csv for current counts, then consult field_review and the regional
manifests for partial fields. All 14 CAF targets have July top-flight evidence. The five priority second
tiers have 112 clubs in total. July feeder evidence covers 501 clubs across 13 CAF targets.
South African provinces remain partial, DR Congo admissions provisional and Sudan's December draw
does not establish either starting pool. Check Egyptian regional completeness and licensing.

Other incomplete pools include Honduras, El Salvador, Trinidad and Tobago, Bangladesh, Sri Lanka,
Yemen, Turkmenistan, Bolivia, Ecuador and Tahiti. Vanuatu's opening cup does not establish its league.
American Samoa lacks a mapped field and Northern Mariana Islands entries remain on registry hold.
Check reserve relationships, historical cutoffs and cross-association registration before runtime use.

## Artwork

See [logo audit](logos/README.md) for the private 1.5.0 catalogue, provenance,
coverage by tier, clearance limits and optional optimized pack. The competition
manifest includes new artwork. Club additions stay in the research database.
