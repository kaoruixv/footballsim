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
  crosswalk.csv contains 36 West continuity links, Wellington Phoenix across OFC and AFC, eight explicit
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
  licensing and promotion still apply. held excludes 41 identity/registry candidates from date mappings.
  review.csv lists 16 unresolved same-name sets, including possible reserves and local namesakes.
* coverage.csv counts distinct clubs by host system, tier, role and date. Counts include retrospective,
  provisional and overlapping edition evidence. Fields count competition/group pairs, including stages.
  Zero means no mapped evidence. Blank tier keeps state, parallel, regional or other special fields
  without asserting a national ladder. OFC is a professional competition host and KIR/TUV are
  reference-only associates. The host count is not a count of FIFA associations. Do not sum clubs
  across roles. pool_counts.csv covers the original reserve pools separately. Playoffs are not feeders.
  R6 cup evidence remains archived. Qualification and other non-league research stays in source trees.

## Open dependencies

gaps.csv combines regional limitations with Eastern UEFA audit rows. Check the region-specific coverage
manifests for partial groups even where totals are positive. July has no mapped fields for ALG, ANG,
BRU, CIV, COD, EGY, GHA, MAR, MNG, NGA, PRK, RSA, SEN, TAN, TPE, TUN and ZAM. Germany has 35 then
11 feeder groups and France four then two. Bolivia lacks a separate mapped third-tier feeder field.
Brazil has 27 state fields. Ecuador provincial rosters, Colombia and Venezuela amateur fields, Honduras
regional pools, Turkmenistan and Vanuatu regional coverage remain incomplete. No automatic feeder path
is assumed in Qatar, Papua New Guinea or Solomon Islands. Verify licenses, historical cutoffs,
reserve relationships, and cross-association registration before any runtime use.
