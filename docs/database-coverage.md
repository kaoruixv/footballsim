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

The catalogue counts game player IDs. Some footballers have separate IDs for different spells, associations or spellings. Synthetic placeholders and generated players are excluded.

| Evidence | Records | Senior squad eligibility |
| --- | ---: | --- |
| Debut and final cap | 8,311 | Both years are inclusive, even for a one-year career |
| Debut only or debut and later appearances | 2,852 | Starts at debut and uses a projected end that includes all recorded caps |
| Final cap only | 1 | From the first recorded appearance through the final cap |
| Recorded appearances with neither endpoint verified | 1 | From the first through the last recorded appearance |
| World Cup selection with unconfirmed caps | 8 | Available only at the recorded World Cup |
| No official senior caps for that team | 173 | Only an explicitly documented World Cup selection qualifies for a senior squad |

Beta 0.7.42 reviewed all 28 records without a verified debut. The catalogue now has 11,163 sourced debuts. All 211 current teams have at least one sourced debut and later appearance. Of those teams, 166 have a sourced final cap when counted by the association represented.

### Original records and replacements

The [replacement register](international-player-replacements.csv) records all 26 changes to the senior pool. Each row identifies the old entry, team, position, replacement, and source. A dash means the original has no retained World Cup selection. The dates in the [career source index](international-career-sources.csv) belong to the replacement's own ID.

