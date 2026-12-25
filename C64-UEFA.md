# C6.4 UEFA qualification and coefficients

Base 2ee13c7adf5f3cc6902febc8d07f5b0e0820fe1f. Engine commit 5f8555f0e4aed97a4a40e2dcf56baa2f7463f4a9.
This is a standalone integration candidate for the C6.1–C6.2 engine. C6.3 is under separate development.

## Engine audit

* The bridge already adds the two partner competitions in background mode. The modern path runs through index.ts, pathways.ts and europe.ts. The pilot allocations in access.ts and qualify in europe.ts are still needed for old saves. The active access list uses allocation(rank), domestic awards, titleholders, rebalance and then two EPS.
* The existing qualifying builder already handles both paths, winner and loser slots, byes and transfers. Calendar.tie, protectedDraw, phaseDraw, standings, league-phase schedules, the knockout bracket and playMatch are reused. The former single-edition finish stopped at a shared round barrier.
* Use the new **Play all UEFA qualifying** action from any of the three competitions, even when it is waiting on another. The command is `{type:'simulateQualifying',competition,season}`. A single replay selects only qualifying and play-off legs across that season. It stops before league matches, leaves domestic games and the shared date alone and persists only individual fixture keys. Single-match, round and competition commands retain their C6.1 scope. A repeated request with no ready qualifiers does nothing.
* All ties in a wave must resolve before the next wave. A transfer uses the aggregate loser, including any decider. The published July Q1/Q2 dependencies must be consumed once, with unused UCL loser slots reserved for byes. A changed entrant changes fixture keys. Replay drops unreachable played keys, edits and rating windows, then rebuilds movements, draws and scores.
* January retains three 36-club fields, 324 league results and 72 remaining scheduled league matches. A missing pairing stays unresolved. July retains the published opening ties and the existing same-start late entrant selectors. Neither start consults the other start's draw. A strict historical cutoff can leave results unknown indefinitely. That blocks subsequent access instead of projecting fictitious winners.

## Transfer audit

[UEFA Article 15](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-15-Match-system-qualifying-phase-and-play-offs-Online) defines the routes. [Article 14](https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-14-Draw-system-qualifying-phase-and-play-offs-Online) describes seeding for unresolved ties. C means champions, L league and M main. Counts below are clubs in 2026/27 with seed 1701. January projects results and rebalances. July has the sourced draw.

| Round | January | July | Loser destination |
|---|---:|---:|---|
| UCL Q1 | 30 | 28 | UECL Q2C, with 1 / 2 byes to Q3C |
| UCL Q2C / Q2L | 24 / 6 | 24 / 4 | UEL Q3C / Q3M |
| UCL Q3C / Q3L | 12 / 8 | 12 / 8 | UEL play-off / league |
| UCL play-off C / L | 10 / 4 | 10 / 4 | UEL league |
| UEL Q1 / Q2 | 16 / 14 | 12 / 18 | UECL Q2M / Q3M |
| UEL Q3C / Q3M | 12 / 14 | 12 / 14 | UECL play-off C / M |
| UEL play-off | 24 | 24 | UECL league |
| UECL Q1 | 46 | 52 | Exit |
| UECL Q2C / Q2M | 14 / 90 | 12 / 86 | Exit |
| UECL Q3C / Q3M | 8 / 52 | 8 / 52 | Exit |
| UECL play-off C / M | 10 / 38 | 10 / 38 | Exit |

UCL has 29 direct + 5 C + 2 L. UEL has 13 direct + 12 winners + 11 UCL transfers. UECL has 5 C + 19 M + 12 UEL transfers. The 108 clubs are distinct. Each phase has 144, 144 or 108 league matches respectively, followed by knockout fields of 16, 16, 8, 4 and 2. There is no separate preliminary tournament in these editions.

## Coefficient data and validation

