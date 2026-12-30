# July 2026 completed CAF national-cup archive intake

January opening builders and results remain unchanged. The July-only archive is **2025–26**; the 2026–27 and later fields are deferred until complete dated qualifiers are known. Prior regional/preliminary rounds are outside scope. No new club IDs, membership, estimate, or invented scores. All 125 main-stage matches scored/count toward bracket settlement, no walkovers or administrative-only rows. Continental qualification/licensing stays in central I5.

| Code | Opening scope | Recorded results | Champion | Final |
|---|---|---:|---|---|
| EGY.Cup | Last 32 | 31 | Pyramids FC `e0a3991feaa07032b618` | 2026-05-10 |
| GHA.Cup | Last 32 | 31 | Nations FC `daafa90dd1ff4cb5ab5f` | 2026-05-31 |
| ALG.Cup | Last 64 | 63 (48 existing + 15 new) | USM Alger `704a059f4929db8ec8e7` | 2026-04-30 |

## Sources and decisions

### Egypt

- [Prior reviewed opening evidence](../domestic150/caf-cup-evidence.md): exact 32 IDs, including active G FC `d2f95e97715ae165c2fe` (registry label نادي جي) as the renamed Alo Egypt, not the unresolved duplicate. The R32 fixture is ZED vs this same ID. Telecom Egypt and WE SC refer to existing `d6652addcd19da1726e9`. All January historical rows preserved.
- [Complete edition results](https://globalsportsarchive.com/en/soccer/competition/egypt-cup-2025-2026/77378), [independent results](https://www.flashscore.co.uk/football/egypt/egypt-cup-2025-2026/results/). Haras–ZED quarter-final Feb 14, not Feb 15 as one aggregator reports; [dated match broadcast shootout](https://www.youtube.com/watch?v=6GCBrxVo1aA) confirms Feb 14.
- Verified regulation splits for later extra time: [Petrojet–Modern](https://www.365scores.com/football/match/egypt-cup-553/future-fc-petrojet-8302-50877-553) 1–1; [Telecom–ENPPI](https://panafricafootball.com/article/video-enppi-avoid-egypt-cup-shock-and-knock-out-al-ahly-slayers-telecom-egypt-we) 0–0; [Tala'ea–ZED](https://www.365scores.com/football/match/egypt-cup-553/el-geish-zed-fc-8306-29732-553) 1–1. Penalty outcomes explicit; regulation split omitted where unverified.

### Ghana

- [Prior reviewed opening evidence](../domestic150/caf-cup-evidence.md), [GFA appointment/draw](https://ghanafa.org/match-officials-for-round-of-32-of-mtn-fa-cup), [complete results](https://globalsportsarchive.com/en/soccer/competition/mtn-fa-cup-2025-2026/77627). Existing cup-only Debiso Soccer Lions FC `b2320d61d0ac47dd0836`, Asanska FC `9115065cbdec0d00b715`, True Life FC `a8754ac82becba83cc04` retain null source ratings. CAF regional GHA-review.json corroborates names and exact opponents. Other IDs exactly `ghanaCupField()`.
- GFA appointment listed Arsenal–Aduana Jan 1; [Dec 31 completed-result report](https://ghanasoccernet.com/ghana-fa-cup-last-16-takes-shape-as-samartex-dreams-nations-and-aduana-cruise-through?amp=1) and GSA support existing Dec 31 record. [January 7 actual results](https://www.adomonline.com/fa-cup-r32-kotoko-pip-king-faisal-to-progress-as-kingsley-braye-grabs-hat-trick-as-medeama-beat-goldstars/) independently confirm all scores, including 14–13 shootout Tamale City vs Karela.
- [RSSSF results](https://www.rsssf.org/tablesg/gha2026.html), official QF [Nations/Chelsea](https://www.ghanafa.org/nations-fc-edge-berekum-chelsea-in-penalty-drama-to-set-up-mtn-fa-cup-semi-final-clash-with-aduana), [Attram/Medeama](https://www.ghanafa.org/kelvin-nkrumahs-extra-time-hat-trick-fires-medeama-into-mtn-fa-cup-semi-finals), [Dreams/Lions](https://www.graphic.com.gh/sports/sports-news/nations-fc-dreams-fc-advance-after-dramatic-shootout-wins.html), and [GFA final confirmation](https://www.ghanafa.org/nations-fc-make-history-with-mtn-fa-cup-triumph-after-shootout-win-over-dreams-fc). GFA report calls date Saturday, but [GFA scheduled final](https://www.ghanafa.org/index.php/dreams-fc-and-nations-fc-to-battle-in-mtn-fa-cup-final-at-university-of-ghana-stadium-on-may-31) and [independent same-day reporting](https://www.myjoyonline.com/mtn-fa-cup-relegated-nations-fc-beat-dreams-fc-on-penalties-to-claim-first-title/) confirm Sunday May 31. R32/R16 direct kicks; QF onward extra time. Nations' relegation is independent of cup title; winner route to CAF CC not automatic licence.

### Algeria

- [Complete national knockout results](https://globalsportsarchive.com/en/soccer/competition/coupe-dalgerie-mobilis-2025-2026/77916), [independent results](https://www.rsssf.org/tablesa/alg2026.html), [L'Alerte Foot](https://www.lalertefoot.com/coupe-d-algerie/2025-2026/phase-finale). The latter misprints CA Batna–Paradou as 2–2 penalties; [local match report](https://footalgerien.com/coupe-dalgerie-1-8es-de-finale-le-ca-batna-renverse-le-paradou-ac-et-file-en-quarts/) and GSA/RSSSF establish 2–2 at 90, 3–3 after 120, 3–1 shootout.
- [Harrach/USM](https://www.matchendirect.fr/live-score/usm-el-harrach-usm-alger_c0nve70q1vbv3ie5krsqx17o4.html) confirms 2–2 at 90; [CSC/ES Setif](https://footalgerien.com/coupe-dalgerie-1-8es-de-finale-le-csc-sort-less-exploit-de-saida-a-chlef/) 1–1 then 2–1; [CRB/MC Alger](https://africanfootball.com/newsarticle.html?id=837110) 2–2 at 90; [Batna/USMA semifinal](https://www.sofascore.com/football/match/ca-batna-usm-alger/gUqsQhx) 1–1 at 90.
- Original December 48 fixtures imported directly from `algeriaCup-2025.json`, with 15 subsequent fixtures in new JSON. All 64 archive identities exactly match `algeriaCupField()` including five previously established cup-only amateur IDs and verified I1 IDs outside active pyramid. No new IDs.

## QA

Run `node scripts/clubCafJulyArchives160.mjs`: exact original IDs, historical chains, cutoff, settledCup, all 125 counted results, seed-independent history, absent identity and future field deferral, original January result isolation, bridge selection, generated pack, initial create, rollover and JSON save validation. Log sibling `qa-160-caf-july-archives.log`. No release/deployment.
