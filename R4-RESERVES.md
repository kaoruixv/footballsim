# R4 · Club families for 1.4.3

Based on 1.4.1 `171045909bf6705a86385b3be23e1449a8d35a6f`. This branch uses the [R3 contracts](R3-CONTRACTS.md) in that commit. No release bump, 1.4.2 dependency, new division, registration database or fixture import.

## What the audit covers

[Association counts](R4-AUDIT.csv) include 55 rows per start, including Liechtenstein's Swiss dependency. The two snapshots contain 4,152 distinct C0.18 club IDs. No ID, rating, pack, result, licence or crest file changed. The [registry](src/engine/club/reserveIdentities.json) keys each side by its existing ID and records the senior ID, ordinal and parent crest extension. It includes 348 C0.18 IDs and 23 distinct German R3 feeder IDs. The latter retain their opaque keys.

| 2026 start | League packs | R3 reserve entries | Newly identified affiliates | Independent academy | R3 feeder sides | Missing first teams |
|---|---:|---:|---:|---:|---:|---:|
| January | 240 | 271 | 18 | 1 | 16 | 0 |
| July | 184 | 214 | 5 | 1 | 21 | 1 |

31 associations have at least one identified side. A zero means none identified in these inputs. The CSV separates youth labels from B/C/D, so use the registry's level for hierarchy. Youth labels describe team identities, without asserting player age limits. The crest fallback count includes feeders. Among league entries, 59 in January and 46 in July can inherit a missing crest. A dedicated badge wins, then the parent's available badge, then initials. C0.18 mappings are disabled on older database versions. A profile shows the parent name when available in the selected packs or catalogue.

The [audit](scripts/clubReserveFramework.mjs) reuses the [legacy catalogue](CLUB-RESERVE-CATALOGUE.json) resolver and same-association C0.18 records plus explicit aliases. It checks both snapshots against the pinned IDs and verifies referenced crest files. Run with `--write` only after reviewing aliases. July lacks UE Santa Coloma. Its January link remains recorded but cannot supply a July league position. Do not merge FC and UE Santa Coloma. Willem II and Ustrem D remain independent.

## Identity evidence

