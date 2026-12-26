# R2 opening fixtures

Local branch codex/140-fixtures. Base cca00f3146dbb46dd776ba52b214e20acf8ec050 (same 1.3.1 simulation as 4b94f763 and R1/R3). Initial implementation 343500dca650f880c625473eedb0a22da47ec369. Follow-up 9768017bda76a4e1b43b391476483c18e36e65e5 based on 47c0279222a429c7d8d8acd52af99990a62beb91. These commits document the imported-data baseline.

## Simulation coverage

New R2 games retain published pairings, individual dates and historical results. The existing domestic and UEFA rules generate other pairings as entrants become known. Regular league rounds target Saturdays, with Wednesday slots in denser calendars. The shared calendar applies its competition windows, configured pauses, international windows for top divisions and club conflict checks. The fixture card labels the schedule source separately from the result after simulation.

For leagues with only mid-season membership, the engine generates the future part of its season template. Opening points and rank-dependent awards remain unknown. Malta can play its independent closing period. Older simulations keep the policy saved at creation.

Run `node scripts/clubOpeningFixtures.mjs --catalogue` to validate the [coverage ledger](R2-COVERAGE.csv). It includes all domestic entries and the Champions League, Europa League and Conference League at both anchors. The existing columns describe imports. The generated and sourced columns count future pairings in the opening editions of a seed-42 shared-calendar simulation using the integrated selective-v3 federation rules through the end of those seasons. Calendar dates and later draws can depend on simulated results. Archive-only rows have no supported format. Deferred rows are the January Community Shield, German Supercup and Scottish League Cup, whose opening editions have no remaining matches.

## Snapshot audit

| Anchor | Core packs | League packs | Existing results | Results at/after start | Existing future league games, domestic | Existing future UEFA league games |
|---|---:|---:|---:|---:|---:|---:|
| 1 Jan 2026 | 245 | 240 | 12,071 | 0 | 0 | 72 |
| 1 Jul 2026 | 188 | 184 | 3,546 | 0 | 0 | 0 |

January already had the English third round and League Cup semifinals, UEFA league fields of 36 each and 324 UEFA results. July had 37 EFL ties and 118 UEFA qualifying ties with dependency slots. The published draw is independent of the actual date a tie is played.

## Imported schedules

Numbers are additional dated slots, including provisional round days. A dash means no new coverage. The original C0.18 research packs remain unchanged.

| Competition | January | July |
|---|---:|---:|
| ENG.1 | 194 | 380 |
| ESP.1 | 208 | 380 |
| ESP.2 | 253 | 462 |
| FRA.1 | 162 | 306 |
| FRA.2 | 153 | 306 |
| GER.1 | 171 | — |
| GER.2 | 153 | — |
| NED.1 | 154 | 306 |
| SWE.1 | 240 | 159 |
| NOR.1 | 240 | 151 |
| AUT.1 | 30 | 132 |
| CZE.1 | 88 | — |
| DEN.1 | 24 | 132 |
| IRL.1 | 180 | 67 |
| IRL.2 | 180 | 75 |
| ITA.1 | 214 | 380 |
| ITA.2 | 200 | — |
| NED.2 | — | 380 |
| NOR.2 | 240 | 136 |
| POL.1 | 146 | 306 |
| SWE.2 | 240 | 128 |
| AUT.Cup, BEL.Cup, POL.Cup and SUI.Cup | 16 | — |
| ENG.FA and ENG.EFL | 36 | — |
| GER.Cup and NED.Cup | 12 | — |
| ESP.Supercup | 2 | — |
| ENG.Shield and GER.Supercup | — | 2 |
| POR.1 | 164 | — |
| CZE.Cup | 4 | — |
| Additional slots | 3,704 | 4,188 |
| Individual dates | 1,318 | 1,157 |
| Provisional slots | 2,386 | 3,031 |

The draw column counts ties. Dates count individual games. Results include non-counting matches. The table above summarizes domestic imports.

The follow-up adds 3,294 slots and upgrades 142 existing dates in Spain and France. The Portugal and Czech batch adds another 168 slots. Portugal has 29 individual dates through round 19 and 135 second-half round slots. The Czech quarterfinal draw supplies four pairings with provisional dates. Simultaneous Premier League finales upgrade ten existing dates at each anchor. Across 7,892 slots, 2,475 carry individual dates and 5,417 use provisional slots. Of 542 entries across both anchors, 38 league and 12 cup entries have dated imports, July ENG.EFL has a draw only, and 386 league and 105 cup entries have no imported schedule. The report measures database coverage. It cannot establish when each missing schedule was published.

