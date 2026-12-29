# Extra European league results for private timelines

The import contains 3,038 full-time results from 21 domestic divisions across 27 competition seasons. Dates are local match days. The source check on 29 December 2026 used a cutoff of 28 December inclusive. The most recent game in this file was played on 27 December. Coverage varies by division.

## Sources and terms

- [Football-Data](https://football-data.co.uk/data.php) supplied results for private use. The main files use `https://football-data.co.uk/mmz4281/{season}/{division}.csv` for seasons 2526 and 2627, divisions B1, G1. Extra divisions use `https://football-data.co.uk/new/{division}.csv` for POL, DNK, AUT, NOR, SWE, ROU, FIN, RUS. Only dates, mapped teams and full-time scores were retained.
- [open-matchday](https://github.com/L1nu-X/open-matchday) supplied the other results from the [pinned 2026/27 snapshot](https://github.com/L1nu-X/open-matchday/tree/8feeda5e28fa35a29e0d736fde0e27f2552160ea/data). Its [terms](https://github.com/L1nu-X/open-matchday#license-and-attribution) allow non-commercial informational use with attribution. Original providers retain their rights. Soccerway supplied the selected feeds except GER.3 (OpenLigaDB) and NED.2 (ESPN). The importer reads only completed matches.
- This ledger is for the private game. Keep both data sources out of the public variant. Attribution for this copy is **open-matchday**, [repository](https://github.com/L1nu-X/open-matchday).

## Coverage and exclusions

| Source | Results | Included regular phases |
| --- | ---: | --- |
| Football-Data | 1,598 | Austria, Belgium, Denmark, Finland, Greece, Norway, Poland, Romania, Russia, Sweden |
| open-matchday | 1,440 | Cyprus, Czechia, German third tier, Dutch second tier, Polish second and third tiers, Russia, Slovakia, Ukraine and three Welsh divisions |

The January packs plus the newly imported scores complete the 2025/26 regular phase for Austria, Belgium, Denmark, Greece, Poland and Russia. No split or playoff scores are imported. Finland ends at the August 31 regular phase. July packs already supply the opening summer scores for Norway, Sweden and Finland. The Russian 2026/27 feeds cover July 24–August 2 and August 22–December 6, with a gap between them. The January Romanian snapshot lacks earlier standings results, so only 2026/27 is included.

Several feeds start after the first round, including Czechia, Ukraine, Polish lower levels and Wales. A recorded score belongs only to its actual date and directed pairing. Games absent from the source remain unresolved. Repeated home fixtures in Scotland, Switzerland, Ireland and Croatia require a round-aware mapping. This ledger omits those formats.

Lechia Gdańsk’s 2025/26 five-point deduction is already in `src/club/openingDeductions.json`. [The club’s statement](https://lechia.pl/komunikat-lechii-gdansk-7/) describes the disputed penalty. Match score imports leave that adjustment to the game. This audit checks scores and fixture slots. It does not certify every administrative standings adjustment.

## Reproduction

Run `python3 -B scripts/europeExtraLeagues.py INPUT_DIRECTORY --check` with the original CSVs from the links above. The check compares a fresh import with the committed ledger, validates one-to-one club mapping, prevents repeated directed pairings or same-day bookings, and checks completed regular seasons against the opening packs. The Football-Data links update over time.

For open-matchday, download `data/{directory}/results_2627.csv` at the pinned revision and name each file as shown below.

- `CYP_1_first-division` → `open-CYP.1.csv`
- `CZE_1_chance-liga` → `open-CZE.1.csv`
- `GER_3_3-liga` → `open-GER.3.csv`
- `NED_2_eerste-divisie` → `open-NED.2.csv`
- `POL_2_division-1` → `open-POL.2.csv`
- `POL_3_division-2` → `open-POL.3.csv`
- `RUS_1_premier-liga` → `open-RUS.1.csv`
- `SVK_1_nike-liga` → `open-SVK.1.csv`
- `UKR_1_premier-league` → `open-UKR.1.csv`
- `WAL_1_cymru-premier` → `open-WAL.1.csv`
- `WAL_2_cymru-north` → `open-WAL.2.csv`
- `WAL_3_cymru-south` → `open-WAL.3.csv`

## V3 additions

The private replay extension adds 1,619 regular results in `extraLeagueScoresV3.json` and 381 post-split results in `splitLeagueScoresV3.json`. Both files use directed club IDs, a local match date and the final home and away goals. The split ledger has its own phase because clubs can meet again at the same ground. The Russian and Spanish entries replace 119 directed pairings. Ukrainian records replace the 103 earlier rows, including one match suspended before full time. The two files supply 1,779 additional games and remove one interim result, a net increase of 1,778.

- [Football-Data](https://football-data.co.uk/data.php) supplies the regular opening and mid-season scores for Scotland (SC0 through SC3), Switzerland (SWZ) and Ireland (IRL). The split phases also use SC0, SWZ, B1, G1, AUT, DNK and FIN. These feeds are private-use sources. The snapshot ends on 27 December in Scotland and 20 December in Switzerland. Scotland's lower three divisions allow four meetings and the Scottish and Swiss top flights allow three before the split. Irish clubs play four times, giving 180 regular games in 2026. All 113 Irish dates and scores before July agree with the July core. Exclude the November 7 promotion tie against UCD and both Finnish promotion ties involving PK-35.
- [Chance Liga](https://www.chanceliga.cz/rozpis-zapasu/2026?id_stage=1&month=0&round=0&type=2) supplies the Czech regular season and the [championship](https://www.chanceliga.cz/rozpis-zapasu/2026?id_stage=2&month=0&round=0&type=2) and [relegation](https://www.chanceliga.cz/rozpis-zapasu/2026?id_stage=4&month=0&round=0&type=2) groups. All 152 winter pack results agreed before adding the other 88 and 30 split games. The [2026/27 schedule](https://www.chanceliga.cz/rozpis-zapasu/2027?id_stage=1&month=0&round=0&type=2) confirms 142 completed games, including the 36 missing early rounds. The two calendars use the season end year. Save these HTML responses in URL order as `cz-2026-all.html`, `cz-2026-2.html`, `cz-2026-4.html` and `cz-2027-1.html`.
- The [Dender club match report](https://fcvdendereh.be/nl/nieuws/nieuws/2026/fc-dender-la-louviere-2-1-tanken-vertrouwen/) confirms Dender 2–1 RAAL La Louvière on May 3, 2026. The CSV omitted this match. The importer adds the reported result and checks all 72 Belgian split games.
- [Sports.ru](https://www.sports.ru/football/tournament/rfpl/calendar/2026-2027/) supplies all 136 completed Russian top-flight matches from July 24 to December 6. The importer takes only completed match facts from the calendar’s public JSON-LD events. This private ledger covers 17 matches per club and adds 18 scores. Of the 118 overlapping matches, 116 agreed exactly. Dynamo’s own reports confirm two corrections. [Dynamo–Rodina on August 23](https://fcdynamo.ru/fixtures/detail/2026-2027-rossiiskaia-premer-liga-6746) ended 3–1. [Spartak–Dynamo on December 6](https://fcdynamo.ru/fixtures/detail/2026-2027-rossiiskaia-premer-liga-spartak-dynamo-6758/) ended 1–3.
- The Ukrainian Premier League’s [2025/26 calendar](https://upl.ua/ua/tournaments/championship/428/calendar?tab=calendar) matches the 127 January opening results and supplies the remaining 113. Its [2026/27 calendar](https://upl.ua/ua/tournaments/championship/432/calendar?tab=calendar) contains 123 completed results through December 14. It corroborates 102 earlier entries and adds 21. [Kryvbas reported the postponement](https://www.fckryvbas.com/post/krivbas-kudrivka-match-pereneseno) of its November 21 fixture against Kudrivka after 32 minutes. The 0–1 score was provisional. The full competition replacement drops that interim score. Only completed league results belong in the two private ledgers.
- [Athletic Club’s match report](https://www.athletic-club.eus/equipos/athletic-club/2026-27/liga/partidos/rayo-vallecano-vs-athletic-club/1_8579/alineaciones/) confirms that Rayo Vallecano 0–5 Athletic Club finished on December 9. The original October 10 fixture was suspended. The v3 ledger dates the score to its completion day so earlier starts cannot reveal the final result.

Run `python3 -B scripts/europeExtraLeaguesV3.py INPUT_DIRECTORY --check` with the original CSVs, the two UPL calendars as `ukr-428-calendar.html` and `ukr-scores.html`, the [Sports.ru Russian calendar](https://www.sports.ru/football/tournament/rfpl/calendar/2026-2027/) as `rus-rounds.html` plus the four Czech schedules above. Regular phases in the 2025/26 editions have the exact expected counts after adding January opening history. The split checks rebuild the regular table from those results, verify the phase membership against the table and require all group pairings with their recorded home teams. There are no same-day club collisions. Austria and Denmark have 60 split results each, Belgium 72, Greece 54, Scotland and Switzerland 30 each, and Finland 45. Czechia contributes 15 results per six-team group. Knockout rounds and promotions outside those groups remain separate.
