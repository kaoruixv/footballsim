# Matchday and historical draws

Watch fixture and Simulate fixture commit one result. Playback reads its goals, cards and penalties. Sim remaining matchday processes unplayed fixtures on the selected day within the qualifying zone or finals groups. Knockout play uses the current round. The report carries the final team statistics and lists shootout kicks separately.

Man of the Match compares both squads. Goals and assists count individually. The first-choice goalkeeper receives estimated saves from opponent shots on target less goals conceded and extra credit for recorded penalty stops. Defenders share a team-performance estimate based on shots faced and goals conceded. These are proxies. Substitution minutes, tackles, blocks and shot difficulty are unavailable. Player specialist estimates derive from a stable player ID and overall rating. Team strength weights squad ability more heavily as real-player coverage increases. Generated players use the existing era and nation model.

## Starting stages

In a historical qualifying zone, select the later draws before playing, or choose a later starting round while the campaign is unplayed. Skipping uses recorded qualifiers and creates no prior results. The recorded later-stage controls cover the following editions.

| Competition | Later starting rounds |
| --- | --- |
| World Cup 1934, North America | 2 and 3. Each round adds one opponent, leaving a single possible tie. |
| World Cup 1958, Afro-Asian zone | 2, 3 and 4, subject to the edition’s withdrawal decisions |
| World Cup 1990, CAF | 2 and 3 |
| World Cup 2006, CAF | 2 |
| World Cups 2018 and 2022, AFC | 2 and 3 |
| AFCON 2015 | 2, 3 and 4 |

For a named feeder tie, its winner inherits the slot regardless of the result. CAF 1990 final ties pair the winners of A and B, and C and D. For reseeded AFC third-round groups, returning teams retain their slots. Rank missing historical qualifiers and incoming teams separately by current Elo, breaking ties by team ID. Pair the two lists in order. Turning off the historical draw uses the edition’s draw generator.

Where both qualifying and finals records exist, the launch screen also offers a direct finals start. During qualifying, the historical finals draw option keeps returning teams in recorded groups when field sizes match. Other teams fill the vacancies in strength order. Straight knockout editions with recorded pairs use bracket order for vacant slots. Other field sizes use the normal finals draw.

Coverage depends on complete entrant and draw records. Partial replay samples do not establish an entire historical stage. Edited scorelines lack a kick-by-kick history, and the playback clock presents recorded highlights rather than simulating individual possessions.

## Later qualifying draws by confederation (0.9.5)

Select the active zone and check **Use historical Round … draw** before **Advance**. The box starts unchecked for each new draw. A team that wins a preliminary tie can take the recorded berth even if the historical winner lost in your save. Starting in a later round is a separate action that reconstructs earlier results.

This audit covers the later stages of the game's curated editions. Round 1 is selected at launch. Round numbers follow the simulator, which sometimes combines preliminary stages. A single final group, a lone tie, or a fixed crossover has no choice of opponents. UEFA playoff final host draws are included where the bracket records that choice.

| World Cup zone | Later recorded rounds or paths | Remaining limits |
| --- | --- | --- |
| AFC | 1958 Afro-Asian R2–4, 1986 R2–3, 1998 and 2002 R2, 2006 R2–3, 2010 and 2014 R2–4, 2018 and 2022 R2–3, 2026 R2–4 | Remaining stages lead to a single pool or tie. The game combines some Asian preliminary rounds. |
| CAF | 1966 African R2 if all six group winners are restored, 1970 R2, 1974 R2–3, 1978 R2–4, 1982 and 1986 R2–4, 1990 R2–3, 1994–2006 R2, 2010–2022 R2–3 | The 1966 boycott removes the African ties by default. In 2010 the simulator keeps host South Africa outside the field. The 2026 semifinal follows seeding. |
| CONCACAF | 1970, 1986, 1994 and 2022 R2, 1998 R2–4, 2002 R2–5, 2006–2014 R2–3, 2018 R2–4, 2026 R2–3 | The six-team Hexagonal takes the top two from each semifinal group. |
| CONMEBOL | 1986 R2 | The other modeled later stages are a single pool or one final tie. |
| OFC | 1998 R3 and 2014 R2, 2018 R2–3, 2026 R3 | The 2022 and 2026 semifinals use fixed crossovers. |
| UEFA | 1998–2018 R2, 2022 and 2026 R2 and R3 host choice | The 1986 playoff has one possible pairing. |

Other added competitions include Euro 1960 R2–3, Euro 1964 R2–3 and AFCON 1986 R2–3. Future editions such as Euro 2028 have no recorded qualifying playoff field yet. The intercontinental draw is independent and appears before the playoff matches are generated. Its paths are listed in [qualifyingStages.ts](../src/data/historical/qualifyingStages.ts).

### CONCACAF formats

New World Cup campaigns use the following paths. Each later draw is independent and starts unchecked. A recorded berth follows the winner of its tie, including an upset. The last six play each other home and away. Existing saves keep their original competition format.

| Edition | Route before the three semifinal groups of four |
| --- | --- |
| 1998 | Caribbean preliminaries, Caribbean and Central American ties, Caribbean finals. The two Central American winners wait for the semifinals. |
| 2002 | Two Central American groups alongside Caribbean ties. Three Caribbean winners and the two Central American winners advance directly. The three Caribbean runners-up play Canada and the two Central American runners-up for three more places. |
| 2006 | Ten preliminary ties, then 12 ties including the 14 late entrants. |
| 2010 | Eight two-leg and three single-match preliminary ties, then 12 two-leg ties. |
| 2014 | Five preliminary ties, then six group winners join the six highest seeds. The Bahamas withdrawal applies in Round 2 only if they advance and the decision is enabled. |
| 2018 | Seven ties, then ten, then six. The six remaining seeds join for the semifinal groups. |

