# 1.6.1 France and Spain activation handoff

Baseline: `cf74d881`. Scope: numeric playable tier 4 maximum in France and Spain.

- France January already has three 16-team T4 packs. July had none; new `depthWestFranceSpain.json` contains verified retrospective 2026/27 National 1 groups (16/16/17), reusing all 49 distinct DB membership IDs. No July opening results, fixture ledger or observed Elo numbers are inferred. The evidence is retrospective, not a claim about knowledge on July 1.
- FFF's 16 July allocation contained 48 clubs; the initial list matches all staged members apart from Union Foot Touraine. FFF accepted its CNOSF appeal on 18 August; the revised 20 August group C schedule confirms its inclusion and the extra relegation. The club is also on the regional FFF licence register as National 1. Keep the group at 17 for its initial edition, with contraction only upon a legal exchange. The applicable FFF rules and contemporary corroboration are linked in each field.
- Spain already has January and July T1–T4, including five 18-team Segunda Federación groups. Preserve those packs, rules, IDs, and historical records. No playable tier 5 additions.

## Identity, rating, reserve requirements

All 49 July IDs have dated reputation rows and calibrated Elo: 39 legacy IDs in Elo V8/V6 with existing profile records; 10 staged west-FRA IDs in Elo Global V9. Preserve those values as calibrated estimates, not sourced published Elo. The new west-FRA IDs lack runtime profile records:

- `west-FRA-1eccaabc651e26bc7068` Lyon La Duchère
- `west-FRA-570c9a1058e5aea5ef68` Pays du Valois
- `west-FRA-a86e97d78d5fa9c7513b` Racing Club
- `west-FRA-a9972dca06471a743a17` Canet Roussillon
- `west-FRA-aba44f9406f5b6993cd7` UF Touraine
- `west-FRA-c53359988e0ec263ea4c` Tarbes
- `west-FRA-c7e4d6e8223f7e395cbc` Hauts Lyonnais
- `west-FRA-e6e78931e04000940ab6` ESTAC Troyes (res)
- `west-FRA-eef676dc0d5ac0dd9006` Pontivy
- `west-FRA-f347988a10b28c8ae172` Poiré-sur-Vie

Register the documented Troyes reserve relation (no independent promotion to Ligue 3): `{"west-FRA-e6e78931e04000940ab6":{"name":"ESTAC Troyes (res)","association":"FRA","kind":"B","level":2,"parent":"6455a41308b88989fe9a"}}`. Source: `research/west/west.json` family record; Lorient B already exists in reserve registry. July T3 is branded Ligue 3 with new promotion playoff for ranks 3–6 before the Ligue 2 challenge; not modified here.

## Lower-tier candidate policy

France: existing research has 8 regional T5 groups, 112 January and 111 July memberships. Select around 24 first-team candidates (three per source group) only after checking identity and eligibility. Examples from staged January lists include Colomiers, Vannes, Chartres, Gazélec Ajaccio, Belfort, Mulhouse, Romorantin and Alès; these are evidence candidates, not pre-approved entrants. FFF allocates eight T5 promotion places (one eligible winner per group) and eight T4 relegations (two last places per group plus two lowest-ranked 14ths; group C requires one additional departure this particular year). Implemented in `depthWestFranceFeeders.json` and `franceFeeders161.ts` for both anchors: 24 staged eligible first-team candidates, eight projected admission slots, bottom two plus two lowest 14ths, extra departure from 17-club C. Cross-group allocation is a projected redraw, conditional on future DNCG decisions; no historical scores fabricated. Two-season identity-preserving replay tested.

Spain: existing 18 Tercera regional groups are recorded in `research/west/west.json`. RFEF's 18 group winners plus nine national-playoff winners imply 27 places annually. Functional representation and at least an additional eligible playoff candidate per regional group would require a 36-club operational pool (exception to 20–30 only if required). The actual regional playoff and affiliate cascade checks must be implemented rather than treating the pool as nationally fungible. See the official RFEF rule evidence in the staged pathways record, particularly https://rfef.es/sites/default/files/2025-06/4._CNL_Tercera_Federacion.pdf#page=9. Retain existing DB rows; no obscure-club research needed.

## Validation and remaining integration

Read-only query of the DB, group roster source reconciliation, and JSON checks: 49 unique, correct 16/16/17 cardinalities, no overlap with existing July French core, verified date-specific rating/reputation coverage. No common source edits or Git commits performed in this agent's work. Integration should run launcher/registry, pack validity, reserve, movement, rollover and save replay QA. France feeder and group C contraction now implemented and tested; profiles for 10 staged IDs remain a coverage gap. Spain feeder pathway remains separate.
