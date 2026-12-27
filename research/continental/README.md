# Continental club cups · I5

Private integration on database 88cf9287. All competitions use shared Calendar, standings, independent round/competition controls and match simulation. CCAF keeps Nicaragua's NCA prefix free. Select FIFA separately to consume continental results. Selected premier cups suppress compact projections even while waiting. Unselected confederations retain R6 behavior. The 2029 CWC still requires a complete verified field or pinned scenario.

## Opening evidence

[Source ledger](sources.json) keys match the sections in [opening.json](../../src/engine/club/global/opening.json). A match row contains local date, home and away stable IDs, goals, and optional shootout pair in match order. Knockout aggregates use the opposite venue for the return. The imported results include the awarded Medellín–Flamengo and Công An Hà Nội–Tampines games. Administrative context and complete extra-time splits are not recorded. AFC and CAF group-stage archives omit earlier eliminated qualifying clubs. AFC Two group C contains three active clubs after Mohun Bagan's exclusion.

758 match rows plus six OFC qualifying games in the pack builder. January retains 224 scores and strips subsequent outcomes before save creation. July keeps 764 scores. Do not import later 2027 outcomes or September licensing decisions. The AFC 2026/27 June list is a separate overlay, so R6 annual projections and existing snapshots stay unchanged. The July Shield uses the announced 22-club field, without importing later withdrawals or winners. Its finalists enter the Caribbean groups. The men's OFC Champions League is separate from professional qualification to FIFA.

107 extra IDs supplement R6. The db150 club and alias tables supply 88. The other 19 are CFU draw participants absent from the pinned catalogue. Their local IDs are the first 20 hex characters of SHA-256 of association, slash and source name. Reconcile these with I1 before shipping. The file pins IDs and must not be rekeyed on rename. R6 priors remain low confidence. I2 V9 picks up registered estimates through the existing Calendar by stable ID, with no added rating feed or exposure in UI.

## I3 contract

Attach Access[] to pack.continental.access before save creation. One plan per competition and finishing year. Register all clubs through the relevant packs and supply affiliations for IDs outside R6. An explicit excluded list covers suspensions and withdrawals. The optional licensed list is an allowlist. A licensed Australian club can enter OFC.pro but cannot represent OFC in FIFA.

* Use a complete R6 EligiblePool with source and expected size. For a detailed or background result set domestic[pool.id] to competition, season and result (table or champion). A missing or unfinished source blocks entry. Use champion for cups or prior continental titleholders and allocate these slots before league slots. Set passDown only where authorized.
* For a database-only league use a complete, eligible sourced pool. Supply settledOrder if available. Otherwise R6 performs a deterministic strength-weighted sporting projection. The engine never assumes that an incomplete membership list is a qualifying pool.
* For an explicitly reviewed, changing I3 league field, use `reviewedDomesticPool(start, competition, season, result, id)` to construct its complete opening pool and rolling-edition link. The access resolver verifies the anchor, association, actual completed edition and cutoff; promoted IDs may qualify even if absent from R6. For a selected database-only pool explicitly choose `result: "pool"` to project from live members, never its transient table. The helper does not supply access quotas or licensing. Frozen plans retain their original strict membership.
* Preserve plan slot ordering for seeded pairs and pots. Supply the following stage keys. Entries from higher tournaments are appended by the engine.

| Cup | Required inputs |
|---|---|
| AFC.elite / two / challenge | West and East direct entrants plus West preliminary and East preliminary in tie order, or complete regional fields |
| CAF.cl / cc | preliminary, second or complete group field |
| CCAF.central / caribbean | group in draw order, 20 or 10 |
| CCAF.cc | 15 round_one and three round_of_16 plus prior regional qualifiers |
| CONM.lib | 28 group_stage_direct including titleholders, six phase_1 and 13 phase_2 |
| CONM.sud | 12 direct, 32 first in national pairs, four Libertadores transfers and eight later playoff entries |
| CONM.rec | Previous Sudamericana and Libertadores champions automatically |
| OFC.pro | Eight licensed league_stage clubs |
| OFC.cl | Seven group plus qualifying pool, or complete eight. January 2026 already has the qualifying pool |

## Open work

January 2026 needs seven OFC national nominations and both Concacaf regional fields. The reviewed I3 league-pool producer is available; no complete subsequent access calendars are installed by default. Absent plans remain pending. The rollover test explicitly pins two hypothetical OFC licence renewals. It does not establish real future licensing. Future association quotas, domestic route priorities, titleholder exceptions, suspensions, berth reallocation and indirect entrants require validated plans. Confirm historical qualifiers, dates, missing withdrawals, seed pots, knockout hosting and disciplinary tiebreaks against each edition before release. Generated calendar windows and draws are provisional. Independent play can stop when a different competition must settle a feeder slot.

Targeted checks use node scripts/continental.mjs and node scripts/globalClubIntegration.mjs --continental. Also run scripts/globalClubs.mjs, scripts/clubUefa.mjs, scripts/clubR5Qualification.mjs and npm run build. Release and interactive browser testing remain separate.

The I3/I5 overlay adds `node scripts/clubDomesticContinental.mjs`: Brazil promoted IDs, an explicit database-only pool, and the actual simulated Fiji champion, with complete test-only continental scenarios. These are not asserted as real future access lists.
