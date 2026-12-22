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
