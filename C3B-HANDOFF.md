# C3B · UEFA domestic expansion

Local branch `codex/club-c3b` starts at `codex/club-integration` (`c25616d13e5d2f09735cad4c7a38047b96febdf9`). The application uses the private C0.2 interface. No transfer market, finance, coaching or national-engine changes. Do not publish the prepared directory or local build.

## What is playable

The [competition matrix](C3B-COVERAGE.md) lists all 271 distinct domestic codes. Across both starts, 250 have partial progression and 21 remain historical only. None is certified fully implemented. The three linked UEFA competitions are additional.

| Start | Domestic simulations available immediately | First simulation after rollover | Historical only | League associations | Cup options |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 January 2026 | 84 | 162 | 21 | 54 | 33 |
| 1 July 2026 | 174 | 15 | 12 | 54 | 32 |

All 54 associations with a domestic top flight have a league definition. Liechtenstein has a separate two-club cup option from the January packs, starting with the next edition. Its clubs play league football in Switzerland. July has only one eligible club in the available packs. Do not infer a champion from that observation.

### Reproduce locally

Run in the C3B worktree with the private C0.2 build available. The default importer reads `../club-c0-2/build`. Supply an alternate directory with `npm run clubs:prepare -- /path/to/build`.

```sh
npm ci
npm run clubs:prepare
npm run dev
```

1. Choose **Enable club mode**, then the January start and Scotland. A single SCO.3 selection brings in SCO.2 and SCO.1 when simulation begins. Select Detailed on SCO.3 and check the background levels, opening deductions, promotion ties and History after **Next season**.
2. For July, select GER.Cup. The preview uses an empty generated pack. Starting the simulation adds the first three divisions. Check the cup, then roll twice and compare qualifiers with the previous standings. Select any UEFA competition as well to see its linked draws.
3. Pick FIN.1 and FIN.2 alongside a cross-year division. A Finnish rollover lands on 1 January and leaves the winter league in progress. Check the 32/27-game groups in History. A winter rollover lands on 1 July.
4. For membership-only midseason packs, use **Next season**. There is no fictional opening table, promotion, title or award. The new field starts with the same IDs. This also applies to generated cups with an unknown opening draw. A deferred edition is excluded from completed history.

The selection screen reports partial, deferred and records-only coverage. Select an association to add its playable competitions together. Background links are shown before loading. Selecting a top flight alone leaves its lower boundary closed. Selecting a new feeder follows its upward links. Only loaded groups exchange teams. The original English cup dependencies are preserved.

## Architecture and replay

- [Catalogue](src/engine/club/catalogue.ts) maps stable codes to explicit start sizes, calendars, rankings, splits, deciders and routes. [Cup templates](src/engine/club/cups.ts) declare eligibility, round dates, legs and byes. The engine still accepts caller-provided league and cup definitions. Unrecognized codes remain records only. No fallback generates a league from an arbitrary list of clubs.
- [Domestic scheduling](src/engine/club/domestic.ts) reuses C2's seeded round robin, fixtures and knockout resolution. Odd repeat counts account for additional home games already recorded. Annulled matches remain visible. Lithuania excludes a club with only voided results from the active table and future pairings. No replacement is invented. Deductions affect only the supplied edition.
- [Ranking](src/engine/club/formats.ts) handles points, ordered head-to-head statistics, goals, wins, away metrics and optional discipline. Split groups preserve applicable prior meetings without counting their scores twice. Carry policies include full, reset, half rounded up or down and half of points against fellow qualifiers. Rounding preference precedes the remaining criteria. Displayed cumulative match totals may therefore imply different points under the standard 3/1/0 calculation.
- [Progression](src/engine/club/progression.ts) supports simultaneous exchanges, multiple regional feeders, survival ties, ladders, incumbent participation, higher-seed tie decisions, neutral finals and one- or two-leg series. Exchanges use pre-movement standings and preserve division sizes. Opponents in cross-division ties appear in the edition's club list. Use the table for its league membership.
- [Access](src/engine/club/access.ts) sends the previous winter edition and the previous completed calendar year to [C2 UEFA qualifying](src/engine/club/europe.ts). The Norwegian winter cup can accompany a calendar-year league. The exported `allocations` and `domesticAccess(routes, prior, clubs)` map completed editions to C2 slots. The helper appends to the supplied routes and source movement arrays and returns the covered associations. New qualification movements carry an optional entry round. England and Sweden retain C2's award path. Russia has no simulated UEFA quota. Liechtenstein uses the cup route only. Missing or duplicate cup places normally pass to the next eligible finisher.
- [Projection](src/engine/club/index.ts) uses `club-c3b.1` and `options.domesticVersion = 1` for new simulations. Schema 1 saves that already started on `club-c2.1` retain pilot behavior. A preview with no simulation starts under C3B. Validation checks both the envelope and the rule version, regenerating editions from the stored packs, seed, commands and edits. Background and Detailed consume identical result streams. Detail adds fixture observations without selecting squads.

