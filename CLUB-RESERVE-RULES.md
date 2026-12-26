# Club reserve-team eligibility (half-year-v6)

The new save policy uses the complete owner-edited January/July 2026 CSV.
Previous simulation policies, raw historical snapshot ratings and existing
backup-readable saves are unchanged. The opening swing remains ±20 and the
expectation-based development adjustment is unchanged.

## Competition rules and evidence

- Germany: Bundesliga and 2. Bundesliga are closed to reserves. A licensed
  first team in either can have a reserve in 3. Liga. When its first team
  falls to 3. Liga, the reserve must drop to Oberliga (tier 5), not merely
  Regionalliga. A reserve may still win a league title; eligible clubs
  inherit promotion and playoff places by rank. When lower-division
  replacement information is absent, retain a vacancy, with a warning,
  rather than inventing a club.
  Source: [DFB, 13 April 2026](https://www.dfb.de/news/detail/wo-duerfen-zweite-mannschaften-spielen-das-ist-zu-beachten-144294/).
- Spain and Italy: reserve sides can reach tier 2 but cannot be in the same
  or a higher division than the first team. Determine the first team's
  final division before confirming a reserve promotion or playoff.
  Sources: [RFEF Primera Federación regulations](https://rfef.es/sites/default/files/pdf/circulares/Circular%203%20y%20NRBC%20Primera%20Federaci%C3%B3n%202024%20-%202025_0.pdf),
  [FIGC 2025/26 second-team regulations](https://www.figc.it/media/272102/304-seconde-squadre-disposizioni-partecipazione-al-campionato-serie-c-2025-2026.pdf).
- Portugal: tier 2 ceiling and separation from the parent, based on the
  [FPF 2025/26 regulations](https://www.fpf.pt/pt/DownloadDocument.ashx?id=27219).
- Austria: tier 2 ceiling for reserves of Bundesliga clubs
  ([Bundesliga competition rules, effective July 2026](https://cdn.bundesliga.at/downloads/2026-10-08/BL2-Spielbetriebsrichtlinien_ab%2001072026.pdf)).
- Netherlands: no promotion to Eredivisie; the ordinary amateur/pro
  boundary is closed. Model the separate reserve exchange between Eerste
  and Tweede Divisie, using the lowest reserve's actual league rank:
  rank 1–10 stays, rank 11–18 plays the lower reserve champion, rank 19–20
  can be replaced by a lower reserve in the top two. A relegated first team
  forces its reserve out; the highest eligible lower reserve takes its
  place. Administrative exclusions apply. Future seasons carry the
  verified 2025/26 format until a newer regulation is available.
  [KNVB 2025/26 rulebook](https://www.knvb.nl/downloads/bestand/29571/pd-beloftenteams-in-1e-en-2e-divisie-en-o21-divisie-1-mannen-2025-26).
- Belgium: no U23 promotion into the top flight; senior clubs receive
  promotion and playoff positions. The league's four-reserve minimum
  requires tier-3 data outside the modeled boundary; do not fabricate an
  exchange. [Pro League 2025/26 format](https://www.proleague.be/nieuws/qanda-hoe-verloopt-de-challenger-pro-league-in-2025-2026).
- Czechia: tier 2 participation (e.g. [FAČR, Slavia B promotion](https://www.fotbal.cz/souteze/subjekty/archiv-zprav/article/249?articleId=20622)).
  Switzerland: tier 3 ceiling for U21 ([SFV youth concept](https://www.football.ch/en/portaldata/27/Resources/dokumente/nachwuchsfoerderung/de/Dokumentationen/SFV-Nachwuchsfoerderungskonzept.pdf)).
  France: tier 4 ceiling; required training-centre licence is not modeled,
  so no new promotion from affiliation alone
  ([FFF September 2025 decisions](https://media.fff.fr/uploads/documents/pv-cfcnsm-180925-vdef.pdf)).
- Faroe Islands: no duplicate club representation at top-level; the
  verified [FSF rules](https://www.fsf.fo/fsf/logir-og-reglur-2/kappingarreglur/kappingarreglugerdin/)
  also specify regional/replacement rules beyond the currently linked
  pyramid. Current simulation enforces the reserve ceiling and existing
  loaded boundaries, not all FSF administrative exchanges.
- Preserve the existing Estonian reserve-only boundary and Lithuanian
  licensed promotion special cases; general parent separation and
  highest modeled reserve participation tiers for Poland, Georgia,
  Finland, Estonia and Lithuania. Some national regulations and licence
  decisions are not fully available. Other associations are conservatively
  ineligible for new reserve promotions until verified rules are supplied;
  no claim that all 55 federation rulebooks are fully reproduced.
- Parent identity resolution uses explicit aliases and unambiguous same-
  association names, preferring the active snapshot ID. If the parent
  cannot be determined, do not promote the reserve. Willem II is a senior
  club, not a reserve. Unloaded tiers/unknown licences are not invented.

## Verification

`scripts/clubReserveRules.mjs`: champion remains champion while promotion
passes to the senior club; German forced relegation with and without
Regionalliga, Dutch special exchange and thresholds, country caps and
parent separation, real German snapshots, 8,304 imported values, old save
archive. `scripts/clubAdvance.mjs half-year-v6 2030-07-01`: both starts.

The CSV itself is retained in the workspace/Library. SHA-256:
`5219cf976d754333bd0fdabc7dc96234f52ea315c0703189043b755409e670f4`.
Import using `python3 scripts/importClubEloV6.py <edited CSV>`.

## Integrated 1.3.1 catalogue audit

Both 2026 starts are checked by `scripts/clubReserveCatalogue.mjs`.
`CLUB-RESERVE-CATALOGUE.json` lists all 55 associations, including
Liechtenstein (no independent domestic league), and every available
league pack, with each identified reserve's ordinal and resolved parent.
A C/III side cannot move above or alongside the B/II side, even if the
first team is several divisions higher. D/IV, numbered and youth aliases
are checked too. Senior names ending in accented letters or founding
names are not mistaken for reserve suffixes. Unknown parent identities
block new promotions. Existing membership is retained; when a verified
forced relegation cannot be represented at the loaded boundary it is
reported instead of inventing a replacement.

Additional federation evidence: [BFU 2025/26 rulebook, article 8](https://bfunion.bg/uploads/2025-08-08/naredba-2025-2026-final-final-27062025.pdf)
passes third-tier reserve promotion places to eligible independent teams;
existing tier-two B teams are not automatically excluded.
[HNS decision](https://hns.family/vijesti/29060/odluke-izvrsnog-odbora-hns-a/)
allows Croatian second teams as high as the second level.
[EPO 2025 B-team regulations](https://www.epo.gr/sites/default/files/file-content-card/2025-09/Kanonismos_%CE%92_Omadwn_2025.pdf)
exclude Greek B teams from Super League 1 and require separate admission
to Super League 2. Administrative licensing and unmodeled tiers remain
limitations. For other associations without confirmed new-promotion rules,
the conservative restriction remains; catalogue coverage is not a claim
of complete federation-rulebook verification.

The [R3 federation review](R3-FEDERATIONS.md) records the selective-v3 Kazakhstan First League ceiling, parent demotions, Scottish guest-team exclusions and July Greek B-team exit rule with their official sources.
