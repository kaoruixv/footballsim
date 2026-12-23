# Nation profile and database expansion • Beta 0.7.19

## Ranking trajectories
The chart records the game's worldwide FIFA-points ordering (points then Elo then ID),
once at the end of each simulated year, with a live point for the current year.
It is a simulated ranking even before FIFA began publishing its official ranking.
The snapshots are part of the saved branch, including fast-forward checkpoints,
backup/restore and manually skipped seasons. Previous saves did not store this
information; the chart begins recording on their next advance. Missing and inactive
years are gaps rather than a fabricated historical trajectory.

## Men’s World Cup player observations
`src/data/historical/worldCupSquadPlayers.csv` is an adaptation of the Fjelstul
World Cup Database, © 2023 Joshua C. Fjelstul, Ph.D., CC BY-SA 4.0.
[Source revision](https://github.com/jfjelstul/worldcup/tree/35a8667f518b07469182ae16d35574dd0e7a00fb/data-csv) ·
[License](https://creativecommons.org/licenses/by-sa/4.0/).
The reproducible importer reads squad membership (not just players who appeared),
filters out women's tournaments, maps historical associations, removes names already
in the curated database, and preserves edition observations separately from estimated
eligibility windows. 7,595 player spells across 85 associations are included.
The dates are modeled ±2 years before and +1 year after a World Cup, bridging consecutive
appearances; they are not independently verified career start/end dates. Player skill
is an estimate based on the historical national team's Elo, never a sourced statistic.
The archive includes 1930–2022; existing current-era data remains.
Some name aliases may remain despite accent-insensitive deduplication. Synthetic
players remain available for incomplete squads and are excluded from the real-player count.
Additional Kazakh players are based on [11v11 2013–14](https://www.11v11.com/teams/kazakhstan/tab/players/season/2014/)
and [DFB 2013 match report](https://www.dfb.de/fileadmin/_dfbdam/231695-DFB_aktuell_02_2013.pdf#page=31);
2012–15 eligibility and individual ratings are estimates.

## Senior international careers

`src/data/historical/internationalPlayerCareers.json` links verified senior international years to existing game player IDs. `debutYear` and `finalCapYear` are inclusive calendar years for the player's national team. `capYears` adds individual years with a recorded appearance. It can be incomplete. World Cup squad listings are kept separately and can establish World Cup eligibility in a year without a cap. International duty between verified endpoints is eligible for simulation, including years with no recorded appearances.

For recent careers without a confirmed end, a last observed match establishes another cap year. The player card shows that year as the last recorded cap. The existing projected end remains in use and can extend to cover later verified appearances. Players without a verified debut retain the legacy simulation window. Retirements from senior international football can precede the end of a club career.

The expanded catalogue contains 8,840 sourced player records, including 6,220 with a final-cap year. All 211 current national teams have at least one sourced debut and later cap. Of those teams, 149 have at least one verified final-cap year. All 14 historical associations that have individual senior player entries also have career evidence. Some player records still lack a verified debut or final cap.

The expansion matches senior appearance tables and referenced individual biographies to the existing player IDs. It checks association, names, known birth years and World Cup squad observations. Tables that report a latest appearance can supply that year even when a career remains open. Where sources disagree, individual federation or match records can resolve the discrepancy. Other conflicts leave one or both bounds unverified. The source index covers the new or revised facts and links to individual biography revisions where used. [Player source index](international-career-sources.csv), [RSSSF country index](https://www.rsssf.org/intlp-countrywise.html), [11v11 international archive](https://www.11v11.com/internationals/).

The initial coverage matches game names, known aliases and national associations to the RSSSF international records. Coverage varies with the depth of each source and the player IDs in the game. [Argentina](https://www.rsssf.org/miscellaneous/arg-recintlp.html), [Brazil](https://www.rsssf.org/miscellaneous/braz-recintlp.html), [Colombia](https://www.rsssf.org/miscellaneous/col-recintlp.html), [Egypt](https://www.rsssf.org/miscellaneous/egy-recintlp.html), [England](https://www.rsssf.org/miscellaneous/eng-recintlp.html), [France](https://www.rsssf.org/miscellaneous/fran-recintlp.html), [Germany](https://www.rsssf.org/miscellaneous/duit-recintlp.html), [Italy](https://www.rsssf.org/miscellaneous/ital-recintlp.html), [Japan](https://www.rsssf.org/miscellaneous/jap-recintlp.html), [Mexico](https://www.rsssf.org/miscellaneous/mex-recintlp.html), [Netherlands](https://www.rsssf.org/miscellaneous/ned-recintlp.html), [Portugal](https://www.rsssf.org/miscellaneous/port-recintlp.html), [Russia](https://www.rsssf.org/miscellaneous/rus-recintlp.html), [Spain](https://www.rsssf.org/miscellaneous/span-recintlp.html), [United States](https://www.rsssf.org/miscellaneous/usa-recintlp.html), [Uruguay](https://www.rsssf.org/miscellaneous/uru-recintlp.html).

- Russia's 2004 data covers all 32 players who appeared in a senior international that calendar year, including friendlies and World Cup qualifiers. The simulator selects a squad from that pool, with estimated ratings for 19 newly catalogued players. The 23-player Euro finals selection was a separate event. [Russia 2004 match and player records](https://www.national-football-teams.com/country/152/2004/Russia.html), [UEFA's Euro 2004 squad list](https://www.uefa.com/newsfiles/187172.pdf#page=14).
- Additional career checks cover Kantonistov, Sharonov, Bugayev, Boyarintsev and Dzyuba’s 2025 return. [Kantonistov](https://www.rfs.ru/team/83/players/kantonistov-lyubomir-danilovich), [Sharonov](https://www.rfs.ru/national/players/sharonov-roman-sergeevich), [Bugayev](https://en.wikipedia.org/wiki/Aleksei_Bugayev), [Boyarintsev](https://en.wikipedia.org/wiki/Denis_Boyarintsev#Russian_national_football_team), [Dzyuba](https://rsssf.org/miscellaneous/dzyuba-intlg.html).
- Individual retirement and final-cap records supplement the national tables. [Gerd Müller](https://www.dfb.de/news/phaenomen-und-bomber-gerd-mueller-waere-heute-80-geworden), [Thomas Müller](https://www.dfb.de/news/detail/weltmeister-thomas-mueller-beendet-karriere-im-nationalteam-263055/), [Manuel Neuer](https://www.dfb.de/news/detail/weltmeister-manuel-neuer-tritt-aus-nationalmannschaft-zurueck-263817/), [Luis Suárez](https://www.fifa.com/es/tournaments/mens/worldcup/articles/luis-suarez-despedida-uruguay-fin-de-una-era), [Lionel Messi](https://www.fifa.com/en/articles/lionel-messi-argentina-international-career), [Cristiano Ronaldo](https://www.fifa.com/en/tournaments/mens/worldcup/articles/cristiano-ronaldo-portugal-retirement).

## Stadium expansion
The new fixed records use dated opening or reopening information, approximate
venue capacities (usually modern configuration, not year-by-year capacities),
and explicitly estimated city-level coordinates. Stadiums are real football grounds
but not all held senior international fixtures. Existing qualifying observations are
reconciled with the fixed catalogue where known. Older match evidence is separately
listed in the nation profile and does not imply present availability.
Sources for additions:
- [Kazakhstan venues](https://stadiumdb.com/stadiums/kaz), [opening years](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Kazakhstan).
- [Bosnia and Herzegovina venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Bosnia_and_Herzegovina), [StadiumDB](https://stadiumdb.com/stadiums/bih/).
- [Tunisia venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Tunisia), [Josoor venue report](https://knowledgehub.josoorinstitute.qa/wp-content/uploads/2021/01/YGS-JI-Sustainability_CountryFocus_Industry_Tunisia.pdf#page=20).
- [Cyprus association venue report](https://www.cfa.com.cy/images/DownloadsGr/CYP_BM_report_07072022.pdf#page=43), [Cyprus venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Cyprus).
- [Tallinn A. Le Coq Arena](https://stadiumdb.com/stadiums/est/a_le_coq_arena).
- [Chile venues](https://futboldata.cl/site/lista-de-estadios), [National Library opening dates](https://www.memoriachilena.gob.cl/602/w3-article-127900.html).
- [Uruguay venues](https://www.stadiums.guide/south-america/uruguay/).
- [Canada CFL venue timeline](https://static.cfl.ca/wp-content/uploads/2026-CFL-Guide.pdf#page=189), [Tim Hortons Field](https://stadiumdb.com/stadiums/can/tim_hortons_field).
- [Denmark venues](https://arenakartan.se/en/denmark?sport=association-football).
- [Portugal EURO 2004 venue list](https://stadiumdb.com/tournaments/euro/2004/).
- [Netherlands stadiums](https://stadiumdb.com/stadiums/ned/).
- [Colombia venue list](https://www.stadiums.guide/south-america/colombia/), [Cali official guide](https://idesc.cali.gov.co/download/turismo/recursos_zonas/RT-71-C19p.pdf).

`node scripts/profileCoverageAudit.mjs` audits actual selected squads and available
named grounds at 1974, 2014 and 2026 (not all-time observations or placeholder venues).
Coverage targets remain incomplete, especially smaller countries and pre-1930 seasons.
- [Croatia venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Croatia).
- [Saudi government stadium historical guide](https://www.spa.gov.sa/en/N2220749), [Saudipedia](https://saudipedia.com/en/football-stadiums-in-saudi-arabia).
- [Egypt venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Egypt).
- [Estonia historical home grounds](https://en.wikipedia.org/wiki/Estonia_national_football_team), [Narva](https://en.wikipedia.org/wiki/Narva_Kreenholm_Stadium), [Pärnu](https://en.wikipedia.org/wiki/P%C3%A4rnu_Rannastaadion).
- [Latvia ground inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Latvia), [Skonto Stadium](https://en.wikipedia.org/wiki/Skonto_Stadium).
- [Lithuania venue inventory](https://en.wikipedia.org/wiki/List_of_football_stadiums_in_Lithuania), [LFF Stadium FA guide](https://englandsupporters.thefa.com/cfs-file/__key/communityserver-blogs-components-weblogfiles/00-00-00-00-05/Lithuania-Travel-Guide.pdf#page=15).

### Coverage audit results
| Year | Active associations | At least 5 named available grounds (before → after) | At least 10 real squad players (before → after) |
| --- | ---: | ---: | ---: |
| 1974 | 144 | 7 → 12 | 4 → 16 |
| 2014 | 209 | 15 → 28 | 4 → 41 |
| 2026 | 211 | 18 → 32 | 209 → 209 |

The release adds 80 fixed venue records. Across the 2026 active associations, 86
have at least one named available ground (81 previously); historical observations
are additional and not counted as available. Full year-specific coverage requires
further research.