## Evidence and limits

These references informed the definitions. The local pack's source and the private build's competitions.csv identify the underlying membership and result sources. The [RSSSF European archives](https://www.rsssf.org/results-eur.html) and [UEFA's competition landscape](https://editorial.uefa.com/resources/0292-1c2a6cd356a3-b15a4601a345-1000/european_club_talent_and_competition_landscape_2024_compressed.pdf) provide structural cross-checks. Coverage of source material varies, particularly for regional leagues. No research data, images or competition packs are committed.

| Area | Evidence used | Remaining limitations |
| --- | --- | --- |
| Germany | [DFL season calendar](https://www.bundesliga.com/en/bundesliga/news/calendar-for-2026-27-season-world-cup-34676), [promotion and relegation](https://www.bundesliga.com/en/bundesliga/news/how-does-promotion-and-relegation-work-in-the-bundesliga-10645), [DFB cup entry](https://www.dfb.de/news/faq-hier-wird-die-erste-dfb-pokalrunde-live-gezeigt/) | The two winter pauses and matchday counts are modeled from 2026/27. Cup eligibility uses the first two divisions and four third-tier places. The regional qualifiers needed for a full 64-club cup are absent. First-leg hosting is fixed. |
| France and Spain | [Ligue 1 calendar](https://ligue1.com/en/articles/l1_article_5292-), [league ranking](https://ligue1.com/en/articles/l1_article_2160-classement-comment-departager-les-equipes-a-egalite-l1), [French playoff ladder](https://ligue1.com/en/articles/l1_article_5074-everything-you-need-to-know-about-the-ligue-2-bkt-play-offs), [RFEF rules](https://rfef.es/sites/default/files/2025-06/1._CNL_Primera_y_Segunda_Division.pdf), [Spanish playoffs](https://www.laliga.com/es-CA/noticias/quienes-juegan-el-play-off-de-ascenso), [cup semifinals](https://rfef.es/es/noticias/definida-la-ruta-con-destino-sevilla) | Missing fair-play totals and exceptional multi-way deciders can require seeded lots. Spain's second tier uses the higher finish on a level aggregate after extra time. Cross-group promotion playoffs below it remain incomplete. |
| Italy and Türkiye | [Italian league deciders](https://img.legaseriea.it/vimages/68a58bc9/Regolamento%20Generale%20Competizioni%20Lega%20Serie%20A_2025-26.pdf), [Coppa Italia regulations](https://images.legaseriea.it/image/private/fl_attachment/prd/aegoankwttfmjaamki5o.pdf), [Serie B playoff precedent](https://www.legab.it/news/il-regolamento-dei-playoff-e-dei-playout-della-serie-b-conte-it), [TFF five-team playoff](https://www.tff.org/Resources/TFF/Documents/STATULER/2026-2027/2026-2027-sezonu-tff-1-lig-musabakalari-statusu.pdf) | Coppa Italia uses 44 entrants with eight late seeds when all feeder fields are present. First-year seed selection, Serie C nominations, the Serie B gap threshold, equal-point exceptions and lower-tier playouts remain provisional. |
| Austria, Belgium and Wales | [Austrian points change](https://www.bundesliga.at/de/news/artikel/neu-ab-2026-27-keine-punkteteilung-neuer-tv-verteilungsschluessel-inkl-oesterreicher-topf), [calendar](https://www.bundesliga.at/de/news/artikel/rahmenterminplan-fuer-die-saison-2026-27), [Belgian expansion](https://www.proleague.be/nieuws/vanaf-seizoen-26-27-met-18-clubs-in-de-jupiler-pro-league), [Cymru conferences](https://faw.cymru/cymru-leagues/news/the-new-structure-how-the-novira-cymru-premier-will-work/) | July has 18 Belgian and 16 Welsh top-flight clubs. January cannot reconstruct entrants for an expansion. Belgium drops the split but retains 16, Wales retains its 12-club structure. Transition promotions, U23 protections and some European playoffs are absent. |
| Northern Europe | [Finland](https://www.veikkausliiga.com/veikkausliiga/sarjajarjestelma), [Sweden](https://www.svenskfotboll.se/serier-cuper/kvalspel/kval/), [Norway](https://www.fotball.no/tema/nff-nyheter/2026/slik-spilles-kvalifiseringskampene/), [Estonia](https://jalgpall.ee/voistlused/uudised/eesti-jalgpalli-liit-avaldas-teise-liiga-ja-teise-liiga-b-kalendri-n25761?siteacc=events), [Lithuanian withdrawal](https://www.lff.lt/priimtas-sprendimas-del-fk-riteriai-tolimesnio-dalyvavimo-toplygos-pirmenybese/) | Sweden's third and fourth contest a two-leg tie before meeting the incumbent. Norway uses a ladder. Nordic reserve eligibility, inter-group ties and exact dates remain approximate. The 13-club Estonian north-west pack is held out because the announced field had 14. |
| British and Irish divisions | [SPFL playoffs](https://spfl.co.uk/news/play-off-schedule-confirmed), [Irish league dates](https://www.leagueofireland.ie/news/key-dates-schedule-confirmed-2026-loi-season/), [Irish playoff format](https://www.leagueofireland.ie/news/explained-sse-airtricity-mens-first-division-play-offs/), [Northern Irish split](https://www.nifootballleague.com/news/2026/may/championship-format-confirmed-for-202627-season/), [English divisions](https://www.thefa.com/news/2026/may/14/nls-club-allocations-2026-27) | Scottish third meetings use generated venues. Regional balancing, the Scottish pyramid playoff, non-league qualification and many early cup rounds are omitted. |
| Other formats | [Malta's period rules](https://www.maltafootball.com/2026/08/12/vbet-malta-premier-2026-27-what-will-change-as-from-this-season/), [Moldovan championship](https://www.fmf.md/cdn/docs/Regulamentul%20Campionatului%20RM%20la%20fotbal%202026-2027%20%28ComEx%2019.06.2026%29%20.pdf), [Romanian second tier](https://www.frf.ro/recomandate/modificari-in-sistemul-competitional-al-ligii-2-casa-pariurilor-numarul-de-echipe-creste-la-22/), [Bulgaria](https://www.rsssf.org/tablesb/bulg2026.html) | Malta uses two split periods and conditional deciders. Exceptional place comparisons use aggregate order. Moldova omits the interdivision pool. Romanian lower groups use contiguous ranking bands. Other regional or changing formats can stop at the regular table. |
| European access | [UEFA entry rules](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-3-Entries-for-the-competition-Online), [2026/27 entry rounds](https://bkassies.nl/uefabackup/qual2026.html), [Dutch playoff](https://www.knvb.nl/downloads/bestand/29579/reglement-play-off-europees-ticket-seizoen-2025-26), [Liechtenstein clubs](https://www.lfv.li/breitenfussball/vereinsfussball/erwachsenenfussball/) | Fixed bands approximate 2026/27. The engine retains the published qualifying draw and estimates missing direct entrants by strength. It simulates Dutch and Danish European playoffs. It lacks dynamic coefficients, performance places, full vacancy rebalancing, country protections and draw pots. C2 reserves or marked synthetic clubs can fill vacancies. |

**General limits.** Most dates are generated within season windows. The calendar avoids duplicate bookings without guaranteeing rest days or replicating every international break. Rules continue into future years by assumption. Parallel feeders exchange in stable code order, without geographic reassignment. A name-based filter screens obvious reserve sides and cannot determine parent relationships. The regional tables and generic two-meeting defaults in the matrix are partial models. Official multi-team ties, licensing, eligibility, appeals, exceptional deductions and cup rounds have not all been verified. Generated cups are separate options. An absent cup cannot identify its actual winner. Selecting the whole catalogue can produce large save graphs because C2 reprojects from the start after each command.

## C3A integration notes

No new required database field, endpoint, club identifier or change to `prepareClubs.py`. Preserve the original pack start, competition code, season, tier, IDs, counts, scores, deductions, optional schedules and same-start reserve. Never import July observations into January saves. The optional fields for split groups, period tables, deciders and entry rounds belong to the engine or view.

The sibling C3A checkout at `104fb10` supplied a read-only C0.3 fixture directory for the expansion tests. This checks the common pack interface and replay under its different ratings. It does not exercise a combined application, C3A's importer, crest loading or squad views.

- Retain C3A's release manifest, profile validation, cache and old-database migration. In database.ts keep the generated entry factory ahead of network loading and validate each generated code and season. A future published cup with an overlapping code needs explicit source precedence and draw support before enabling it.
- Combine Selection.tsx and Competition.tsx with C3A's labels, squads and crests. Preserve the new optional fixture, movement and table fields in contract.ts. In saves.ts keep C3A's database checks and C3B's version-aware engine validation. Database version and simulation version vary independently.
- Reconcile package scripts, browser catalogue totals and clubIntegration.mjs. Source counts stay at 239 and 173. The picker shows 270 and 204 including generated options. Compare C0.2 and C0.3 preview migration under the **same** engine version. Use a legacy C2 snapshot for a C2 replay comparison.
- Useful future optional evidence includes reserve or parent IDs, licence and withdrawal dates, regional assignments, disciplinary tie totals, exact domestic round windows, prior finishers, cup draws and phased standings. Keep absence explicit. Ratings and squad evidence must remain dated separately.

## Verification

```sh
npm run test:clubs
npm run test:clubs:long
npm run test:clubs:expansion
npm run test:clubs:expansion -- ../club-c3a/public/clubs/c0-3
node scripts/clubCoverage.mjs
npm run test:engine
npm run replay
npm run test:editions
npm run build
npm run test:clubs:browser
npm run test:mobile
npm run test:performance
```

The optional second expansion invocation accepts a prepared release directory. Browser tests use a local loopback preview and temporary Chrome profiles. Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs and CHROME_BIN to the Chrome executable if required.

| Check | Local result |
| --- | --- |
| Foundation, C2 engine, bridge and integration | Passed both starts, all 412 sourced packs and 8,512 earlier results. Includes 32 English division subsets per start, published draws, edits, failure recovery, storage and isolation of historical-only entries. |
| C3B catalogue | Passed seeds 19 and 729 per start through 30 June 2029. Four C0.2 runs covered 2,706 completed archives and 846,347 fixtures including historical and scheduled games. Checks include field sizes, season boundaries, duplicate bookings, played results, eligibility, transfers between divisions and UEFA places. |
| Linked and detailed | Passed seed 17 through June 2030 for mixed partial selections. Direct background and stepped mixed-detail runs agreed after removal of generated detail. JSON resume and missing-link closure passed. |
| C2 pilot long runs | Passed both dates and five seeds through 30 June 2036, 1,250 archived editions and 442,135 archived fixtures. These runs use the pilot selection. |
| Legacy comparison | Loaded the base engine from the separate integration checkout. Both dates validated on C3B and the next Swedish rollover serialized identically for seed 7, English, Swedish, German records and UEFA packs. |
| National regressions | Engine, replay and edition suites passed, including 625 audit runs, 273 editions and 100,000 simulated matches. |
| Browser and build | TypeScript, Vite, club flows at 360 and 1280 pixels, mobile save import/reload and performance tests passed. Club code remains deferred. Existing large-bundle warnings remain. Browser tests cover selected timelines, not a full-catalogue IndexedDB stress test. |

Private data and local build products stay ignored. The branch has no main merge, push or deployment.
