# Western Europe membership staging

Branch `codex/expansion-uefa-west` uses local 1.4.2 launcher commit `7d6f040e7082b99aa8d408fa73085753cd652aa0`. Club data and club engine directories have no changes against local QA commit `69840c24`. DNS prevented downloading the separate final verified archive. Compare its core packs and ID registry before integration.

The research import is private. It is suitable for loading into a staging database. It does not activate any competition. The simulation must continue to use its existing packs until licence, eligibility, geographic placement and start-date evidence are resolved. No fixtures, results, players or ratings were generated. See the [private logo manifest and asset guidance](logos/README.md).

## Observed membership

Each pair gives the league total through the requested tier and the feeder total. Counts are observations, including reserve sides, not certified entry quotas. The manifest gives the group and membership breakdown per tier, distinguishes existing league and feeder rows, and counts fallback records. Both reserve.json lists are fallback selections already present in league packs for the ten countries. They are not additional feeder entrants.

| Association | Through | Feeder | January league / feeder | July league / feeder |
|---|---:|---:|---:|---:|
| England | 8 | 9 | 428 / 318 | 428 / 317 |
| Germany | 5 | 6 | 383 / 587 | 386 / 583 |
| France | 5 | 6 | 213 / 318 | 214 / 317 |
| Spain | 5 | 6 | 496 / 545 | 496 / 544 |
| Italy | 4 | 5 | 262 / 471 | 262 / 463 |
| Portugal | 4 | 5 | 112 / 282 | 112 / 284 |
| Netherlands | 5 | 6 | 156 / 112 | 156 / 112 |
| Belgium | 4 | 5 | 111 / 65 | 111 / 65 |
| Switzerland | 4 | 5 | 88 / 70 | 88 / 70 |
| Austria | 3 | 4 | 77 / 140 | 91 / 142 |

July additions restoring January levels cover AUT.3 (63), FRA.4 (49), ITA.4 (162), NED.4 (36), SUI.3 (18) and SUI.4 (48). No January field was copied forward. Germany's 14 existing fifth-tier groups retain the exact R3 feeder IDs in both seasons. The 2026/27 Austrian Süd sections count teams only once. The northern field reflects the [Oedt withdrawal](https://www.ligaportal.at/regionalliga-nord/allgemein/13818-breaking-askoe-oedt-spielt-in-der-saison-2026-27-nicht-in-der-regionalliga), and the association evidence is recorded in pathways.json. Numeric levels keep their meaning through the French renaming.

## Follow-up audit

The schema 2 staging package contains 10,475 dated placements across 630 groups. Of those placements, 5,805 are feeder memberships. Each date contains 183 feeder groups. The manifest reports missing evidence by country and snapshot. Its counts measure coverage of specific fields. A missing licence record may mean a licence is inapplicable, unknown or still under review.

The 166 original review IDs are frozen in initial-review.json from commit 841ff2ca. Of these, 165 remain in scope. Académica OAF B remains documented in reviewed.json because its Coimbra division was below the requested level. The Elite list replaces the previous January table. The full review includes 287 active classifications, in addition to 150 registry records. A classification is an identity decision based on labels, placements and supplementary references where available. It does not certify legal affiliation. The parentByDate field resolves the parent through the original season ID. Ajax amateurs, the Neudorf/Parndorf joint team, independent Málaga Juniors and Nacional’s regional A side have distinct classifications.

Swiss groups 1–4 retain their regional association codes. The Swiss allocation lists Baden without a suffix. Its second team won promotion while the first remained at level 4. The Tasmania Berlin identity note corrects the July core display for this season only. Spanish Ceuta and Melilla routes require separate admission checks. The Melilla C registration in January and B in July are distinct. French coverage includes all 13 metropolitan R1 leagues. No overseas entry or automatic promotion is assumed.

## Import and limits

