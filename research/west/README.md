# Western Europe membership staging

Branch `codex/expansion-uefa-west` uses local 1.4.2 launcher commit `7d6f040e7082b99aa8d408fa73085753cd652aa0`. Club data and club engine directories have no changes against local QA commit `69840c24`. DNS prevented downloading the separate final verified archive. Compare its core packs and ID registry before integration.

The research import is private. It is suitable for loading into a staging database. It does not activate any competition. The simulation must continue to use its existing packs until licence, eligibility, geographic placement and start-date evidence are resolved. No fixtures, results, players, logos or ratings have been generated.

## Observed membership

Each pair gives the league total through the requested tier and the feeder total. Counts are observations, including reserve sides, not certified entry quotas. The manifest gives the group and membership breakdown per tier, distinguishes existing league and feeder rows, and counts fallback records. Both reserve.json lists are fallback selections already present in league packs for the ten countries. They are not additional feeder entrants.

| Association | Through | Feeder | January league / feeder | July league / feeder |
|---|---:|---:|---:|---:|
| England | 8 | 9 | 428 / 318 | 428 / 317 |
| Germany | 5 | 6 | 383 / 587 | 386 / 188 |
| France | 5 | 6 | 213 / 56 | 214 / 28 |
| Spain | 5 | 6 | 496 / 134 | 496 / 136 |
| Italy | 4 | 5 | 262 / 471 | 262 / 463 |
| Portugal | 4 | 5 | 112 / 139 | 112 / 132 |
| Netherlands | 5 | 6 | 156 / 112 | 156 / 14 |
| Belgium | 4 | 5 | 111 / 65 | 111 / 65 |
| Switzerland | 4 | 5 | 88 / 14 | 88 / 14 |
| Austria | 3 | 4 | 77 / 16 | 91 / 142 |

July additions restoring January levels cover AUT.3 (63), FRA.4 (49), ITA.4 (162), NED.4 (36), SUI.3 (18) and SUI.4 (48). No January field was copied forward. Germany's 14 existing fifth-tier groups retain the exact R3 feeder IDs in both seasons. The 2026/27 Austrian Süd sections count teams only once. The northern field reflects the [Oedt withdrawal](https://www.ligaportal.at/regionalliga-nord/allgemein/13818-breaking-askoe-oedt-spielt-in-der-saison-2026-27-nicht-in-der-regionalliga), and the association evidence is recorded in pathways.json. Numeric levels keep their meaning through the French renaming.

## Import and limits

1. Verify the SHA-256 against manifest.json. Load west.json as UTF-8 JSON. Load clubs by opaque ID and groups by snapshot/competition, then memberships by group and ID. Use the label for the source spelling. Country denotes the competition system, which may differ from the club's home association.
2. Preserve original IDs in saves. New keys depend on the association and normalized identity, never the snapshot or rating. Keep aliases.json and existing mappings when refreshing labels. A cross-season continuityId joins reviewed variants while retaining both original IDs. returnIndex supplies the observed division and ID per date. When a club drops out, keep its identity and last placement for a possible return. Recheck the destination group and licence before readmission. No future movement is asserted.
3. Groups point to the source for every row. The input lists freeze the facts collected on 27 December 2026. Season tables, FA allocation references, KNVB schedules, regional notices and federation lists have different publication dates. Treat every expansion row as retrospective. In particular the [KNVB release](https://www.knvb.nl/node/71973) was on 3 July. Do not expose later exits or use them to determine earlier outcomes. The Swiss January Group 5 citation identifies the Südostschweiz issue of 20 March 2026, page 16. Its original signed delivery URL was temporary. Group sizes alone do not establish historical eligibility.
4. Eligibility null means unknown and blocks automatic admission. Family records from reserveIdentities.json remain authoritative within their dated scope. Review candidates are suggestions only. Unclassified does not prove senior status. Never infer an individual licence, reserve exemption or cup place from a standings row. Use pathways.json with R3-ASSOCIATIONS.md, R3-OBERLIGA.md and R4-RESERVES.md. These are research notes, not exhaustive annual rule tables. See gaps.json for incomplete regions and issues.
5. Rating evidence is copied from dated core records only. Missing values remain unknown. Do not apply a later rating to an earlier start. venueReference is a reported ground and optional locality from the same season source. Consult profileGrounds and club-data/profiles/verified-grounds.json for provider URLs and dated history. A ground is not a confirmed match venue. crestReference points only to an existing C0.18 file or registry parent fallback. It confers no reuse rights. No external crest licences or individual ratings for new identities were established.
6. The staging file includes the original packs' membership as well as additions. Use groups.baseline to separate core, R3 feeder and added rows. Importing all rows on top of an existing catalogue would double-count the baseline. The 36 continuity links are a first pass. Similar-name review is not exhaustive, especially where sources abbreviate names. Keep Swiss FC and SV Schaffhausen and Spanish Ourense sides separate.

## Reproduction

Run from the repository root with Python 3.10+ and assertions enabled.

```sh
python3 research/west/build.py --check
python3 research/west/validate.py
```

Omit --check to regenerate west.json and manifest.json from the tracked inputs. validate.py checks a disposable SQLite import, all original numeric league pack IDs, membership uniqueness, reference integrity, historical cutoffs on ratings, eligibility holds and return lookups. It does not certify the completeness of a federation's list or test the FootballSim engine.
