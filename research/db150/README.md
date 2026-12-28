# FootballSim 1.5.0 private research database

See the [I2, I3 and I5 handoff](HANDOFF.md) and [association results](handoff.csv) for the
current checkpoint. The [artwork candidates](private-art.csv) are private and held for review.

Open FootballSim-1.5.0.sqlite read-only. From repository root, rebuild with
`python3 -B research/db150/build.py` and check with `python3 -B research/db150/validate.py`.
Python 3.10+ with SQLite. Run with assertions enabled. The first line in revisions.txt is the shared
1.4.2 parent. Remaining lines pin eight research trees, copied without changes. UEFA West uses
the committed handoff only. The club-data, club engine and global seed paths also match 69840c24.
No runtime registration, saved-game conversion or asset redistribution.

## Reading the database

* club stores the preferred name and home affiliation. identity maps all raw keys including historical
  keys to the research ID. seed_id links UUIDs. alias labels are observations, never globally unique.
  crosswalk.csv includes regional continuity, Wellington Phoenix across OFC and AFC, explicit
  legacy keys, adjudicated links and 31 candidate continuity links. The latter require unique same-association names,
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
* [Membership decisions](membership-decisions.json) reconcile 15 simultaneous league and feeder
  cases across ARG, YEM, JAM, MDV and VIE. Source claims remain in observation. The rejected
  placement is removed only for the indicated date. overlap.csv is now empty. dated_membership
  additionally requires baseline evidence or a documented source or bound at the cutoff.
  [Identity decisions](identity-decisions.json) and the [identity review](IDENTITY-HANDOFF.md)
  preserve separate reserve identities, the remaining nine review sets and 33 held keys.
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
zero-based field j and club k. Append caf/regional-delta.json additions to the original array for indexing. addition-ids.json freezes the association and label mapping.
New club lists require independent opening-date evidence. field_review stores exceptions from review-notes.json.
Two Costa Rican and two Congolese superseded places remain in observation only. Bolivia's departmental
leagues run alongside national competition and Tahiti's second phase follows the first, so those
combinations are excluded from simultaneous league conflict counts. retired.json preserves the old
Portuguese keys. Western continuity links refer to 2026 entrants only. Historical labels remain in alias.

The supplemental inputs also include conmebol/supplement.json (south-extra) and
global-clubs/ofc/supplement.json (pacific-extra). The retained competition scope includes
England through tier 8 and Italian Serie D. Brazilian Série C and D are feeder evidence.
See [access and movement](pathways.csv) and [dated fields](fields.csv). Pool depth
reflects regional evidence and the agreed target, subject to the documented field gaps.

## Open dependencies

gaps.csv preserves earlier reports. Use [handoff.csv](handoff.csv) and [current notes](HANDOFF.md)
to review each host. Follow open field and identity holds before integration. Observe publication
cutoffs and confirm licensing, reserve status, provincial allocation and source rights for each edition.

## Feeder streams

After rebuilding the database run `python3 -B research/db150/feeder_audit.py` to refresh
[stream checks](feeder-audit.csv). Evidence for unlinked and uneven fields is in
[feeder-notes.json](feeder-notes.json). Distinguish published allocations, actual appearances
and edition-specific eligibility before using those counts.

## Artwork

See [logo audit](logos/README.md) for the private 1.5.0 catalogue, provenance,
coverage by tier, clearance limits and optional optimized pack. The competition
manifest includes new artwork. Club additions stay in the research database.
