# R2 opening fixtures

Local branch codex/140-fixtures. Base cca00f3146dbb46dd776ba52b214e20acf8ec050 (same 1.3.1 simulation as 4b94f763 and R1/R3). Implementation 343500dca650f880c625473eedb0a22da47ec369. Partial coverage. No version change, merge, push or deployment.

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
| ENG.FA and ENG.EFL | 36 | — |
| GER.Cup and NED.Cup | 12 | — |
| ESP.Supercup | 2 | — |
| ENG.Shield and GER.Supercup | — | 2 |
| Additional slots | 1,978 | 2,452 |

Of the 4,430 additions, 848 carry individual dates and 3,582 use provisional slots. Another published pairing, Levante–Villarreal, had been [postponed](https://rfef.es/es/noticias/aplazado-el-levante-ud-villarreal-cf-tras-los-avisos-de-alerta-roja-por-fuertes-lluvias). Its [19 January announcement](https://villarrealcf.es/es/horario-confirmado-para-el-levante-villarreal/) is deliberately excluded. The preview is undated. The simulation schedules a replacement. Bastia–Red Star was missing from the results feed. The [22 December LFP award](https://www.lfp.fr/article/commission-de-discipline-les-decisions-du-22-decembre-2025) and [score record](https://www.lequipe.fr/Football/match-direct/ligue-2/2025-2026/bastia-red-star-live/676239) supply a 0–3 result and table adjustment for new January saves.

## Sources and cutoffs

[Source URLs by anchor and competition](src/club/openingSources.json) and [additional cup releases](src/club/opening.ts) travel with the save through opening.sources. The tuple order in opening01.json and opening07.json is calendar day, round or EFL leg, home ID, away ID, individual date flag. Provisional dates are representative days of published rounds. They do not assert exact kickoffs.

- England uses the season announcement, January fixtures and 17 December amendments. The later Wolves–Arsenal switch is excluded. July uses opening weekend and the June round calendar. The consolidated list is a pairing cross-check. July TV amendments are excluded. FA and EFL December releases supply dates for the existing draws.
- Spain uses the RFEF annual PDFs, including both 30 June 2026 publications. France uses LFP round calendars of 27 June 2025 and 10 June 2026. The older Ligue 2 grid uses Boulogne in Ajaccio's place per the league decision. The PDF text layer lists columns out of display order. Follow the numbered visual columns for future updates.
- Germany uses June schedules and November/December 2025 appointments through round 24. The Netherlands uses 23 December and 16 June releases, counting conditional alternatives once. Sweden uses the December order then May appointments for July. Norway uses 19 December then 7 and 26 May changes. The two anchors preserve different dates for round 12.
- UEFA uses C0.18 source and round2Source, the existing July access list and relative bands in july.ts. Seed slots reference the June draw, with winner and loser proxies, not the identities of eventual qualifiers. Cross-checks are [CL](https://bkassies.nl/uefabackup/seedcl2026.html), [EL](https://bkassies.nl/uefabackup/seedel2026.html) and [Conference](https://bkassies.nl/uefabackup/seedco2026.html). No seed side asserted for the six Conference champions-path loser ties. Qualifying dates use published windows and remain projected. No later result or draw is imported.

## Integration contract

Load new packs through ClubDatabase.load. Direct reads of raw C0.18 files exercise legacy behavior. Existing saves and missing background packs for old previews stay on their original data. The optional fixtureRevision identifies the opening overlay. R3 should keep the directed league quota shared by results, scheduled games and any postponed pairing. R7 can read publishedPairing, publishedDate, historicalUnknown and seededClub on fixtures. Use source for the outcome independently. A published pairing can have a simulated score. Match identity includes the stage so a playoff rematch cannot inherit its league date.

R1 integration should add node scripts/clubOpeningFixtures.mjs to its QA plan. This branch does not own that runner. R2 still needs more dated releases, TV amendments and historical results for competitions outside the table. Existing simulation fallbacks remain active where the snapshot has no schedule. This does not establish that every such schedule was unpublished. Custom combined dates between anchors suppress unknown scores rather than loading later outcomes. Older rounds of the newly covered cups are not reconstructed.

## Verification

On implementation 343500dc, production build, public package, clubOpeningFixtures, clubDomestic, clubSeason, clubUefa, allHistoricalClubFixtures, combinedFullCatalogue, clubUi and diff checks passed. The domestic replay initially failed when playoff rematches reused league dates. Scoping the lookup by stage and respecting the regular-season end fixed it. The regression exercises both anchors, the July 2028 settlement path, historical protection, 236 published qualifying legs and 112 seeded slots. The full domestic test advances through 30 June 2028. The separate linked UEFA regression goes through 2032/33.

Compared legacy projections with a git archive of cca00f31, seed 137, start-date cutoffs, 11 background competitions (UEFA trio, ENG.1, ENG.EFL, NED.1, GER.1, SWE.1, NOR.1, FRA.2 and ESP.1). JSON restore and deep equality passed through 31 May and 30 December 2026 respectively, 2,696 and 3,090 fixtures. Local logs in /tmp/r2-check.log, /tmp/r2-retest-*.log, /tmp/r2-legacy2.log, /tmp/r2-build2.log and /tmp/r2-package2.log. Integration still needs the browser and release gate. The baseline calendar browser failure was handled separately in R1.