- Eighteen unmatched entries were replaced by documented internationals from the same association, era and position. For example, [Malique Roberts](https://www.national-football-teams.com/player/82087/Malique_Roberts.html) has a separate ID from Malian Roberts. The new players use the previous slots’ estimated base ratings. Old saved ratings and suspensions are not reassigned to another person.
- Eight reserves retain their recorded World Cup selection. A squad list alone does not establish a senior appearance or prove a player was uncapped. Egypt and Morocco each gained two internationals for ordinary selection in that era. [Hassan Abdin played in 1936](https://www.zamalek-eg.net/versusGREECE.html), so he cannot take a 1934 slot. Four North Korean players already in the catalogue [started against Portugal in 1966](https://www.fifa.com/en/articles/portugal-korea-dpr-eusebio-england-1966). Their existing IDs cover the positions. The two spellings of Pak Doo-ik now share [a 1965 debut](https://www.11v11.com/matches/korea-dpr-v-australia-24-november-1965-229250/) and count as one player for selection.
- Both remaining originals have senior appearances. [Kilasu Massamba’s matches](https://www.11v11.com/players/kilasu-masamba-192747/) include the 1973 qualifier against Cameroon. Selection runs from 1972 through 1976, with both endpoints unverified. For Jean-Pierre Tokoto, [a 1982 account](https://auniao.pb.gov.br/servicos/copy_of_jornal-a-uniao/decada-de-1980/1982/abril/13-04-1982.pdf#page=9) names Ghana in 1966, but [Cameroon’s fixture register](https://www.rsssf.org/tablesk/kam-intres.html) lists no such senior match that year. The first recorded appearance used for selection is in 1972. His final cap was in 1982.

### Final caps and appearance checks

- [Bermuda’s Reggie Lambe](https://bbc.bm/reggie-lambe-announces-international-retirement) last played in [2025](https://www.national-football-teams.com/player/24941/Reggie_Lambe.html). [Gambia’s Modou Jobe](https://alkambatimes.com/modou-jobe-returns-to-national-duty-as-gambia-u-17-goalkeepers-coach/) last played for the national team in [2023](https://www.national-football-teams.com/player/26393/Modou_Jobe.html).
- A comparison with Fjelstul’s 1970–2022 men’s World Cup appearances covered 5,206 linked player records. Six ranges excluded a match played. The updated final years are [Carlos Gallo, 1993](https://www.national-football-teams.com/player/17979/Carlos_Gallo.html), [José António, 1986](https://national-football-teams.com/player/34489/Jose_Antonio.html), [Miguel Ángel González, 1978](https://rfef.es/es/selecciones/jugadores/miguel-angel), [Lee Ho, 2014](https://www.kfa.or.kr/archive/player_record.php?act=detail_view&player_idx=15156), [Hussain Ghuloum Abbas, 1998](https://national-football-teams.com/player/67356/Hussain_Ghuloum_Abbas.html) and Ernesto Aparicio, 1972. Aparicio’s dates are an inference from [1970 lineups](https://elbaloncuscatleco.com/copamundo1970-archivos.html), [1971 and 1972 appearances](https://elbaloncuscatleco.com/copamundo1974-historia.html) and the [subsequent match archive](https://elbaloncuscatleco.com/copamundo1978-historia.html). The World Cup comparison checks consistency with appearances. Other matches may be missing.
- Egypt’s [1932 team list](https://www.11v11.com/teams/egypt/tab/players/season/1932/) adds a later appearance for Yacout El-Soury. His final cap is still unconfirmed.

### Earlier checks

- [Vicente Francisco Pérez](https://arogeraldes.blogspot.com/2021/08/un-solo-partido.html) played his [only senior match against Uruguay](https://www.historialbiceleste.com/partidos/168) in 1932. The [Göteborg archive](https://www.goteborgsalliansen.se/spelare/Carl-Jonsson_107) links Carl Jonsson to Karl Erik Johnsson of GAIS. The [Swedish federation](https://www.svenskfotboll.se/48ff19/globalassets/svff/dokumentdokumentblock/historia-och-statistik/hlandslagsmn1908-2.pdf#page=9) records all three of his caps in 1932. Both players retain their 1934 World Cup selections.
- [Gibson Sembuli’s 1974 selection from Jogoo FC](https://shaffih.blogspot.com/2011_06_05_archive.html) matches his [start against Uganda](https://www.national-football-teams.com/player/73767/Gibson_Sembuli.html). His final year remains open.
- [Simon Tchobang’s 1981 appearance](https://www.national-football-teams.com/player/97509/Simon_Tchobang.html) was unofficial. The [Belgian federation’s register](https://footbelsite-prod.rbfa.be/fr/equipes-nationales/diables-rouges/tous-les-diables-rouges) lists Charles Simons, a different player from the [Liersche reserve](https://www.broese.nl/BookApi/GetSample?guid=3e10626f-12a4-4ac1-b361-3c4eb3f73c9c#page=10). René Simons is treated as uncapped. Rabby Nzingoula [declined Congo’s call-up](https://www.allezpaillade.com/selection/rabby-nzingoula-un-international-en-attente/) and has [French youth appearances](https://www.fff.fr/equipe-nationale/joueur/11244-nzingoula-rabby/fiche.html). No senior Congo match was found through 2026. Revisit his status if he plays.
- Scotland’s records end in [1975 for Billy Bremner](https://www.londonhearts.com/Scotland/players/williamjohnbremner.html) and [1991 for Mo Johnston](https://londonhearts.com/scotland/players/mauricejohnston.html). [Karl Odermatt](https://www.fussball-schweiz.ch/nationalspieler-ehemalige/portraets-l-q/odermatt-karl/) played for Switzerland from 1963 to 1973.
- [Colombia’s 1963 appearances](https://www.11v11.com/teams/colombia/tab/stats/option/appearances/season/1963/) include Marcos Coll and Rolando Serrano. [Peru’s international register](https://www.rsssf.org/miscellaneous/peru-recintlp.html) puts the final caps of Nicolás Fuentes, Alberto Gallardo and Hugo Sotil in 1971, 1972 and 1979 respectively. Both of Sotil’s World Cup IDs use the same years.
- [John Matkin’s match log](https://www.national-football-teams.com/player/51514/John_Matkin.html) runs from Myanmar in 2013 to Singapore in 2023. His cutoff relies on [Soccerway’s end-of-career status](https://www.soccerway.com/player/matkin-john/h0LZyQtF/). No federation retirement announcement was found.

- Egypt’s [1932 match against Hungary](https://www.zamalek-eg.net/versusHUNGARY.html) and the [1932 player list](https://www.11v11.com/teams/egypt/tab/players/season/1932/) place Ali El-Kaf and Hassan Raghab in the team two years before the World Cup. The [1936 Greece match](https://www.zamalek-eg.net/versusGREECE.html) and [Berlin Olympics](https://www.zamalek-eg.net/versusAUSTRIA.html) extend four existing final years from 1934 to 1936. We used the senior side’s prewar Olympic appearances and [Egypt’s fixture calendar](https://www.zamalek-eg.net/SocEgyptianMatches.html), which has a gap from 1936 to 1948. The [1934 Yugoslavia listing](https://www.zamalek-eg.net/versusYUGOSLAVIA.html) for Gaber El-Souri is absent from the [other match archive](https://www.national-football-teams.com/country/57/1934/Egypt.html). His 1928 debut is recorded under Yacout El-Soury and his final year remains open.
- [El Balón Cuscatleco](https://www.elbaloncuscatleco.com/copamundo1970-archivos.html) lists Genaro Sermeño as a substitute against Haiti in 1969. The [RSSSF qualifying sheets](https://www.rsssf.org/tablese/elsal-intres-detwcq.html) omit the substitution, but a [Salvadoran account](https://www.elgrafico.com/selecciones/El-dia-que-Ramon-Martinez-clasifico-a-El-Salvador-a-su-primer-Mundial-20240804-0005.html) describes his involvement in the winning goal. We used 1969 for the debut. [Élmer Acevedo started against the Soviet Union in February 1970](https://www.rsssf.org/tablesu/ussr-intres7079.html). Both final years remain open.
- [Norjmoogiin Tsedenbal’s match history](https://www.national-football-teams.com/player/30309/Norjmoo_Tsedenbal.html) ends in 2021, the year of his [retirement announcement](https://eguur.mn/211173/). For [George Shaya](https://www.national-football-teams.com/player/100227/George_Shaya.html) we used the 1969 World Cup qualifiers. The [Rhodesia fixture list](https://www.rsssf.org/tablesz/zimb-intres.html) flags the status of other representative games as uncertain.
- The uncapped classification uses the available senior records. [Politika](https://www.politika.rs/sr/clanak/530339/sport/mundijal-debitanti) explicitly reports no caps for Božidar Marković. We checked [Cuba’s 1930–49 teams](https://www.rsssf.org/tablesc/cuba-intres-det30.html) for Carlos Oliveira, [US lineups](https://www.rsssf.org/tablesu/usa-intres-det69.html) for both Gard and Gardassanich, and [Peru’s pre-tournament record](https://elcomercio.pe/deporte-total/futbol-peruano/mundial-1930-el-plantel-completo-de-peru-con-manguera-villanueva-y-el-primer-extranjero-noticia/) and later 1930s lineups for Julio Quintana. These three classifications are inferences from match records. South Sudan goalkeeper [Godwill Yogusuk](https://www.transfermarkt.co.uk/godwill-yogusuk/profil/spieler/1111644) has youth appearances and zero recorded senior caps.

- [Uruguay’s federation](https://www.auf.org.uy/historico-jugadores/1/pag/53/) places Francisco Cámera’s senior appearances in 1964. His 1970 World Cup selection remains available for that tournament. [South Korea’s archive](https://www.kfa.or.kr/archive/player_record.php?act=detail_view&player_idx=151551) credits Sang-yi Lee with 11 senior appearances from 1949 to 1954. Its birth year differs from the imported World Cup record, which this audit leaves unchanged. [Deuk-soo Kang’s record](https://www.kfa.or.kr/archive/player_record.php?act=detail_view&player_idx=60653) lists youth matches only.
- [Paraguay’s 1930 match sheets](https://www.rsssf.org/tablesp/para-wc.html) and [tournament statistics](https://fbref.com/en/squads/d2043442/1930/Paraguay-Men-Stats) contradict the claim that Bernabé Rivera played twice at the tournament. We used the [zero-cap record](https://fr.wikipedia.org/wiki/Special:PermanentLink/192659157) and retained his selection.
- [Jean-Pierre Tokoto](https://www.camfoot.com/interview/jean-pierre-tokoto-au-sujet-des394%2C227997.html) recalled an early call-up. His [documented matches](https://www.national-football-teams.com/player/58338/Jean_Pierre_Tokoto.html) include 1972 and 1975, before the previous estimate. His [retirement after the 1982 World Cup](https://blagues-afrique.blogspot.com/2018/04/histoire-jean-pierre-tokoto-cameroun.html) supports a final cap in 1982. The debut remains uncertain.
- North Korea’s [1988-born defender Nam-Chol Pak](https://www.national-football-teams.com/player/31860/Nam_Chol_Pak.html) debuted in 2007. The midfielder of the same name debuted in 2004. Both last played in 2012. For [Kum-chol Choe](https://www.national-football-teams.com/player/22998/Kum_Chol_Choe.html) we used June 2011. [11v11](https://www.11v11.com/teams/korea-dpr/tab/stats/option/appearances/) gives a later appearance, but the [Yemen match sheet](https://www.national-football-teams.com/matches/report/13169/Yemen_North_Korea.html) and [qualifier lineups](https://statfaneuro.narod.ru/001-WORLDCUP/082-2018/2018_qual_afc.html) both omit him on 11 June 2015.
- Aïssa Mandi and Seko Fofana finished in 2026. [Stoppila Sunzu’s match log](https://www.national-football-teams.com/player/24680/Stoppila_Sunzu.html) ends in 2024. We used [BeSoccer’s retired status](https://www.besoccer.com/player/Stopilla-Sunzu-43406) for Sunzu. Elmer Acevedo’s record extends to at least 1970, with no confirmed final year.

[Jamal Al-Khorabi’s match record](https://www.rsssf.org/intldetails/1989as.html) places him with North Yemen in 1989. His [national team history](https://www.national-football-teams.com/player/19715/Jamal_Ali_Al_Khorabi.html) also covers unified Yemen from 1990 through 1997. These spells now have separate IDs. The original ID stays with unified Yemen. [George Shaya started for Rhodesia in 1969](https://www.11v11.com/matches/rhodesia-v-australia-23-november-1969-230831/). The game keeps that appearance under his existing Zimbabwe ID, which also supplies the historical Rhodesia squad.

[Naïm Sliti’s match log](https://fbref.com/en/players/2e0367a6/matchlogs/2025/c656/summary/Naim-Sliti-Match-Logs) shows he played against Tanzania in December 2025 and was unused against Mali in January 2026. [FIFA reported his retirement](https://www.fifa.com/fr/tournaments/mens/worldcup/canadamexicousa2026/articles/liste-tunisie-mondial-2026) in 2026. [New Zealand’s 2026 World Cup selection](https://www.nzfootball.co.nz/newsarticle/165753?newsfeedId=576109) lists Tommy Smith with 56 caps. His [last appearance](https://www.national-football-teams.com/player/36528/Tommy_Smith.html) was in 2024 and he [moved into coaching](https://www.friendsoffootballnz.com/2026/09/18/all-whites-hand-defender-tommy-smith-specialist-role-on-coaching-staff/) with the same total. The importer adds that 2026 selection separately from the 1930–2022 archive.

A retirement announcement helps establish that a career ended. The last match played determines the year. [Joe Allen’s match record](https://www.national-football-teams.com/player/31571/Joe_Allen.html) includes his return for Wales before his [retirement in 2025](https://faw.cymru/news/joe-allen-retires-swansea-city-cymru/). [Kassem El Zein’s last appearance](https://www.national-football-teams.com/player/57492/Kassem_El_Zein.html) was in 2025. He was an [unused substitute against Yemen in 2026](https://www.11v11.com/matches/lebanon-v-yemen-04-june-2026-392993/). [The Czech federation](https://www.fotbal.cz/facr/smutna-zprava-zemrel-vladimir-kos/a6346) confirms that Vladimír Kos never played an official senior match, despite his place in the 1962 World Cup squad.

The [remaining records](international-career-gaps.csv) distinguish a missing debut from an open or disputed end. A latest known cap may be the debut itself. It never establishes retirement on its own. Regenerate the report with `node scripts/careerAudit.mjs --write` or check it with `node scripts/careerAudit.mjs`.

### How the dates are used

- `internationalPlayerCareers.json` records the first senior cap, final senior cap or both. When the debut is unknown, regular senior selection starts at the first documented appearance. The optional `capYears` list records individual appearances and may be incomplete. A player can be picked between verified endpoints even in a year with no documented match. The final cap can precede a retirement announcement or the end of a club career.
- A World Cup squad listing can establish tournament eligibility outside the cap years. Olympic eligibility is handled separately. For example, [Ryan Giggs finished playing for Wales in 2007](https://www.rsssf.org/miscellaneous/wal-recintlp.html). His 2012 Olympic appearances for Great Britain do not extend that career. [Kyle Walker’s last England match was in 2025](https://www.englandfootball.com/articles/2026/Mar/10/englands-kyle-walker-announces-international-retirement-20261003), before he announced his retirement in 2026.
- `otherInternationalEvidence.json` lists [uncapped players](uncapped-players.csv) separately. It also stores [individual appearances](individual-cap-sources.csv) for Kilasu Massamba, whose endpoints remain uncertain. He and Tokoto both have World Cup appearances. The World Cup years adapt the [Fjelstul World Cup Database match appearances](https://github.com/jfjelstul/worldcup/blob/35a8667f518b07469182ae16d35574dd0e7a00fb/data-csv/player_appearances.csv), © Joshua C. Fjelstul, Ph.D., under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- On legacy entries assigned to a successor country, `capNationId` identifies the historical team the dates belong to. For players with distinct entries for Yugoslavia and Serbia and Montenegro, dates are recorded for each team separately. For example, [Savo Milošević’s appearances](https://www.rsssf.org/miscellaneous/milosevic-intlg.html) cover 1994–2002 and 2003–2006 respectively. The [player source index](international-career-sources.csv) uses that association in its nation column. `internationalPlayerAliases.json` links alternate names for squad selection and suspensions while preserving existing save IDs.

### Sources and limits

The source index covers added and revised records. Checks used player IDs and biography links from the World Cup database, association, names, known birth dates and actual appearances. They included [RSSSF](https://www.rsssf.org/intlp-countrywise.html), [National Football Teams](https://www.national-football-teams.com/), [11v11](https://www.11v11.com/internationals/), federation records, [Wikidata](https://www.wikidata.org/), match reports and linked Wikipedia biography revisions in several languages. These are sourced historical ranges, with verification varying by record. Language editions can share underlying sources. Some ranges rely on a single biography. Where dates differed, individual match logs, federation records or corroborating career summaries helped resolve them. Unresolved dates remain unverified. Recent appearances are kept open without evidence of a career ending. A team sheet, youth appearance or a gap in a match archive cannot establish a debut or a retirement by itself.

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