The following official team pages support the added Spanish aliases. [Barça Atlètic](https://www.fcbarcelona.com/en/football/barca-b/players), [Valencia Mestalla](https://www.valenciacf.com/vcf-mestalla), [Valladolid Promesas](https://www.realvalladolid.es/plantilla-real-valladolid-promesas), [Deportivo Aragón](https://www.realzaragoza.com/equipo-deportivo-aragon), [Burgos Promesas](https://www.burgoscf.es/plantilla-burgos-promesas), [Oviedo Vetusta](https://www.realoviedo.es/vetusta), [Rayo Cantabria](https://www.realracingclub.es/jugadores-rayo-cantabria), [Las Palmas Atlético](https://www.udlaspalmas.es/ud-las-palmas-atletico), [Atlético Malagueño](https://www.malagacf.com/atletico-malagueno), [Elche Ilicitano](https://www.elchecf.es/plantillailicitano) and [Basconia](https://www.athletic-club.eus/en/teams/basconia/2025-26/squad/). Basconia is below Bilbao Athletic in the chain.

Further references include [Altach](https://www.scra.at/teams/juniors), [LASK](https://www.lask.at/de/m/teams/amateurs), [FF Jaro](https://ffjaro.fi/fi/joukkueet/akademia/) and [ETO](https://www.eto.hu/hu/?type=3&category=25). Wolfsberger AC Amateure, KF Bylis B Ballshi and KF Partizani B Tiranë use explicit C0.18 name matches. Individual registration documents for these aliases have not been verified. The [FSGC announcement](https://www.fsgc.sm/it/notizia/lunedi-i-sorteggi-di-campionato-bkn301-e-coppa-titano-bkn301/670) supports the existing independent San Marino Academy U-22 domestic participation and European exclusion precedent. RFS Academy, RFK/RFS and other ambiguous partnerships including Liefering remain unlinked pending proof of their status.

## Rules and provenance

New current-policy timelines pin `reserves-v1` at creation alongside `selective-v9`. A missing marker keeps the old engine version and rules through begin, branch, restore and replay. Workshop recognises the corresponding scored versions. Existing R3 simulation commands, pools, shared ties, administrative decisions, tables and movement records remain authoritative. Historical results, published draws and unknown pre-cutoff fixtures stay with the original scheduler. Generated senior-only cups and European nominations use the same reserve recognition.

The following official texts were checked on 2026-12-27. Dates refer to source seasons unless a receiving season is specified. Later projections retain the last modelled rules pending new regulations.

| Association and source | Behaviour and limits |
|---|---|
| [ESP · RFEF Primera Federación art. 11, pp. 7–8](https://rfef.es/sites/default/files/2026-05/1._CNL_Primera_Federacion_-_20260526.pdf) | A blocked champion can keep its title. Promotion and playoff eligibility pass down within the group. Separate the whole chain across divisions, including parallel groups. R3 uses settled parent fields, so the interim chance of parent promotion at the regular-season deadline is approximated. Regional assignments and application outside Primera remain projections. |
| [ITA · FIGC 304/A, 2025/26 §I](https://www.figc.it/media/272102/304-seconde-squadre-disposizioni-partecipazione-al-campionato-serie-c-2025-2026.pdf) | Serie B ceiling. If both teams would join the same division, the second moves down. No assumed Serie D registration or readmission. |
| [AUT · Bundesliga 2026/27 §4](https://cdn.bundesliga.at/downloads/2026-10-08/BL2-Spielbetriebsrichtlinien_ab%2001072026.pdf) | At most three BL1 amateur sides in the receiving 2. Liga from 2026/27. Parent relegation forces exit under the 2026/27 rule. Sporting tables remain visible. If applicants exceed remaining capacity, the projected senior pass-down carries a warning. ÖFB §5 priority and individual applications are unresolved. |
| [BUL · BFU 2025/26 arts. 5(5), 8(2)–(3)](https://bfunion.bg/uploads/2025-08-08/naredba-2025-2026-final-final-27062025.pdf) | Pass over ineligible B/C sides. A tier-two reserve follows a relegated parent down. The lowest local group below tier three depends on registration. Unrepresented lower destinations remain warnings. |
| [LVA · LFF 2026 §§1.3–1.5, 2.1–2.7, 3.2](https://lff.lv/files/documents/2355/Noteikumi_par_klubu_rotaciju_LFF_sacensibas_25022026.pdf) | No same/higher tier or promotion into the parent's relegation tier. Third teams are confined to national tier four. Existing joint finals and compulsory demotions take priority. Separate legal youth entities need evidence. |
| [GER · DFB cases 1–3](https://www.dfb.de/news/detail/wo-duerfen-zweite-mannschaften-spielen-das-ist-zu-beachten-144294/) | Keep the professional parent check, compulsory Oberliga drop and [R3 regional quotas](R3-OBERLIGA.md). Exclude feeder aliases of a second team already represented by a league pack, even after recycling. |
| [NED · KNVB 2025/26 pp. 2–4](https://www.knvb.nl/downloads/bestand/29571/pd-beloftenteams-in-1e-en-2e-divisie-en-o21-divisie-1-mannen-2025-26) | Keep the dedicated rank thresholds, two legs and compulsory displacement. Respect both exclusions and forced drops. No inferred O21 champion, guarantees or opt-outs. |

The [reserve evidence](CLUB-RESERVE-RULES.md), [R3 federation review](R3-FEDERATIONS.md), [association ledger](R3-ASSOCIATIONS.md) and [EJL evidence](C45-SOURCES.md) remain the sources for the other loaded cases. EST uses the U21 route with a present top-flight parent. KAZ, GRE, SCO and LTU retain their separate procedures. BEL, CRO, CZE, FIN, FRA, FRO, GEO, POL, POR and SUI retain existing caps or licensing restrictions. Full licence lists, guaranteed vacancies, appeals and future rule changes remain unverified. ALB, AND, ARM, BLR, HUN, MDA, SVK and UKR have no newly authorised reserve promotions. No rules are inferred from an empty catalogue row.

At an unloaded boundary, a documented compulsory departure leaves a vacancy. Where a loaded exchange cannot settle or the destination is unknown, retain a warning and await a federation decision. Independent play must not manufacture missing tables. An unresolved parent or missing intermediate team blocks a new promotion. Recheck the [targeted validation and handoff](STATUS.md) before 1.4.3 integration.
