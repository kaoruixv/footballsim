# Northern Ireland · Irish FA Intermediate Cup

## January admission and field

The [19 November third-round draw](https://www.irishfa.com/news/2025/november/mccombs-coach-travel-intermediate-cup-round-three-draw) orders the hosts and opponents. The [Irish FA season ledger](https://www.irishfa.com/ifa-domestic/cup-competitions/mccombs-coach-travel-intermediate-cup/intermediate-cup-2025-26) resolves every November alternative. The [domestic calendar](https://www.irishfa.com/media/58871/key-dates-domestic-football-calendar-2025-26.pdf#page=3) and draw specify Saturday 24 January at 13:30. Reserve those 16 dates before league generation. Use the calendar’s fourth-round and quarterfinal windows. Later draws, dates and potential ground changes are projections at January. The semifinal window starts March 30. The final date was TBC.

| Tie | First drawn | Record | Opponent | Record |
|---|---|---|---|---|
| 1 | Desertmartin | Cup only | Dundonald | Cup only |
| 2 | Ballymacash Rangers | NIR.3 | Dunmurry YM | Cup only |
| 3 | East Belfast | Cup only | Dromara Village | Cup only |
| 4 | Cliftonville Olympic | Cup only | Sirocco Works | Cup only |
| 5 | Coleraine Reserves | Cup only | Rathfriland Rangers | NIR.3 |
| 6 | Crewe United | Cup only | St James Swifts | NIR.3 feeder |
| 7 | Islandmagee | Cup only | Oxford Sunnyside | NIR.3 |
| 8 | Kilmore Rec. | Cup only | Crumlin United | Cup only |
| 9 | Lisburn Rangers | Cup only | Dergview | NIR.3 |
| 10 | Moyola Park | NIR.3 | Dromore Amateurs | Cup only |
| 11 | Seagoe | Cup only | Newtowne | Cup only |
| 12 | St Mary’s (Newtownabbey) | Cup only | Ballyclare Comrades | NIR.3 |
| 13 | St Mary’s YC | Cup only | Holywood | Cup only |
| 14 | Ballymoney United | Cup only | Crumlin Star | Cup only |
| 15 | Strabane Athletic | NIR.3 | Wellington Rec. | Cup only |
| 16 | Malachians | Cup only | Comber Rec. | Cup only |

The outstanding second-round slots resolved as follows. The association ledger confirms all results before 1 January.

| Date in 2025 | Qualifier | Eliminated | Score from qualifier perspective |
|---|---|---|---|
| 15 November | Dromore Amateurs | Killymoon Rangers | 2–1 |
| 22 November | Desertmartin | AFC Craigavon | 6–0 |
| 22 November | East Belfast | Bryansburn Rangers | 6–4 |
| 22 November | Ballymoney United | St Oliver Plunkett | 1–0 |
| 22 November | Malachians | Tandragee Rovers | 2–1 |
| 29 November | Dundonald | Finaghy | 3–1 |

### Identity checks

- The January pack supplies seven exact third-tier IDs. St James Swifts already exists as a January conference candidate in `feederCatalogue.ts` and a July generated league member. Reuse its feeder ID across both starts. Resolve the real selection, including dependency packs, before deciding a club is missing.
- The other 24 are competition-only records from the registered draw, with stable IDs using the first 20 lowercase hexadecimal characters of SHA-256 over `NIR:ifa:intermediate:<squad name>`. The July guest records use the same registration keys. The simulation estimate of 1019 is the January NIR.3 participation prior. These records have null Elo and no league memberships.
- The [Irish FA draw](https://www.irishfa.com/news/2025/november/mccombs-coach-travel-intermediate-cup-round-three-draw) distinguishes Lisburn Rangers from Lisburn Distillery. Cliftonville Olympic and Coleraine Reserves each have their own stable squad identity and explicit parent. No invitation to a first team, no additional league, no automatic senior UEFA route.

## Rules and projected seasons

[2025–26 Irish FA competition rules](https://www.irishfa.com/media/59172/mccombs-coach-travel-intermediate-cup-rules-25-26.pdf#page=6), articles 1, 2, 10–16 and 18.

- The association approves each registered Intermediate squad and ground. Entry lasts one season. Fresh rounds are drawn by lot. The first team drawn has ground choice, subject to committee-approved venue changes. Single ties, neutral semifinals by default and a Windsor Park final unless the committee determines otherwise.
- If level after 90 minutes, play two periods of ten minutes and, if still tied, a shootout. The simulator scales its existing extra-time goal rate to 20 minutes and limits workload, player events and reports to 110. Untagged fixtures retain their 30-minute default.
- The [30 June entry deadline](https://www.irishfa.com/news/2026/june/deadline-approaching-for-national-cup-entries) does not identify a 2026/27 third round by July 1. Later editions require 16 dated, distinct home/away pairs in the registry. Require verified squad IDs and remove senior entrants in the two higher divisions. Project the later draw and match windows under the prior rules, subject to revision.

## July 2026 archive

The [competition results](https://www.irishfa.com/ifa-domestic/cup-competitions/mccombs-coach-travel-intermediate-cup/intermediate-cup-2025-26) supply all 31 ties from the January field through the final. Earlier rounds are outside this continuation. Archive only actual dates and results, including the Friday fixture, postponements, one published home reversal, four shootouts and the [April 21 final](https://www.irishfa.com/news/2026/april/crumlin-star-continue-intermediate-cup-dominance). Use separate ninety-minute scores when attested.

- [Round three](https://www.irishfa.com/news/2026/january/mccombs-coach-travel-intermediate-cup-third-round-recap) establishes Newtowne’s extra-time progression. [Fourth round](https://www.irishfa.com/news/2026/february/mccombs-coach-travel-intermediate-cup-fourth-round-recap) reports the weather delays.
- [Quarterfinal report](https://www.irishfa.com/news/2026/march/mccombs-coach-travel-intermediate-cup-quarter-finals-recap) gives Strabane Athletic’s on-field shootout victory. The [official semifinal notice](https://www.irishfa.com/news/2026/march/mccombs-coach-travel-intermediate-cup-semi-finals-draw) removes Strabane for fielding an ineligible player. Crumlin Star take the semifinal place. This ruling belongs to the archive only.
- [Semifinal report](https://www.irishfa.com/news/2026/april/crumlin-star-and-rathfriland-rangers-reach-intermediate-cup-final) confirms both extra-time ties, the 108th-minute winner and Crumlin Star’s successful shootout.