[UEFA club scoring](https://www.uefa.com/nationalassociations/uefarankings/club/), [association scoring](https://www.uefa.com/news-media/news/0252-0cda3876cf40-3b08507f16f2-1000--how-association-club-coefficients-are-calculated/) and the [access list](https://www.uefa.com/nationalassociations/uefarankings/accesslist/allcompetitions/) govern separate sporting and access windows. The original engine had annual scoring and an optional history input. Its opening bands were ordinal and ordinary saves had no numeric archive.

The bundled uefa-history.json contains annual facts from the Kassiesa archives for [countries 2025](https://kassiesa.net/uefa/data/method5/crank2025.html), [countries 2026](https://kassiesa.net/uefa/data/method5/crank2026.html), [clubs 2025](https://kassiesa.net/uefa/data/method5/trank2025.html) and [clubs 2026](https://kassiesa.net/uefa/data/method5/trank2026.html). Arrays start at 2020/21. Association and name matching with alias review mapped 433 local IDs. The annual club columns display two decimals. Values were restored to the nearest eighth and the final year cross-checked against [season points](https://kassiesa.net/uefa/data/method5/tcoef2026.html). January uses only 2020/21–2024/25 plus the 128 qualifying exit awards and [qualifying wins, draws and original divisors](https://kassiesa.net/uefa/data/method5/ccoef2026.html) from 2025/26. No 2025/26 main-phase point total is used by January. July also loads the completed 2025/26 season.

New three-competition states persist linked-v1 and pre-start history in options. Old snapshots retain their original policy. The completed Champions edition holds the single combined annual settlement. The query `uefaCoefficients(state,end)` uses starting years. For entry year Y use Y−1 for seeds and Y−2 for access. A club receives the larger of its five-season sum and 20% of its association sum. Repeated season records replace a year. Qualifying match points are halved for associations and transferred clubs count once. Shootout kicks do not enter match points. Knockout play-off points count only for associations. Club league minima and qualifying elimination awards stay separate from national points.

Checks include Bayern 135.250 and 147.500 at the two cutoffs, England 119.519 and a 23.903 floor in July, the Netherlands/Portugal access change, synthetic rank reversals, bonus boundaries, transfers, minima, edited scores and repeated settlement.

## C6.3 handoff and limits

Use `domesticAwards(cal,prior,order,year,preview)` as the shared boundary. Supply a map keyed by competition for the winter season starting Y−1 and calendar-year season Y−1. Completed first divisions supply table and continentalWinner, cups supply champion, England uses ENG.FA and ENG.EFL, Liechtenstein uses LIE.Cup only. Preview skips pending feeders. Background and detailed editions use the same inputs. Load requiredBackground before play, particularly the Swiss sources for Liechtenstein. Retain C6.3's domestic policy and the shared ReadonlySet finish selector when integrating. Include both policy flags in versionFor. A domestic preview must include the January opening balance when computing access from completed seasons. Do not apply a provisional EPS fallback to linked saves with unfinished UEFA results.

[UCL Article 3](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-3-Entries-for-the-competition-Online) and [UEL Article 3](https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online) govern titleholder vacancies. The current projection retains 53 league associations, Liechtenstein's cup and Russia's suspension. It respects existing country protection, prohibited pairs, excluded IDs and reserve eligibility. Unloaded divisions still use same-association reserves, then labelled placeholders. Deferred cups normally pass down. The C6.1 July pack lacks a Liechtenstein cup. C6.3 must resolve its single eligible entrant. Missing archived club identities use the association floor until they earn points. The archive is a secondary source. Bespoke licensing rulings, an EPS for a country without a league, future suspensions or format changes and exceptional UEFA circulars require new inputs. Future projections retain the current format. There is no generic historical preliminary tournament or arbitrary format editor.

## Reproduction

* `node scripts/clubUefa.mjs` passed both starts through 2032/33 (eight and seven settlements). Each generated season checked 54 associations, destinations, counts, knockout progression and holder access. JSON save validation and correction replay passed. A second run with 98 January and 94 July background packs completed through 2028/29.
* `node scripts/clubSeason.mjs`, `node scripts/allHistoricalClubFixtures.mjs` and `node scripts/strictHistoricalFixtures.mjs` passed. The 70-competition cutoff test retains 6,584 and 1,126 sourced results. January now checks both a blocked June cutoff and a playable January control.
* `npm run build` and `npm run test:release` passed. No browser interaction test or combined C6.3 build was run.
