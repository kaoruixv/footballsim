# CONMEBOL research archive · 27 December 2026

Base 7d6f040e on the 1.4.2 launcher worktree. This package is an offline import for research. It has no engine registration, release changes or effective-date authority. Do not feed year-end outcomes into January or July saves.

## Import and verification

Run `python3 research/conmebol/verify.py` from the repository root with Python 3.10+. The verifier rebuilds in a temporary directory, compares bytes, checks club references, stages, R6 identities and European ID collisions. Run `python3 research/conmebol/build.py` after editing the tables. Review name or location changes against ids.json before extending it. An explicit --extend-lock admits new keys only. Renames require moving the existing mapping with the same ID. New IDs follow the UUIDv5 and hash scheme in scripts/importGlobalClubs.py with disambiguated names.

Load archive.json as UTF-8 JSON. Join clubs on club_id, competitions on competition_id and evidence keys against sources. Retain existing R6 rows and metadata when IDs match. The archive includes 92 existing IDs and 1,368 additional IDs, of which ten have 2025 evidence only. The 2025 Brazil and Argentina top-flight fields already live in R6. The 422 historical rows supplement them. Check historical_fields in manifest.json for exactly which seasons were extracted. Group and venue are edition-specific, with a single listed ground where several were used. Missing fields are unknown. A count match tests the list size only.

Use qualification_evidence as an audit ledger. All 47 Libertadores initial entries match the existing R6 participant set. Do not append duplicates or replace known_by. Sudamericana contains the 44 domestic entries. Later transfers from Libertadores are outside this table. The two manuals are sCOx and CS. The stage and domestic route evidence is lib and sud. The 185 recorded ranking values are CONMEBOL points issued 15 December 2025, with ties allowed. No observed Elo or new estimates are supplied. Club crest_directory keys point to official team directories for discovery. Individual file availability, ownership and redistribution remain unverified. No art is included.

## Reading the fields

- field.tsv contains sourced names and memberships. BRA4 includes the qualifying route. All 27 state lists are parallel competitions with national_overlap for reconciliation. State registration alone does not establish entitlement to Série D. State cup winners are represented when in the 2026 national field. Separate state cup pools and 2027 allocations are unresolved.
- ARG4f captures the 332 participants in the 91 zones that fed Federal A 2026. The four promoted clubs retain one ID each across the transition. Do not infer a second season or route all relegated teams back to the same tournament.
- BOL2 region identifies the preliminary group, route the departmental or provincial slot, and group the national draw for the 24 survivors. Three non-starters are omitted. Departmental qualifiers are covered, full local leagues are not. ECU3 covers the national zonal stage only.
- COL3 records the 221 group-table entries, despite 219 in the summary. Hold the pool for reconciliation. Sixteen withdrawals, eight expulsions and one endorsed entry are marked separately. The Tigres entry represents Monarca under endorsement, distinct from the professional side. The COL3 notes document these affiliations. VEN3 covers five named teams across three states only. No automatic professional admission is assumed for either amateur competition.
- structure.tsv describes competition pathways and domestic cups. It is research, not an executable rulebook. Consult source IDs for edition-specific exceptions. Promotion, reserve eligibility, licences, pass-downs, temporal cutoffs and club continuity following licence sales require confirmation before enabling future access. Historical-only IDs do not imply dissolution. No new fixtures, badges or players were generated.

## Evidence quality

Sources are indexed by URL in sources.json. Federation regulations, official draws and organizer reports are preferred for rules. Season tables, including Wikipedia, and local reports supply many membership and stadium facts. A secondary field is not equivalent to a licensing decision. Review reuse rights before publication. The raw 2026 ranking extract in ranking.tsv includes historical participants outside the target region. Only mapped CONMEBOL rows enter the archive.
