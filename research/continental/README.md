# Continental club cups · I5

Private integration on database 88cf9287. All competitions use shared Calendar, standings, independent round/competition controls and match simulation. CCAF keeps Nicaragua's NCA prefix free. Select FIFA separately to consume continental results. Selected premier cups suppress compact projections even while waiting. Unselected confederations retain R6 behavior. The 2029 CWC still requires a complete verified field or pinned scenario.

## Opening evidence

[Source ledger](sources.json) keys match the sections in [opening.json](../../src/engine/club/global/opening.json). A match row contains local date, home and away stable IDs, goals, and optional shootout pair in match order. Knockout aggregates use the opposite venue for the return. The imported results include the awarded Medellín–Flamengo and Công An Hà Nội–Tampines games. Administrative context and complete extra-time splits are not recorded. AFC and CAF group-stage archives omit earlier eliminated qualifying clubs. AFC Two group C contains three active clubs after Mohun Bagan's exclusion.

758 match rows plus six OFC qualifying games in the pack builder. January retains 224 scores and strips subsequent outcomes before save creation. July keeps 764 scores. Do not import later 2027 outcomes or September licensing decisions. The AFC 2026/27 June list is a separate overlay, so R6 annual projections and existing snapshots stay unchanged. The July Shield uses the announced 22-club field, without importing later withdrawals or winners. Its finalists enter the Caribbean groups. The men's OFC Champions League is separate from professional qualification to FIFA.

The opening archive has 107 extra IDs supplementing R6. The db150 club and alias tables supply 88. The other 19 are CFU draw participants absent from the pinned catalogue. Their local IDs are the first 20 hex characters of SHA-256 of association, slash and source name. January adds another 36 local IDs, bringing I1 reconciliation to 55. The file pins IDs and must not be rekeyed on rename. R6 priors remain low confidence. I2 V9 picks up registered estimates through the existing Calendar by stable ID, with no added rating feed or exposure in UI.

## January and rollover inputs

Rebuild the four checked-in scenarios with Python 3 using january.py, north.py, south.py and oceania.py in this folder. Inputs are db150 at 88cf9287 and the regional archives. The generated membership sets and the calendar revision are pinned when creating packs. The June and December articles in the source ledger describe rules or how places were earned. Later draws and results do not belong in earlier saves.

* January 2026 uses the seven 2025 domestic OFC nominations plus a played qualifier. Central America retains known domestic places, including Guatemala's two finalists, and resolves the Honduras final and Belize champion comparison by projection. Caribbean uses eight direct places and two finalists of the 22-team Shield. The January Shield assumes the pre-season champions enter, with the Curaçao entrant projected. Pots, incomplete split seasons and association nominations are approximations. July keeps its published draws.
* Champions Cup 2027 takes six Central American and three Caribbean qualifiers. The remaining 18 slots use the two dated Mexico rosters, the MLS playoff field for Leagues Cup, the CPL and MLS. January retains two Apertura finalists. July keeps six earned Liga MX places and three potential replacements in aggregate order. Unsettled cup and playoff finishes, bye priority in duplicate cases, and seed pots are provisional. US and Canadian cups model only top-flight clubs. Canadian MLS clubs enter the Canadian pool.
* South America 2027 uses two prior winners, 26 direct domestic places, 13 second and six first-stage entrants. Sudamericana takes 44 different domestic entrants, 4 transfers and 8 playoff entrants. Its 16 national ties now have two legs. The same 178 db150 top-flight IDs exist at both starts. This frozen league-only scenario uses league pass-down in place of missing cups, playoffs and split-season routes. Ranking order uses December 2025 CONMEBOL evidence. It does not represent an official 2027 allocation to individual clubs.
* OFC 2027 uses seven national nominations and a four-club qualifier. Use the most recent pre-start fields from research/global-clubs/ofc/delta.json, excluding reserves. Samoa and Tonga only have retrospective sets, used as projected pools. New Zealand combines the three regional pools. July preserves Tefana's already won Tahitian title. No December draw or 2027 professional licence renewals are imported.
* Full plans override projections. Loaded 2026 tables or champions override sampled domestic orders. A loaded but incomplete source leaves the tournament pending. I3 Brazil is tested in both modes, including the incomplete July start. Fiji uses its played champion and 55 pre-July results. Fixed continental dates are reserved before generating domestic fixtures.

## I3 contract

Attach Access[] to pack.continental.access before save creation. One plan per competition and finishing year. Register all clubs through the relevant packs and supply affiliations for IDs outside R6. An explicit excluded list covers suspensions and withdrawals. The optional licensed list is an allowlist. A licensed Australian club can enter OFC.pro but cannot represent OFC in FIFA.

* Use a complete R6 EligiblePool with source and expected size. For a detailed or background result set domestic[pool.id] to competition, season and result (table or champion). A missing or unfinished source blocks entry. Use champion for cups or prior continental titleholders and allocate these slots before league slots. Set passDown only where authorized.
* For a database-only league use a complete, eligible sourced pool. Supply settledOrder if available. Otherwise R6 performs a deterministic strength-weighted sporting projection. The engine never assumes that an incomplete membership list is a qualifying pool.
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

I3 is tested on a separate checkout. The standalone branch uses background projections. CAF 2026/27, January AFC 2026/27, future professional licences and ongoing yearly access outside the scenarios above need additional plans. Absent plans remain pending. The rollover test explicitly pins two hypothetical OFC licence renewals. It does not establish real future licensing. Future association quotas, domestic route priorities, titleholder exceptions, suspensions, berth reallocation and indirect entrants require validated plans. Confirm historical qualifiers, dates, missing withdrawals, seed pots, knockout hosting and disciplinary tiebreaks against each edition before release. Generated calendar windows and draws are provisional. Independent play can stop when a different competition must settle a feeder slot.

Targeted checks use node scripts/continental.mjs and node scripts/globalClubIntegration.mjs --continental. Also run scripts/globalClubs.mjs, scripts/clubUefa.mjs, scripts/clubR5Qualification.mjs and npm run build. Release and interactive browser testing remain separate.

For combined QA run node scripts/continental.mjs --domestic in an I3 overlay. The private check used I3 6b3191bd plus I2 42d78c4a. In the temporary saves.ts conflict, both V8 and V9 creation retained I3 geography and reserve policy. Confirm that policy with both owners for integration. The CAF preliminary test is a synthetic 34-club access plan only.
