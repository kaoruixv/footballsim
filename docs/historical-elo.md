# Historical Elo audit (Beta 0.7.17)

The base CSV is a collection of reconstructed era estimates, not a complete historical rating feed. The changes below use dated observations from [World Football Elo Ratings](https://www.eloratings.net/) as displayed by International Football. The existing engine interpolates between era anchors; extra Polish anchors capture variation within the unusually strong 1970s. This is a retrospective era model, not a strictly time-causal forecast; the observation dates are listed explicitly.

## Data revisions

- [1 January 1974 worldwide table](https://www.international-football.net/elo-ratings-table?day=01&month=01&old-team=&year=1974): matched 143 associations active in a historical 1974 game, including the USSR, West/East Germany, Yugoslavia, and Czechoslovakia. Colonial/renamed association entries are stored on the existing canonical rating lines (Zaire/DR Congo, Rhodesia/Zimbabwe, Upper Volta/Burkina Faso, Dahomey/Benin, Netherlands Antilles/Curaçao, Dutch Guiana/Suriname). Liechtenstein was not matched. No modern successor rating was substituted for the USSR, Yugoslavia, Czechoslovakia or East Germany.
- Poland: [late 1969 / February 1970](https://www.international-football.net/country?datemax=1970-02-28&team=Poland) 1784; January 1974 1966; [8 October 1975](https://www.international-football.net/notable-games?team=Poland) 2082; [1 November 1977](https://www.international-football.net/country?datemax=1977-11-01&team=Poland) 1913; [before its first 1978 World Cup match](https://www.international-football.net/tournament?compet-id=World+Cup&year=1978) 1930 (1944 immediately afterwards, +14); [before the 1982 finals](https://www.international-football.net/competition-overview?compet-id=World+Cup) 1960. The previous interpolated 1975 strength was 1970, missing the peak. A new 1974 start should not be assigned Poland's post-finals peak in advance.
- Denmark 2014: [15 November 2013](https://www.international-football.net/search-matches?datemax=2013-12-17&datemin=&team=Denmark) 1747, replacing 1825. [28 January 2022](https://www.international-football.net/elo-ratings-table?confed=&day=28&month=01&old-team=&year=2022) Denmark was rated 1937, so the current 1910 anchor is retained rather than forcing a lower rating based on its subsequent finals performance.
- Bosnia, Estonia, Latvia, Lithuania and Cyprus: [1 May 2014 table](https://www.international-football.net/elo-ratings-table?confed=&day=01&month=05&prev-day=01&prev-month=01&prev-year=&year=2014) records 1765, 1474, 1449, 1457 and 1387 respectively. Bosnia's previous 1776 was already close; the other four existing in-game anchors are higher than the dated references. Their underperformance complaint is better addressed by fixing the match-strength model rather than inflating existing balance estimates. Those anchors remain unchanged pending broader annual data coverage.

## Match strength and rating transfers

Before this release, historical squad data could account for up to 80% of effective strength. All 14,429 db_ filler records were incorrectly considered real players. Now these are identified as synthetic in the squad model. The squad contribution is limited to ±24 Elo at full recorded-player coverage and scaled down proportionally at lower coverage. Positional effects, lineup selection and individual ability still matter. Other player records have not been exhaustively verified.

The elite-team damping formerly reduced the winner's gain but not the equivalent loss by the opponent. The same factor now applies to both sides of each transfer. The annual drift and hard rating bounds remain separate; this does not guarantee that the entire pool is invariant through political changes, annual drift or clamping.

Illustrative neutral, pre-venue strength calculation at the base Elo (excluding tournament, venue, prestige, positional and other adjustments; no random starting swing):

| Team | Year | Previous effective Elo | Revised effective Elo |
|---|---:|---:|---:|
| Bosnia | 2014 | 1682 | 1772 |
| Cyprus | 2014 | 1404 | 1506 |
| Estonia | 2014 | 1435 | 1493 |
| Latvia | 2014 | 1402 | 1511 |
| Lithuania | 2014 | 1378 | 1491 |
| Denmark | 2014 | 1805 | 1753 |
| Denmark | 2022 | 1938 | 1920 |

New saves use corrected starting ratings. Existing saves retain their accumulated Elo, historical matches and effects; future matches use the new model. This is not an exhaustive audit of all 1904–2026 anchors or a guarantee that historical outcomes will be reproduced. The numerical examples diagnose the strength formula, not measured qualification frequencies.

## Verification

`npm run replay` includes a historical Elo regression: dated anchors and lineages, mid-1970s interpolation, synthetic coverage, bounded residuals, zero-sum match transfers, and unrated fixtures. The full replay suite and production build should pass before release.

## Beta 0.7.18: long-timeline stability

The 0.7.16 screenshot shows Tunisia reaching 2074 in 1988 and an alternate 1904–2015 timeline with several extreme rankings. The prior annual historical pullback was capped at five Elo and stopped entirely eight years after save creation. The dedicated annual strength slider now controls sustained historical pullback, independent of host-voting drift.

The default setting rises from 45% to 60% for newly created timelines and missing legacy settings; explicitly saved settings are retained. Annual pullback applies to both tails, even a century into a save. At 60%, the historical era band is ±85 Elo; within it the annual correction is 3% of the deviation, outside it the excess receives another 27% correction, capped at 45 Elo per year before boundary damping and generational effects. The band widens gradually beyond 2026. Teams can still become much stronger or weaker than historical reality through repeated results. The existing anti-snowball toggle and zero-strength slider turn off annual pullback.

Pitch strength remains partially frozen within each tournament, but the Elo calculation now includes the difference between live strength and frozen pitch strength, so repeated victories earn progressively fewer points. This adjustment is stored alongside the existing rating context when playing a fixture. Old recorded matches lacking the optional field retain the old expectation for manual score edits.

### 28-year stress test

Run `node scripts/snowballBenchmark.mjs 3 17 101` to run three seeded 1960–1988 calendars. The baseline is the local 0.7.17 build (already including historical anchor/player corrections), and the revised run uses the 0.7.18 default. Each run includes 58 simulated tournaments. Count active team-years in which a team exceeds its era strength by more than 250 Elo.

| Seed | 0.7.17 excessive team-years | 0.7.18 excessive team-years |
|---|---:|---:|
| 3 | 12 | 2 |
| 17 | 19 | 0 |
| 101 | 17 | 0 |
| Total | 48 | 2 |

The number of teams above 2000 Elo at 1988 fell from 6/5/8 to 3/3/3. This diagnostic is only three alternate timelines, so it does not establish real-world predictive calibration. The regression suite additionally tests the Tunisia 2074 case directly, moderate historical divergence, zero drift, independence from host drift and rating expectations after live strength changes.

A longer single-seed check (`START_YEAR=1904 END_YEAR=2015 node scripts/snowballBenchmark.mjs 17`) completed 174 tournaments with no active team-year above +250 of its era anchor. The 2015 leaders were Brazil 2051, Argentina 2042, Spain 2003, England 2003 and France 2002. Tunisia reached 1874 in 2015, with a peak of 1901 and four simulated AFCON championships. This is an illustrative alternate timeline, not an imposed ranking or guaranteed outcome.

## Beta 0.7.19: changing historical strength, Chile and Mexico
The prior curve missed the Chilean golden generation's peak between World Cups.
[2015 and 2016 Copa América observations](https://www.international-football.net/competition-overview?compet-id=Copa+Am%C3%A9rica)
supply 1975 and 2041 respectively at tournament completion.
[May 2014](https://www.international-football.net/elo-ratings-table?confed=&day=01&month=05&prev-day=01&prev-month=01&prev-year=&year=2014)
records Chile 1916, Ecuador 1844 and Mexico 1812.
[June 2018](https://www.international-football.net/elo-ratings-table?confed=&day=13&month=06&year=2018)
records Chile 1869 and Ecuador 1747. Mexico's [November 2018](https://www.international-football.net/elo-ratings-table?confed=&day=10&month=11&old-team=&year=2018)
figure was 1801. Mexico's [1978 finals](https://www.international-football.net/tournament?compet-id=World+Cup&year=1978)
went from 1797 to 1703; the era anchor uses their rounded midpoint (1750).
Its [2006 post-finals rating](https://www.international-football.net/country?datemax=2006-10-02&team=Mexico)
was 1818. Mexico also had high real peaks, so no blanket historical nerf
was applied. Ecuador's [2016 rating](https://www.international-football.net/elo-ratings-table?confed=&day=01&month=05&old-team=&year=2016)
was 1884 and Mexico was 1906 in [March 2016](https://www.international-football.net/elo-ratings-table?confed=&day=19&month=03&old-team=&year=2016).

The Baltic curves retain their 2014 balance values and are re-shaped using
[2010/2012 Baltic Cup](https://www.international-football.net/competition-overview?compet-id=Baltic+Cup)
and March 2016/June 2018 ratings. Latvia and Lithuania's 2018/2022 points are
smoothed balance estimates rather than precise historical ratings (partly preserving
the recent gameplay strength correction). These avoid forcing a single-year bump or
a sudden rebound. Annual generation drift now moves a fraction of the year-on-year
historical target change (maximum ±35 Elo) before computing residual mean reversion.
The existing strength drift slider and disabled drift toggle govern both. The game
can still produce alternate history: no team is forced above another in the live table.

Mexico's earlier era now also uses [1930 finals pre-tournament 1613](https://www.international-football.net/tournament?compet-id=World+Cup&year=1930),
smoothed 1934/1938 estimates, [1970 post-finals 1720](https://www.international-football.net/tournament?compet-id=World+Cup&year=1970)
and [1982 year-end 1667](https://www.international-football.net/country?datemax=1982-12-30&team=Mexico).

### 30-seed 2014–2018 simulation comparison
Run `node scripts/eraCalibrationBenchmark.mjs 30` against each build. The test
uses seeds 1–30 and starts a fresh game in 2014, so it does not measure the probability
of the screenshot's exact 1904-start history. Ratings are measured on arrival in
the indicated year, before that year's tournaments.

| Nation | 2016 mean before → after | 2018 mean before → after |
| --- | ---: | ---: |
| Chile | 1920 → 1986 | 1901 → 1905 |
| Ecuador | 1826 → 1874 | 1828 → 1801 |
| Mexico | 1905 → 1886 | 1915 → 1817 |
| Estonia | 1489 → 1491 | 1492 → 1482 |
| Latvia | 1511 → 1486 | 1507 → 1436 |
| Lithuania | 1491 → 1467 | 1491 → 1438 |

Chile finished above Ecuador in 27/30 in both builds; the average 2018 Elo gap
increased from 73 to 104, and Chile's 2016 golden-era peak is better represented.
Mexico's 2018 mean was reduced by 98 points. Results are sample estimates, not
a guarantee or proof of accuracy across all timelines.

## Separate opening estimate for 2027 · Beta 0.7.28

The [19 December 2026 Elo table](https://www.international-football.net/elo-ratings-table?day=19&month=12&year=2026) supplies 211 observations in `src/data/elo2027.ts`. Each entry is keyed by the simulator's association ID. The table estimates opening strength for 2027. It contains no 2027 results.

The simulator permits 800–2,200 points. Clipping observations directly would tie 18 associations at the floor. To preserve ordering, the game keeps ratings from 1,100 through 2,100 intact, multiplies the distance below 1,100 by 0.4 and multiplies the distance above 2,100 by 0.6. It rounds and enforces the usual bounds. Those two factors are game design choices. New starts keep the existing random form swing of up to 12 points.

The 2026 base and earlier interpolation are unchanged. Later start years use the 2027 estimate until another dated baseline is available. Unlisted teams keep the previous fallback. Loading an existing save keeps its ratings, results and snapshots. Advancing into 2027 follows the existing drift rules and settings with the new target. It never replaces a played timeline with the new opening table.

Run `npm run replay` to check the association IDs, monotonic conversion, bounds, 2026 isolation and a 2027 save with edited Elo.

## User-approved 2022–2027 rating revision

The 2027 opening table above has been superseded by the user's final
`elo-2027-final-ratings.csv`. The 211 modern association ratings are
already expressed on the game's scale, so the former external-rating tail
compression is no longer applied. The usual 800–2,200 clamp and optional
starting form swing remain. The historical CSV incorporates the user's one
2022 anchor edit (Croatia) and ten 2026 anchor edits; earlier years are unchanged.
The final 2027 values are the user's manual revision with only the explicitly
accepted Denmark (1848), Bosnia and Herzegovina (1794), and Cape Verde (1675)
recommendations. These are calibrated game ratings, not raw external observations.

The independent approved-value fixture in `scripts/fixtures/elo-2027-approved.csv`
checks all 211 associations in the historical Elo replay, including exact
lookup results before random starting form and the preservation of existing saves.
