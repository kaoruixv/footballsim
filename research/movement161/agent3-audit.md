# Agent 3 movement reconciliation — 2027-01-01

Input SHA-256 `a579e9554afe38d0007d45da496b7d3ee0e68bd6231e794426aad3d0ca960479`, queue SHA-256 `e2d9ff54008a4a9702b2ebaa94c2628ef169a14c374a869de0597f0a6ef46128`. Reviewed current integration `db67461c`, not the source union of old branches.

809 exact unique league-season keys from 914 rows, no duplicate or missing keys. 585 rows carry holds (including 16 marked verified); 275 have no substantive external reference (46 Google Help references, internal engine-only references, one no-source row). 218 are source-linked and hold-free candidates, not independently approved. Reconciled the 35 highlighted discrepancies first; do not bulk-apply remaining claims.

## Verified runtime changes (new saves only)
- ENG.2 from 2026/27: reseed six-club elimination winners, third faces lowest remaining seed and fourth higher seed. [EFL announcement, 2026-03-05](https://www.efl.com/news/2026/march/05/efl-statement--sky-bet-championship-play-off-format/); [detailed format, 2026-08-13](https://www.skysports.com/football/news/13571710/championship-play-offs-change-explained-how-revamped-2026-27-format-from-top-six-to-top-eight-will-work). Existing 2025/26 four-team and later six-team size already correct.
- CRO.3→CRO.2 challenge begins in 2026/27; preserve CRO.2→CRO.1 challenge from 2027/28. Exclude exact Dinamo Zagreb B ID from sporting relegation/challenge and standings markers for 2026/27 only. [HNS Prva NL 2026/27, adopted June 1, amended June 25, Art.31](https://hns.family/files/documents/33147/Propozicije%20natjecanja%20SuperSport%20Prve%20NL%202026-27.pdf); [HNL 2026/27](https://hns.family/files/documents/33080/Propozicije%20natjecanja%20SuperSport%20HNL%2026-27.pdf). Preserve administrative demotion logic.
- AZE.2→AZE.1 and AZE.3→AZE.2: 2025/26 champion direct, runner-up vs second-last senior upper club, single neutral tie. AZE.3 verified 22 regular + five split rounds. [PFL 2025/26 regulations §10–12](https://pfl.az/storage/seasons/files/68809f3dbcf26_1753259837.pdf#page=6); [II Liqa format](https://liqa2.pfl.az/statement). Actual opening holds unchanged; no extension of claim to 2026/27.

## Existing or inaccurate flags
- BRA.3 20→24→28, two quadrangulars, playoffs and promotions already modeled; intended playable field, not older feeder-only branch.
- CRO.2 2025/26 12×3; CRO.3 16; ENG.2 four→six; GRE.2 two 10-team groups; SRB.1 contraction; BEL.1 expansion; BEL.2 July promotion playoff; WAL.2 three promoted per group and 2025/26 one relegation; NIR.2 2025/26 no relegation with four admissions already encoded. [FAW](https://faw.cymru/news/faw-pyramid-regulations-confirmed-for-2025-26/); [NIFL](https://www.nifootballleague.com/news/2025/july/new-nifl-league-structures-confirmed/); [Pro League](https://www.proleague.be/nieuws/challenger-pro-league-heeft-nieuw-format-zonder-quota-voor-u23).
- CHN.2/3 two-legged survival route already modeled; reserve licence remains conditional. KOR.2/3 2026 expansion and conditional licence gates already encoded. TUN.2.a/.b grouped promotion bracket already tested.
- SCO.5.highland 18 teams, not 17: Invergordon joined, Brechin assigned Lowland East; [Scottish FA composition](https://assets.ctfassets.net/qu0slcxvbwp6/6cd8cFzrwsUT2D6gjBf99V/fc2e6cf3e82338183b26e4d698c6c8ca/2026-27_Scottish_Cup_Format___Composition.pdf#page=3).

## Holds
- CRO.3 January-origin expansion: actual four plus administrative Dinamo II admission, but replacement third-tier feeder fields and licensing missing; keep projected existing transition, no fabricated entrants.
- SRB.3 four regional routes: branch-only unintegrated memberships. ALB.2 July expansion needs linked lower-tier admissions. AZE 2026/27 no separate dated evidence.
- NIR.2 2026/27 final relegation/Conference admission rules conflict; retain hold. CHN.3 reserve admissions require specific evidence. IRN.2 contraction/expansion requires connected third-tier fields; avoid standalone generic changes.
- QAT.2 opening Aug 19 verified but outside movement scope; 2026/27 QSL2 replaces old league, new member/reserve admission model required.
- Other 585 holds and unreviewed regulations remain research-only. No changes to historical fixture ledgers or existing saved editions; no deployment.