1. Verify the SHA-256 against manifest.json. Load west.json as UTF-8 JSON. Load clubs by opaque ID and groups by snapshot/competition, then memberships by group and ID. Use the label for the source spelling. Country denotes the competition system, which may differ from the club's home association.
2. Preserve original IDs in saves. New keys depend on the association and normalized identity, never the snapshot or rating. Keep aliases.json and existing mappings when refreshing labels. A cross-season continuityId joins reviewed variants while retaining both original IDs. returnIndex supplies the observed division and ID per date. When a club drops out, keep its identity and last placement for a possible return. Recheck the destination group and licence before readmission. No future movement is asserted.
3. Groups point to the source for every row. The input lists freeze the facts collected on 27 December 2026. Season tables, FA allocation references, KNVB schedules, regional notices and federation lists have different publication dates. Treat every expansion row as retrospective. In particular the [KNVB release](https://www.knvb.nl/node/71973) was on 3 July. Do not expose later exits or use them to determine earlier outcomes. The Swiss January Group 5 citation identifies the Südostschweiz issue of 20 March 2026, page 16. Its original signed delivery URL was temporary. Group sizes alone do not establish historical eligibility.
4. Eligibility null means unknown and blocks automatic admission. Family records from reserveIdentities.json remain authoritative within their dated scope. Unclassified does not prove senior status. Never infer an individual licence, reserve exemption or cup place from a standings row. Use pathways.json with R3-ASSOCIATIONS.md, R3-OBERLIGA.md and R4-RESERVES.md. These are research notes, not exhaustive annual rule tables. See gaps.json for incomplete regions and issues.
5. v8Reference maps snapshot dates to columns of the original V8 row under the same ID. The file digest and 41 approved exceptions are checked. No owner input changes. Core ratingEvidence remains dated. archiveElo stores the archived label and value for the date. eloFootball stores the latest matched observation on or before the cutoff on a separate scale. Both are secondary name-match leads. Do not mix scales, impute missing ratings or reset a returning club.
6. seasonGround records the table name, ground, optional locality and capacity from the same season page. It supplements venueReference. The venueObservation supplement adds 989 season-table entries for England, France and Spain. Across all three fields, 3,054 placements have venue evidence and 2,046 have a reported capacity. Club-name joins require review before scheduling. Another 150 club-level groundLead entries are undated OpenFootball candidates. Preserve the 28 FFF registration pairs as strings. A listed ground does not prove match use or accreditation.
7. crestReference points to a local file, sometimes a parent fallback. Of 1,107 external source links, 799 match exact Git blob content and 308 are filename leads only. Check ownership and rights separately before reuse. The separate [artwork audit](logos/README.md) adds 252 files. Use its review flags and source restrictions before import. Logos from [football-logos.cc](https://football-logos.cc/) require visible credit.
8. decisions.json and licence-supplement.json hold 268 dated decisions across Austria, Germany, Switzerland, Portugal and Belgium. Portuguese admissions include 50 declared grounds across 36 professional entries in 2025/26. They include alternatives and do not confirm match venues. Austrian appeal and penalty notes are evidence only. Austria distinguishes professional licence, admission and amateur permission. German DFL awards are collective, joined to the 36 qualifiers per season. The DFB decision on 1860 concerns tier 3 only. Swiss licence classes and appeals are season-specific. licensing.json is a checklist with sources for all ten systems. No licence decision automatically enables promotion, cup entry or a vacancy.
9. Use groups.baseline to separate original league packs, original German feeders and added rows. Importing every row over an existing catalogue would duplicate clubs. The 149 continuity links include 69 dated English joins from cups/identities.json. Use identityNote.displayName for the current team where supplied. Abbreviations, joint sides and namesakes still warrant review. Keep FC and SV Schaffhausen and the two Ourense clubs separate.

## Additional rating observations

ratingObservations stores 780 secondary readings for 390 IDs. ClubElo uses the day before each start and EloFootball uses a dated post-match reading. Neither is a calibrated replacement for V8. Source pages can be revised. These are date-filtered name matches, with no guarantee of the last match before the cutoff. The new observations reach three IDs previously lacking evidence. A further 4,643 IDs still have no rating evidence in these sources. SC Feyenoord is separate from Feyenoord Rotterdam.

## Reproduction

Run from the repository root with Python 3.10+ and assertions enabled.

```sh
python3 research/west/build.py --check
python3 research/west/logos/audit.py --check
python3 research/west/validate.py
```

Omit --check on both builds to regenerate regional and logo manifests in that order. validate.py checks a disposable SQLite import, all original numeric league pack IDs, membership uniqueness, reference integrity, historical cutoffs on ratings, eligibility holds and return lookups. It does not certify the completeness of a federation's list or test the FootballSim engine.

See the [FA Trophy evidence and UEFA cup inventory](cups/README.md) for dated entries and identity decisions.
