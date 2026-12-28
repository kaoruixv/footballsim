# UEFA July restoration — cutoff review

Baseline I3 `156836f3`; latest verified I1 cloud `2365b0e7` (database payload `2ec711ae`), pinned regional research East `c83e888c`, West `98527bae`. Both accepted fields were compared by exact club ID, name and association with the original I3 database; no I1 data/identity tree was replaced. Reproduce the per-group coverage audit with:

```sh
python3 research/domestic150/uefa-july-audit.py ../150-database-cloud/research/db150/FootballSim-1.5.0.sqlite
```

50 candidate fields (776 club placements); 2 activated (28), 48 held (748). The [CSV](uefa-july-audit.csv) lists every group, role, cutoff count and current I1 artwork mapping. No January fields copied, no deeper leagues enabled. All future fixtures are simulations, not historical records.

| Target | Decision and evidence |
|---|---|
| Northern Ireland T3 | [11 June report](https://www.newsletter.co.uk/sport/football/northern-ireland/nafl-confirm-the-12-clubs-set-to-compete-in-inaugural-conference-league-premier-division-8672554) and [operator list](https://www.thenafl.co.uk/ncl/) agree on 12 clubs. Restore as selectable, retaining old implicit feeder behavior for packs without the division. Existing logo reused. Conference One admissions remain held. |
| Croatia T3 | [HNS 15 June draw](https://hns.family/vijesti/31328/odrzani-zdrijebovi-natjecateljskih-brojeva-supersport-prve-nl-i-druge-nl/) confirms 16; existing stable July IDs and artwork retained. Preserve R3 exchanges with T2; future T4 feeder admissions require review. Cross-anchor Croatian aliases are an I1 identity follow-up; do not rekey existing saves. |
| Italy T4 | Nine retrospective 18-club groups. [LND announcement report](https://www.ilcalcioquotidiano.it/serie-d-i-gironi-e-campionato-e-gli-abbinamenti-di-coppa-italia/) is after cutoff; full June membership/region allocation and feeder licence evidence required. |
| France T4 | Three retrospective groups, one with 17 clubs; [July 16 group publication](https://news.footeo.com/2026/07/16/national-1-et-national-2-decouvrez-les-groupes-complets-pour-la-saison-2026-2027-5504). Reconcile renaming and group sizes. |
| Netherlands T4 | KNVB draw published [3 July](https://www.knvb.nl/node/71973); no earlier group ratification verified. |
| Albania T3–4 | [FSHF T3 allocation](https://fshf.org/sq/komiteti-ekzekutiv-miraton-ndarjen-e-grupeve-te-kategorise-se-dyte-per-sezonin-2026-27/) post-cutoff; T4 later draw in I1. |
| Cyprus T3–4 | Current standings are retrospective; [licence announcement](https://en.alphanews.live/sports/kop-poies-omades-v-kai-g-katigorias-exasfalisan-adeiodotisi-gia-ti-sezon-2026-27/) post-cutoff. |
| Austria T3 | Official [reform rules](https://bfv.at/bfv/Regionalliga-Richtlinien-ab-1-7-2025.pdf) confirm four groups and two playoff promotions. I1 has split Süd sections and 15-team Nord after Oedt withdrawal; implement federation-specific phases only with dated complete allocation. |
| Azerbaijan T3 | [5 August first-round draw](https://www.idman.biz/az/news/az-football/149844); May licensing is not final admission. |
| Bosnia T3 | Six source tables; live federation tables do not establish July cutoff membership; entity and cantonal eligibility require separate review. |
| Bulgaria T3 | [Southwest draw](https://bfunion.bg/news/51929/0) post-cutoff; all four groups remain undated. |
| Czechia T3 | [FAČR June 18 ČFL A/B draw](https://www.fotbal.cz/rkc/document/download/170408) is promising; MSFL complete dated draw remains missing. Do not activate an incomplete third-tier exchange system. June licensing forced three promotions; preserve separate 2026/27 rules. |
| Hungary T3 | [MLSZ July group announcement](https://www.mlsz.hu/hir/elkeszult-az-nb-iii-as-csoportbeosztas-39706) describes subsequent withdrawals/replacements. No cutoff-safe group draw. |
| Kosovo T3 | [July 27 draw](https://www.koha.net/futboll/me-27-korrik-terhiqet-shorti-per-superligen-e-kosoves); no June complete group verified. |
| Moldova T3 | [June 19 FMF decision](https://www.fmf.md/noutate/17823/comitetul-executiv-din-19-iunie) specified 16; retrospective I1 has 15. Resolve missing/withdrawn club and effective date. |
| Slovakia T3 | Three retrospective groups; no pre-cutoff complete allocation verified. |

Remaining: date all held groups, reconcile vacancies and identities, verify feeder licence/allocation and artwork rights before activation. No assumption that a later season table establishes July 1 knowledge. Existing competition marks are retained, not new artwork rights claims.
