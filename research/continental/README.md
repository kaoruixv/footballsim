# Continental club cups · I5

Private integration on database 88cf9287. All competitions use shared Calendar, standings, independent round/competition controls and match simulation. CCAF keeps Nicaragua's NCA prefix free. Select FIFA separately to consume continental results. Selected premier cups suppress compact projections even while waiting. Unselected confederations retain R6 behavior. The 2029 CWC still requires a complete verified field or pinned scenario.

## Opening evidence

[Source ledger](sources.json) keys match the sections in [opening.json](../../src/engine/club/global/opening.json). A match row contains local date, home and away stable IDs, goals, and optional shootout pair in match order. Knockout aggregates use the opposite venue for the return. The imported results include the awarded Medellín–Flamengo and Công An Hà Nội–Tampines games. Administrative context and complete extra-time splits are not recorded. AFC and CAF group-stage archives omit earlier eliminated qualifying clubs. AFC Two group C contains three active clubs after Mohun Bagan's exclusion.

758 match rows plus six OFC qualifying games in the pack builder. January retains 224 scores and strips subsequent outcomes before save creation. July keeps 764 scores. Do not import later 2027 outcomes or September licensing decisions. The AFC 2026/27 June list is a separate overlay, so R6 annual projections and existing snapshots stay unchanged. The July Shield uses the announced 22-club field, without importing later withdrawals or winners. Its finalists enter the Caribbean groups. The men's OFC Champions League is separate from professional qualification to FIFA.

The opening archive has 107 extra IDs supplementing R6, including 88 database matches. [Identity lock](identities.json) maps 19 CFU and 36 other local keys to R6 UUIDv5 seeds and stable IDs. 23 match Concacaf research at 78d8390d, including Sint Maarten’s SXM code. The other 32 use association and sourced spelling with duplicate checks against I1 names and aliases. They remain I5 registrations pending I1 adoption. Existing save packs retain their original IDs. Run python3 research/continental/identities.py to validate the lock. Use --refresh only with the original 65e81902 and 78d8390d objects available. No changes to the global R6 registry or I2 ratings.

## January and rollover inputs

Rebuild the five checked-in datasets with Python 3 using january.py, north.py, south.py, oceania.py and access.py in this folder. Inputs are db150 at 88cf9287 and the regional archives. The generated membership sets and the calendar revision are pinned when creating packs. The June and December articles in the source ledger describe rules or how places were earned. Later draws and results do not belong in earlier saves.

* January 2026 uses the seven 2025 domestic OFC nominations plus a played qualifier. Central America retains known domestic places, including Guatemala's two finalists, and resolves the Honduras final and Belize champion comparison by projection. Caribbean uses eight direct places and two finalists of the 22-team Shield. The January Shield assumes the pre-season champions enter, with the Curaçao entrant projected. Pots, incomplete split seasons and association nominations are approximations. July keeps its published draws.
* Champions Cup 2027 takes six Central American and three Caribbean qualifiers. The remaining 18 slots use the two dated Mexico rosters, the MLS playoff field for Leagues Cup, the CPL and MLS. January retains two Apertura finalists. July keeps six earned Liga MX places and three potential replacements in aggregate order. Unsettled cup and playoff finishes, bye priority in duplicate cases, and seed pots are provisional. US and Canadian cups model only top-flight clubs. Canadian MLS clubs enter the Canadian pool.
* South America 2027 uses two prior winners, 26 direct domestic places, 13 second and six first-stage entrants. Sudamericana takes 44 different domestic entrants, 4 transfers and 8 playoff entrants. Its 16 national ties now have two legs. The same 178 db150 top-flight IDs exist at both starts. This frozen league-only scenario uses league pass-down in place of missing cups, playoffs and split-season routes. Ranking order uses December 2025 CONMEBOL evidence. It does not represent an official 2027 allocation to individual clubs.
* OFC 2027 uses seven national nominations and a four-club qualifier. Use the most recent pre-start fields from research/global-clubs/ofc/delta.json, excluding reserves. Samoa and Tonga only have retrospective sets, used as projected pools. New Zealand combines the three regional pools. July preserves Tefana's already won Tahitian title. No December group draw is imported. The 2028 amateur scenario repeats the 2027 berth structure with 2027 domestic results and reopens Tahiti’s pool.
* Full plans override projections. Loaded 2026 tables or champions override sampled domestic orders. A loaded but incomplete source leaves the tournament pending. I3 Brazil is tested in both modes, including the incomplete July start. Fiji uses its played champion and 55 pre-July results. Fixed continental dates are reserved before generating domestic fixtures.

## Regional access and licensing

- For January’s AFC 2026/27 projection only the June allocation shape is used. The July start still uses the published list. The 131 West licences from research/afc-west/regional.json gate the projected 2026/27 categories for the 15 covered associations. They are never rolled into 2027/28. Uncovered associations assume eligibility for simulation only.
- The 2027/28 AFC base quotas come from the official West and East allocation. Prior winners and the Challenge runner-up get priority subject to existing higher berths. Remaining byes, titleholder replacements, indirect slots and preliminary ties are provisional. No candidate is generated for a missing association pool. Palestine, Pakistan and Northern Mariana Islands have no pool at either anchor. Afghanistan lacks a January pool and DPR Korea a July pool.
- CAF uses 61 and 56 starting slots from the 2026/27 research and the 2025 ranking for seeding. The model repeats that shape in 2027/28. Where a domestic field is absent the explicit scenario uses unordered association nominations from both archived editions. The combined set is retrospective and conveys neither entry order nor a confirmed future licence. No played group results are taken from it.
- Professional licences use OFC approval on 14 August and participation confirmation on 6 October 2026. Only the 2027 edition consumes the published 56 circuit games (source ofp27, normalized Solomon Kings spelling) and the four finals dates from prosch. The Australian guest remains outside FIFA eligibility. A pinned plan takes precedence. 2028 requires fresh evidence.
- South America repeats the projected 2027 quotas in 2028. Live Série A now admits promoted IDs and both played continental champions take priority. Unfinished domestic tables and missing prior winners block dependent allocations.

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

## Checks and limitations

Run node scripts/continentalAccess.mjs, scripts/continental.mjs, scripts/continentalViews.mjs and scripts/globalClubIntegration.mjs --continental, plus scripts/globalClubs.mjs, scripts/clubUefa.mjs, scripts/clubR5Qualification.mjs and npm run build. The views test is server-rendered. The offline browser smoke page is built by node scripts/continentalBrowser.mjs. The main Playwright gate is scripts/clubBrowser.mjs. Neither replaces release QA.

The private overlay used I3 de6b3dbf with 43d6e16e’s reviewedDomesticPool helper and I2 ad32ec1f. Both V8 and V9 creation retained I3 geography and reserve policy in the temporary saves.ts conflict. Run scripts/clubDomesticContinental.mjs, scripts/clubDomesticExpansion.mjs and both continental suites with --domestic for I3. Standalone packs use frozen projections. The rolling resolver checks the selected reviewed pack, complete table or database-only membership, source season cutoff, confederation and club affiliations.

Remaining work includes historical qualifying rounds, official cup-specific pass-down rules, licence and disciplinary decisions, suspended entrants, 2028/29 onwards and additional schedules. January incomplete I3 opening seasons and July Brazil can leave linked cups pending. Generated windows, draws and regional candidate pools remain provisional. Browser QA is incomplete. The loopback server could not bind and Chrome aborted. A Safari fixed-width container reported overflow before an iframe viewport correction. Verify the corrected 360px and 1280px page in a browser-enabled environment.