Another published pairing, Levante–Villarreal, had been [postponed](https://rfef.es/es/noticias/aplazado-el-levante-ud-villarreal-cf-tras-los-avisos-de-alerta-roja-por-fuertes-lluvias). Its [19 January announcement](https://villarrealcf.es/es/horario-confirmado-para-el-levante-villarreal/) is deliberately excluded. The preview is undated. The simulation schedules a replacement. Bastia–Red Star was missing from the results feed. The [22 December LFP award](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-22-decembre-2025) and [score record](https://www.lequipe.fr/Football/match-direct/ligue-2/2025-2026/bastia-red-star-live/676239) supply a 0–3 result and table adjustment for new January saves.

## Sources and cutoffs

[Source URLs by anchor and competition](src/club/openingSources.json) and [additional cup releases](src/club/opening.ts) travel with the save through opening.sources. The tuple order in opening01.json and opening07.json is calendar day, round or EFL leg, home ID, away ID, individual date flag. Provisional dates are representative days of published rounds. They do not assert exact kickoffs.

- England uses the season announcement, January fixtures and 17 December amendments. The later Wolves–Arsenal switch is excluded. July uses opening weekend and the June round calendar. The consolidated list is a pairing cross-check. July TV amendments are excluded. FA and EFL December releases supply dates for the existing draws.
- Spain uses the RFEF annual PDFs, including both 30 June 2026 publications. France uses LFP round calendars of 27 June 2025 and 10 June 2026. The older Ligue 2 grid uses Boulogne in Ajaccio's place per the league decision. The PDF text layer lists columns out of display order. Follow the numbered visual columns for future updates.
- Germany uses June schedules and November/December 2025 appointments through round 24. The Netherlands uses 23 December and 16 June releases, counting conditional alternatives once. Sweden uses the December order then May appointments for July. Norway uses 19 December then 7 and 26 May changes. The two anchors preserve different dates for round 12.
- January Spain uses the December appointments for LaLiga rounds 18–20 and Segunda rounds 20–22. France uses Ligue 1 rounds 17–20 and Ligue 2 rounds 18–21 and 23. The available round 22 update was published in January. The January Serie A release includes four postponed fixtures. July keeps the conditional Lazio–Milan and Sassuolo–Juventus dates provisional.
- Irish rounds follow the release numbers even where games were brought forward. Galway–Shelbourne is 10 April at the first anchor and rearranged to 25 September at the second. Denmark and Austria use their pre-split fixtures. Poland uses the approved Jagiellonia–Płock host swap, two February catch-ups and the 3–5 March cup window. Belgian quarterfinal order fixes both semifinal paths and first-leg hosts.
- July Czech membership conflicts with the draw. [Artis Brno was announced on 3 July](https://www.chnliga.cz/clanek/7757-artis-brno-doplni-ucastniky-chance-ligy-pro-sezonu-2026-27). No July Czech overlay uses that substitution. The existing retrospective membership pack remains unchanged. A future import needs an unresolved entrant slot. No January NED.2 overlay was added because the underlying pack has no recorded results.
- UEFA uses C0.18 source and round2Source, the existing July access list and relative bands in july.ts. Seed slots reference the June draw, with winner and loser proxies, not the identities of eventual qualifiers. Cross-checks are [CL](https://bkassies.nl/uefabackup/seedcl2026.html), [EL](https://bkassies.nl/uefabackup/seedel2026.html) and [Conference](https://bkassies.nl/uefabackup/seedco2026.html). No seed side asserted for the six Conference champions-path loser ties. Qualifying dates use published windows and remain projected. No later result or draw is imported.

## Integration contract

Load new packs through ClubDatabase.load. Direct reads of raw C0.18 files exercise legacy behavior. Existing saves and missing background packs for old previews stay on their original data. The optional fixtureRevision identifies the opening overlay. R3 should keep the directed league quota shared by results, scheduled games and any postponed pairing. R7 can read publishedPairing, publishedDate, historicalUnknown and seededClub on fixtures. Use source for the outcome independently. A published pairing can have a simulated score. The date lookup includes stage and domestic league round to distinguish playoffs and repeated visits. Keep the split start after the final regular fixture. The published UEFA window takes priority over the rest target when both clubs are free, with a warning for short rest. R7 browser selectors at 888c1990 are separate.

Custom combined dates between anchors suppress unknown scores. Older rounds of the newly covered cups are not reconstructed.

## Verification

On 9768017b, build, test:release, clubOpeningFixtures (including --coverage), clubDomestic, clubSeason, clubUefa, allHistoricalClubFixtures, combinedFullCatalogue, clubUi, git diff --check and the legacy comparison below passed. See /tmp/r2b/*.log for local evidence. QA found and verified fixes for Danish splits preceding the regular-season end and Conference League fixtures leaving published windows. It checks both Irish visits, duplicate rounds, the Belgian semifinal hosts and exact/provisional totals. Browser and integrated release gates remain outstanding.

On implementation 343500dc, production build, public package, clubOpeningFixtures, clubDomestic, clubSeason, clubUefa, allHistoricalClubFixtures, combinedFullCatalogue, clubUi and diff checks passed. The domestic replay initially failed when playoff rematches reused league dates. Scoping the lookup by stage and respecting the regular-season end fixed it. The regression exercises both anchors, the July 2028 settlement path, historical protection, 236 published qualifying legs and 112 seeded slots. The full domestic test advances through 30 June 2028. The separate linked UEFA regression goes through 2032/33.

Compared legacy projections with a git archive of cca00f31, seed 137, start-date cutoffs, 11 background competitions (UEFA trio, ENG.1, ENG.EFL, NED.1, GER.1, SWE.1, NOR.1, FRA.2 and ESP.1). JSON restore and deep equality passed through 31 May and 30 December 2026 respectively, 2,696 and 3,090 fixtures. Local logs in /tmp/r2-check.log, /tmp/r2-retest-*.log, /tmp/r2-legacy2.log, /tmp/r2-build2.log and /tmp/r2-package2.log. Integration still needs the browser and release gate. The baseline calendar browser failure was handled separately in R1.