In a fresh campaign the active field and host can vary. Extra entrants play preliminary ties for reserved seats. The historical opening uses the recorded field with your eligibility settings.

See [1998](https://www.rsssf.org/tables/98q.html), [2002](https://www.rsssf.org/tables/2002q.html), [2006](https://www.rsssf.org/tables/2006q.html), [2010](https://www.rsssf.org/tables/2010q.html), [2014](https://www.rsssf.org/tables/2014q.html) and [2018](https://www.rsssf.org/tables/2018q.html).

### Records for the additional layouts

- World Cup knockout pairings, byes and groups — [1966 scheduled paths](https://en.wikipedia.org/wiki/1966_FIFA_World_Cup_qualification_%28Africa%2C_Asia_and_Oceania%29), [1970](https://www.rsssf.org/tables/70q.html), [1974](https://www.rsssf.org/tables/74q.html), [1978](https://www.rsssf.org/tables/78q.html), [1982](https://www.rsssf.org/tables/82q.html), [1986](https://www.rsssf.org/tables/86q.html), [1994](https://www.rsssf.org/tables/94q.html), [1998](https://www.rsssf.org/tables/98q.html), [2002](https://www.rsssf.org/tables/2002q.html), [2010](https://www.rsssf.org/tables/2010q.html), [2014](https://www.rsssf.org/tables/2014q.html), [2018](https://www.rsssf.org/tables/2018q.html).
- Continental qualifying ties — [European Nations' Cup 1960](https://www.rsssf.org/tables/60e.html), [European Nations' Cup 1964](https://www.rsssf.org/tables/64e.html), [Africa Cup of Nations 1986](https://www.rsssf.org/tables/86a.html).

## Restored qualifying rounds (0.9.7)

New campaigns using the edition format start at the first stage below. Each eligible draw starts unchecked. In a recorded draw the simulated winner takes the place attached to its tie. A fixed crossover such as first in A against second in B follows the standings automatically. A save in progress keeps the format it started with.

| Competition and region | Restored route and match records |
| --- | --- |
| World Cup · UEFA | [1938](https://www.rsssf.org/tables/38q.html) Mandatory Palestine–Greece and Latvia–Lithuania feed Hungary and Austria. [1950](https://www.rsssf.org/tables/50q.html) has three first ties, two walkovers and the France route. [1962](https://www.rsssf.org/tables/62q.html) has successive opponents for the Cyprus–Israel winner and an Italian bye following Romania’s withdrawal. |
| European Championship | [1960](https://www.rsssf.org/tables/60e.html) Ireland–Czechoslovakia, then the last 16 and quarterfinals. |
| World Cup · CAF | [1978](https://www.rsssf.org/tables/78q.html) Sierra Leone–Niger and Upper Volta–Mauritania feed the 10 first-round ties. Two byes join the winners. |
| World Cup · Asia and Oceania | [1970](https://www.rsssf.org/tables/70q.html) restores the Rhodesia tie. [1974](https://www.rsssf.org/tables/74q.html) and [1982](https://www.rsssf.org/tables/82q.html) start with allocation games. Both teams continue, and their result determines their pool. [1978](https://www.rsssf.org/tables/78q.html) includes the Singapore group playoff. |
| World Cup · AFC | [2010](https://www.rsssf.org/tables/2010q.html) has 19 opening ties including walkovers, 11 seeded winners with byes and four second-round ties. [2014](https://www.rsssf.org/tables/2014q.html) has eight ties followed by 15. Both have two group rounds and a fifth-place playoff. |
| World Cup · OFC | [1998](https://www.rsssf.org/tables/98q.html) includes the inter-island playoff before two groups of three. In [2010](https://www.rsssf.org/tabless/southpac07.html) the two South Pacific Games finalists and the bronze medal winner join New Zealand. The [2022](https://www.rsssf.org/tables/2022q.html) Tonga–Cook Islands preliminary is a walkover unless Tonga is reinstated. |
| Africa Cup of Nations | [1986](https://www.rsssf.org/tables/86a.html) starts with eight ties before the 12 first-round ties. Two-leg preliminaries feed the group draw in [2019](https://www.rsssf.org/tables/2019a.html), [2021](https://www.rsssf.org/tables/2021a.html), [2023](https://www.rsssf.org/tables/2023a.html) and [2025](https://www.rsssf.org/tables/2025a.html). Eritrea’s 2023 withdrawal produces a walkover. |
| Asian Cup | The [2019](https://www.rsssf.org/tables/2019asch.html) and [2023](https://www.rsssf.org/tables/2023asch.html) routes start with the joint World Cup preliminary ties and groups. Both include the playoffs before the last six groups. A standalone launch simulates its own joint results. |

The audit covers qualifying editions in the curated catalogue. A cancelled match can be a walkover. An extra match required only to break a historical tie is not a compulsory draw stage. South American World Cup editions had no additional preliminary round to restore. The 1998–2018 CONCACAF routes are listed above.

For the 2019 Asian Cup, the simulator awards the lowest-ranked playoff entrant the bye into playoff II. It uses Nepal and Macau as replacements for available vacancies when eligible. If an alternative history keeps North Korea in the 2023 field, a third playoff tie preserves the 24-team final group round.
