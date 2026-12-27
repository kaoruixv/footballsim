# FootballSim — UEFA domestic competition research specification
**Research snapshot: 27 December 2026** · Men's senior football across all 55 UEFA associations, including reserve/academy entries in eligible specialist competitions. **Research handoff only; no engine, data pack, branch or deployment changes.**

## 1. Audit verdict

Inspected the GitHub default branch (package 1.4.1; latest commit lookup returned `171045909bf6705a86385b3be23e1449a8d35a6f`). The workspace had no local checkout; file inspection was via the connector. This is not runtime validation of that commit or of unpushed worktrees. Reconfirm the target worktree before implementation. 

| Dated catalogue entries | January 2026 | July 2026 | Combined |
|---|---:|---:|---:|
| Domestic leagues | 240 | 184 | 424 |
| Domestic cups | 60 | 60 | 120 |
| UEFA competitions | 3 | 3 | 6 |
| **Total** | **303** | **247** | **550** |

All 55 have a national cup entry (Liechtenstein cup only); there are **54 domestic-league associations**. Only **five additional domestic-cup IDs** appear in this catalogue: ENG.EFL, ENG.Shield, GER.Supercup, ESP.Supercup, SCO.LeagueCup. This is a dated ledger count, not proof of complete rules or authentic fixtures. R2 includes January 3 deferred cup editions, 9 archive-only league packs and July 8 archive-only leagues. 

The existing R3 database and engine cover many different league structures and admission rules. Most national cups, however, use one compact generated knockout template; the existing Russian Cup in 1.4.1 is a genuine dedicated exception with two linked paths. The **main gap is complete rules and actual entrant pathways, then missing cups**, not logos or generic game engine functionality. The game must not use an identical sporting system across associations.

Repository sources: [STATUS](https://github.com/kaoruixv/footballsim/blob/main/STATUS.md) · [R2 dated ledger](https://github.com/kaoruixv/footballsim/blob/main/R2-COVERAGE.csv) · [R2 fixture provenance](https://github.com/kaoruixv/footballsim/blob/main/R2-FIXTURES.md) · [R3 55-association audit](https://github.com/kaoruixv/footballsim/blob/main/R3-ASSOCIATIONS.md) · [R3 league matrix](https://github.com/kaoruixv/footballsim/blob/main/R3-LEAGUES.csv) · [cup templates](https://github.com/kaoruixv/footballsim/blob/main/src/engine/club/cups.ts) · [special cups](https://github.com/kaoruixv/footballsim/blob/main/src/engine/club/specialCups.ts) · [Russian Cup](https://github.com/kaoruixv/footballsim/blob/main/RUSSIAN-CUP.md).

## 2. Evidence and lifecycle policy

- **Verified field**: source-backed, preferably season-specific federation/league regulation, relevant article/page and version. Official announcements verify exact calendar, draw, status or decision but not every rule.
- **Official lead**: federation portal or indexed rulebook snippet; extract exact text and verify date before implementing. 
- **Secondary discovery**: Wikipedia and statistical records to discover names/status; not authority for implementation. [National cups](https://en.wikipedia.org/wiki/National_cup), [league cups](https://en.wikipedia.org/wiki/League_cup), [super cups](https://en.wikipedia.org/wiki/Super_cup) are discovery indexes.
- **Unknown = null**, not generic knockout, ranking, replacement or date. Enable only documented future projections if visibly labelled; never project historical facts.
- Status is edition-specific: active-confirmed, conditional-edition, postponed-edition, removed-2026-27, edition-unconfirmed, current-lead, archive-lead, discontinued-confirmed-secondary. A lead is a research item, not a playable default. A postponed match is not a discontinued competition; no announcement is not proof of nonexistence.

## 3. Versioned implementation specification

Extend existing [LeagueRule, Ranking, Promotion, CupRule, Pack and Fixture types](https://github.com/kaoruixv/footballsim/blob/main/src/engine/club/types.ts), [R3 contracts](https://github.com/kaoruixv/footballsim/blob/main/R3-CONTRACTS.md) and [domestic engine](https://github.com/kaoruixv/footballsim/blob/main/src/engine/club/domestic.ts), not a second simulation engine.

**Competition:** stable ID, association, operator, local/English name, dated aliases, category, tier/region, independent season convention, edition state and validity. Preserve existing keys. For regional families use distinct child IDs (21 German state cups, not one invented competition).

**Edition:** effective start/end, publication and cutoff, revision and field-level source evidence; explicit counted entrant selectors (league position, past champion, finalist, regional qualifier, invite, eligibility, licence, reserve/parent/age class, replacement/vacancy rule), seeded draw and known bracket IDs, phase graph, ranking, calendar, per-round tie resolution and outcomes.

**Phase graph:** regular RR, split group, knockout including single/two-leg, partial league phase, cross-category group, double elimination, play-in, promotion/retention, placement or period system. Encode group sizes, fixtures per club, admission rounds/byes, carry/reset/rounding, ranking and transition slots. A partial league phase is not a full round robin. Model winners/losers of prior ties as dependency slots.

**Ranking:** ordered criteria per stage and edition: points, H2H mini-table with reapplication if stated, overall goals/GD, wins, away data only if authorised, discipline with card weights/player/staff scope, rounding and original rank, decider/lots where required. Distinguish title, relegation, promotion, European and ordinary ties. Store group bonus points separately from W/D/L. No silent shared ranking rule.

**Tie resolution:** per round, regulation draws, ET, penalties, replay, aggregate, higher seed advantage, awarded/abandoned games, exact legs and home/neutral rules. Only use away goals when the dated rule says so. 

**Draw/calendar:** region, pots, date-bound seeding, blocked pairs, hosting, fixed path vs re-draw, venue/licence and rescheduling, publication date, regular and qualifying windows and independent cup edition. Real published tie date is not interchangeable with provisional round day.

**Outcomes:** promotion, relegation and conditional play-offs with eligibility; domestic title, continental role and next season cup entries; licence/administrative exclusion or vacancy if unverified. A selected database-only pool has no manufactured full table, champion or historical results.

### Ranking evidence and open work

- ENG Premier League: GD, GF, mutual points and mutual away goals, then neutral decider when needed for material places; EFL uses longer ranking including mutual results, wins, away goals and disciplinary criteria. [C4/C45](https://github.com/kaoruixv/footballsim/blob/main/C45-SOURCES.md).
- ESP: separate two-team mutual GD and multi-club mini-table; use higher seed/tie protection only in stated playoffs. [RFEF](https://rfef.es/sites/default/files/2025-11/20251112_Reglamento_de_Competiciones_2025.pdf#page=30).
- Austria 2025/26 half carry down and rounding metadata; full carry 2026/27. Belgium 2025/26 half/half/full and rounding priority, 18-club format 2026/27. [R3 Europe](https://github.com/kaoruixv/footballsim/blob/main/R3-EUROPE.md).
- NIR National Conference: GD, GF, H2H points/GD, lots, per 2026/27 rule. [R3 Admissions](https://github.com/kaoruixv/footballsim/blob/main/R3-ADMISSIONS.md).
- Moldova championship group halves mutual points down; promotion reset, retention rounding up. Greek SL2 H2H points/GD, overall GD/GF/wins/away GF/wins, with neutral decider for unresolved material equality per KAP. [R3 Europe](https://github.com/kaoruixv/footballsim/blob/main/R3-EUROPE.md).
- Swedish Cup group rank: points, GD, GF, H2H points/GD/GF, less disciplinary score, higher cup rank. Check card weights and all player/staff discipline. [SvFF regulation](https://www.svenskfotboll.se/4965ad/globalassets/distrikt/varmland/dokument/tavling/tavlingsforeskrifter/2026/svenska-cupen-2026-2027---foreskrifter.pdf#page=4).
- Russian Cup RPL group shootout points: regulation win 3, shootout win 2, shootout loss 1, regulation loss 0. Preserve existing dedicated branch. [RFU](https://www.rfs.ru/subject/1/documents/preview?documentId=1870).

For every remaining association/stage, extract exact equality clauses from annual official rulebooks and compare the currently implemented `Ranking.order`, `twoClubOrder`, `Carry` and progression to the source; use the prior R3/C45 evidence ledgers. Unverified ranking clauses, admission rules, and exact prior results are unresolved; don't claim full rules coverage.

## 4. Association-by-association matrix — 55/55

R2 suffix notation: `*` = archive-only, `~` = future-only. This lists actual dated catalogue coverage, not the entire real federation pyramid. Main cup is catalogued in every association; each notes needed changes and secondary competitions. Sources include official regulation/organiser leads and where needed secondary discovery. Some documents were accessed only via indexed extracts; source links are not certification of every field in a note.

### ALB — Albania
- **Pyramid / season:** Kategoria Superiore > Kategoria e Parë > Kategoria e Dytë (regional) > Kategoria e Tretë. winter.
- **Baseline January / July IDs:** 1, 2~, 3.a~, 3.b~, 4.a*, 4.b*, Cup / 1, 2, Cup.
- **League format and exchanges:** 10-team 2025/26 title four; 2026/27 three regular cycles then 6/4 split; planned 12-team 6/6 from 2027/28 subject to feeder field. Retain official points carry/rounding as edition rule, not global.
- **National cup: ALB.Cup:** Kupa e Shqipërisë: preliminary and elimination stages; verify entry bands, round-specific legs and double-winner policy.
- **Other competitions and status:** Albanian Supercup; active 2026; December scheduling not automatically August.
- **Evidence / starting points:** [league evidence 1](https://fshf.org/sq/abissnet-superiore-2026-2027-hidhet-shorti-i-kalendarit-te-sezonit-te-ri/) · [cup/competition lead 1](https://fshf.org/wp-content/uploads/2025/12/Rregullore-Kategoria-e-Trete-2025-2026.pdf#page=35) · [cup/competition lead 2](https://fshf.org/app/uploads/2024/08/Rregullore-e-Aktivitetit-Abissnet-Superiore-2025-2026.pdf#page=28) · [cup/competition lead 3](https://fshf.org/app/uploads/2025/09/Rregullore-e-veprimtarise-futbollistike-%E2%80%93-Abissnet-Superiore-U-15-%E2%80%93-U-16-%E2%80%93-U-17-%E2%80%93-U-18-%E2%80%93-U-19.pdf#page=24).

### AND — Andorra
- **Pyramid / season:** Primera Divisió > Segona Divisió. winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2*, Cup.
- **League format and exchanges:** Nine to ten top-tier clubs in snapshots; seven-club July second tier, direct promotion and challenge; confirm membership/bye and third cycle from annual declaration.
- **National cup: AND.Cup:** Copa Constitució: staged knockout; exact eligible teams and bye rule await regulations. League and cup IDs independent.
- **Other competitions and status:** Supercopa Andorrana active 2026.
- **Evidence / starting points:** [league evidence 1](https://www.faf.ad/pnfg/NNws_ShwNewDup?cod_primaria=3000277&cod_secundaria=3001702&codigo=1009288) · [cup/competition lead 1](https://www.faf.ad/pnfg/NNws_ShwNewDup?cod_primaria=3000301&cod_secundaria=3000301&codigo=1008359) · [cup/competition lead 2](https://www.faf.ad/pnfg/NPcd/NFG_VisCalendario_Vis?CodJornada=1&cod_primaria=1000120&codcompeticion=713633&codgrupo=713634&codtemporada=21) · [cup/competition lead 3](https://www.faf.ad/pnfg/NPcd/NFG_VisCalendario_Vis?CDetalle=1&NPcd_Pdf=&cod_primaria=1000120&codcompeticion=106976&codgrupo=106977&codtemporada=8#page=5).

### ARM — Armenia
- **Pyramid / season:** Premier League > First League (senior and reserve teams). winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2*, Cup.
- **League format and exchanges:** Top 10→12 in packs; July second-tier provisional field, no unsupported second promotion. Enforce reserve ceilings and supplied licences.
- **National cup: ARM.Cup:** Armenian Cup: federation professional rules annex 2; retrieve full 2025/26 and 2026/27 round/draw and participation articles.
- **Other competitions and status:** Hakob Tonoyan Super Cup observed March 2026, prior clubs only after edition declaration.
- **Evidence / starting points:** [league evidence 1](https://t.me/FootballFederationofArmenia/4112) · [cup/competition lead 1](https://www.ffa.am/storage/uploads/%D5%80%D5%96%D5%96%20%D5%8A%D6%80%D5%B8%D6%86%D5%A5%D5%BD%D5%AB%D5%B8%D5%B6%D5%A1%D5%AC%20%D6%86%D5%B8%D6%82%D5%BF%D5%A2%D5%B8%D5%AC%D5%AB%20%D5%B4%D6%80%D6%81%D5%B8%D6%82%D5%B4%D5%B6%D5%A5%D6%80%D5%AB%20%D5%A1%D5%B6%D6%81%D5%AF%D5%A1%D6%81%D5%B4%D5%A1%D5%B6%20%D5%AF%D5%A1%D5%B6%D5%B8%D5%B6%D5%A1%D5%AF%D5%A1%D6%80%D5%A3%20%282024-2025%20%D5%B4%D6%80%D6%81%D5%A1%D5%B7%D6%80%D5%BB%D5%A1%D5%B6%29.pdf#page=97) · [cup/competition lead 2](https://www.ffa.am/storage/uploads/%D5%80%D5%96%D5%96%20%D5%8A%D6%80%D5%B8%D6%86%D5%A5%D5%BD%D5%AB%D5%B8%D5%B6%D5%A1%D5%AC%20%D6%86%D5%B8%D6%82%D5%BF%D5%A2%D5%B8%D5%AC%D5%AB%20%D5%B4%D6%80%D6%81%D5%B8%D6%82%D5%B4%D5%B6%D5%A5%D6%80%D5%AB%20%D5%A1%D5%B6%D6%81%D5%AF%D5%A1%D6%81%D5%B4%D5%A1%D5%B6%20%D5%AF%D5%A1%D5%B6%D5%B8%D5%B6%D5%A1%D5%AF%D5%A1%D6%80%D5%A3%20%282024-2025%20%D5%B4%D6%80%D6%81%D5%A1%D5%B7%D6%80%D5%BB%D5%A1%D5%B6%29.pdf#page=63) · [cup/competition lead 3](https://www.ffa.am/storage/uploads/%D5%80%D5%96%D5%96%20%D5%8A%D6%80%D5%B8%D6%86%D5%A5%D5%BD%D5%AB%D5%B8%D5%B6%D5%A1%D5%AC%20%D6%86%D5%B8%D6%82%D5%BF%D5%A2%D5%B8%D5%AC%D5%AB%20%D5%B4%D6%80%D6%81%D5%B8%D6%82%D5%B4%D5%B6%D5%A5%D6%80%D5%AB%20%D5%A1%D5%B6%D6%81%D5%AF%D5%A1%D6%81%D5%B4%D5%A1%D5%B6%20%D5%AF%D5%A1%D5%B6%D5%B8%D5%B6%D5%A1%D5%AF%D5%A1%D6%80%D5%A3%20%282025-2026%20%D5%B4%D6%80%D6%81%D5%A1%D5%B7%D6%80%D5%BB%D5%A1%D5%B6%29.pdf#page=99).

### AUT — Austria
- **Pyramid / season:** Bundesliga > 2. Liga > Regionalliga Ost/Mitte/West > Landesligen. winter.
- **Baseline January / July IDs:** 1, 2, 3.mitte~, 3.ost~, 3.west~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12, 22 games then 6/6, ten more; 2025/26 half rounded down with rounding tie metadata; 2026/27 full carry; European playoff depends on cup award. Regional entrants need licences.
- **National cup: AUT.Cup:** ÖFB Cup: field fed by professional clubs and regional associations; confirm annual quota, pairings and venue exceptions.
- **Other competitions and status:** Supercup historical (last 2004); no modern edition by default; regional cups as feeder inputs.
- **Evidence / starting points:** [league evidence 1](https://cdn.bundesliga.at/website_content/2026-10-28/BL1-Spielbetriebsrichtlinien_ab%2007102026.pdf) · [cup/competition lead 1](https://www.oefb.at/cup) · [cup/competition lead 2](https://www.oefb.at/oefb/Verband/Oesterreichischer-Fussball-Bund/Bestimmungen-Regulativ) · [cup/competition lead 3](https://www.oefb.at/cup/News/UNIQA-OeFB-Cup-2627-AFT2/).

### AZE — Azerbaijan
- **Pyramid / season:** Premier League > First League > Second League. winter.
- **Baseline January / July IDs:** 1, 2, 3~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12; 2026/27 model three cycles/33 rounds; third-cycle hosts constrained by draw; July tier-three pool missing.
- **National cup: AZE.Cup:** Azərbaycan Kuboku: PFL bracket/date evidence, exact entrant tier, legs and seeding not yet extracted.
- **Other competitions and status:** Supercup historic last observed 2013; no assumed revival.
- **Evidence / starting points:** [league evidence 1](https://pfl.az/storage/seasons/files/68809f3dbcf26_1753259837.pdf#page=4) · [cup/competition lead 1](https://pfl.az/x%C9%99b%C9%99rl%C9%99r/15909) · [cup/competition lead 2](https://pfl.az/x%C9%99b%C9%99rl%C9%99r/15908) · [cup/competition lead 3](https://www.pfl.az/kubok-t%C9%99qvimi).

### BEL — Belgium
- **Pyramid / season:** First Division A > Challenger Pro League > National Divisions (language wings). winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 2025/26 16 and 6/6/4 playoffs with half/half/full carry; 2026/27 18 double round robin and second tier 15 with 1 direct + 2–5 bracket; preserve U23 and amateur licensing constraints.
- **National cup: BEL.Cup:** Croky Cup: tiered national bracket; 2026/27 calendar and late entry; verify semifinal legs after reform.
- **Other competitions and status:** Belgian Super Cup active; exact double-winner succession annual. No modern League Cup confirmed.
- **Evidence / starting points:** [league evidence 1](https://www.proleague.be/nieuws/kalender-2026-2027-nieuwkomers-treffen-elkaar-meteen-in-challenger-pro-league) · [cup/competition lead 1](https://www.proleague.be/nieuws/dit-zijn-de-krijtlijnen-van-de-kalender-in-2026-2027-latere-start-geen-midweekvoetbal-en-croky-cup-finale-na-de-competitie) · [cup/competition lead 2](https://www.proleague.be/nieuws/croky-cup-in-beide-landsdelen-op-tv-bij-play-sports-play-en-rtbf) · [cup/competition lead 3](https://www.proleague.be/nieuws/croky-cup-dit-zijn-de-speelmomenten-van-de-achtste-finales).

### BIH — Bosnia and Herzegovina
- **Pyramid / season:** Premijer Liga > First League FBiH / First League RS > entity regional leagues. winter.
- **Baseline January / July IDs:** 1, 2.fbih~, 2.rs~, 3.fbih-centar~, 3.fbih-jug~, 3.fbih-sjever~, 3.fbih-zapad~, 3.rs-istok~, 3.rs-zapad~, Cup / 1, 2.fbih, Cup.
- **League format and exchanges:** 10 top; FBiH expands 14 to 16 with four regional winners; retain independent RS pathway even when its July pack unavailable.
- **National cup: BIH.Cup:** Kup BiH: entity qualifiers; federation publishes regulations, extract R32, later leg counts and cup entry quota.
- **Other competitions and status:** Supercup revived; 2026 match postponed, do not label completed. Entity cups are potential qualifying competitions.
- **Evidence / starting points:** [league evidence 1](https://www.nsfbih.ba/vijesti/13812/prva-liga-federacije-bih-od-sezone-20262027-sa-16-klubova) · [cup/competition lead 1](https://www.nfsbih.ba/vijesti/saopstenja-za-javnost/odrzana-12-sjednica-izvrsnog-odbora-ns-fs-bih-2/) · [cup/competition lead 2](https://www.nfsbih.ba/savez/propisi/) · [cup/competition lead 3](https://www.nfsbih.ba/vijesti/saopstenja-za-javnost/odrzana-14-sjednica-izvrsnog-odbora-ns-fs-bih/).

### BLR — Belarus
- **Pyramid / season:** Premier League > First League > Second League (regional). summer.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 16 top pack; 14th hosts first leg survival tie in 2026, direct promotion/eligibility remains conditional; retain calendar and separate winter-spanning cup.
- **National cup: BLR.Cup:** Belarusian Cup: current dates/round format needs federation extraction, not same-year league assumption.
- **Other competitions and status:** Belarusian Super Cup active 2026 (secondary evidence; official regulation needed).
- **Evidence / starting points:** [league evidence 1](https://t.me/abffby/24682) · [cup/competition lead 1](https://en.wikipedia.org/wiki/Belarusian_Super_Cup) · [cup/competition lead 2](https://nashaniva.com/en/387291) · [cup/competition lead 3](https://www.youtube.com/watch?v=891fxyOE9Vs).

### BUL — Bulgaria
- **Pyramid / season:** First League > Second League > four Third League regions. winter.
- **Baseline January / July IDs:** 1, 2~, 3.ne~, 3.nw~, 3.se~, 3.sw~, Cup / 1, 2, Cup.
- **League format and exchanges:** 16→14 top, split 4/4/8→4/4/6, full carry; 2026/27 1 direct + 2 single survival matches hosted by incumbents. Regional exchange requires complete feeders.
- **National cup: BUL.Cup:** Cup of Bulgaria: dated BFU competition regulation; two-leg semis in existing template, check annual entry stages.
- **Other competitions and status:** Supercup active; Amateur Football League Cup separate specialist candidate, not UEFA route.
- **Evidence / starting points:** [league evidence 1](https://bfunion.bg/uploads/2026-06-24/naredba-za-parvenstavata-26-27.pdf) · [cup/competition lead 1](https://bfunion.bg/uploads/2026-06-24/naredba-za-parvenstavata-26-27.pdf#page=32) · [cup/competition lead 2](https://bfunion.bg/uploads/2025-07-01/naredba-2025-2026-final-final-27062025-1.pdf#page=31) · [cup/competition lead 3](https://bfunion.bg/uploads/2025-08-08/naredba-2025-2026-final-final-27062025.pdf#page=31).

### CRO — Croatia
- **Pyramid / season:** HNL > Prva NL > Druga NL > Treća NL regional. winter.
- **Baseline January / July IDs:** 1, 2, 3, Cup / 1, 2, Cup.
- **League format and exchanges:** 10 top; second tier expansion and later challenge rules from HNS; preserve geographic feeder and licence decisions.
- **National cup: CRO.Cup:** Croatian Cup 2026/27: 48 national entries = 16 five-year cup-coefficient leaders + 21 county winners + 11 eligible county runners-up; 32 regional qualifiers play preliminary, 16 winners join 16 seeds; single-leg national rounds.
- **Other competitions and status:** Superkup conditional when eligible distinct winners; HNS regulation, confirm no-double edition; county cups qualify.
- **Evidence / starting points:** [league evidence 1](https://hns.family/files/documents/32073/Glasnik_48-2025.pdf#page=2) · [cup/competition lead 1](https://www.hns.family/files/documents/33166/Propozicije%20natjecanja%20SuperSport%20HNK.pdf#page=1) · [cup/competition lead 2](https://hns.family/files/documents/31464/Propozicije%20natjecanja%20Superkupa.pdf#page=1) · [cup/competition lead 3](https://hns.family/dokumenti/propozicije-natjecanja-hns-a/).

### CYP — Cyprus
- **Pyramid / season:** First Division > Second Division > Third Division > STOK Elite/regional. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4, Cup / 1, 2, Cup.
- **League format and exchanges:** 14; 6/8 split with carry; tier 2/3 split after 15, three promotions and relegations at applicable boundaries; amateur admissions require actual lists.
- **National cup: CYP.Cup:** Coca-Cola Cup: designated entrants from top tiers; official 2026/27 proclamation; extract round-by-round legs.
- **Other competitions and status:** Super Cup (2023–28 regulations); third-division/STOK Cup separate active specialist competition.
- **Evidence / starting points:** [league evidence 1](https://cfa.com.cy/Gr/news/53529) · [cup/competition lead 1](https://www.cfa.com.cy/Gr/news/53531) · [cup/competition lead 2](https://www.cfa.com.cy/Gr/news/54256) · [cup/competition lead 3](https://www.cfa.com.cy/Gr/news/53953).

### CZE — Czechia
- **Pyramid / season:** First League > National Football League > ČFL A/B + MSFL > Divize. winter.
- **Baseline January / July IDs:** 1, 2, 3.a~, 3.b~, 3.msfl~, Cup / 1, 2, Cup.
- **League format and exchanges:** 16; 6/4/6 incl 7–10 placement, no direct Europe for middle bracket; 7th cup bye; 2 survival ties, official seeded schedule.
- **National cup: CZE.Cup:** MOL Cup: top European entrants and 7th place enter R32 under reviewed rule; other top-flight later than prelim; retain seeded draw.
- **Other competitions and status:** Czech Supercup inactive; Czech–Slovak Super Cup cross-border historical candidate, not domestic annual.
- **Evidence / starting points:** [league evidence 1](https://www.chanceliga.cz/text/122-) · [cup/competition lead 1](https://www.molcup.cz/clanek/758-los-ctvrtfinale-slavia-vyzve-artis-brno-banik-ostrava-privita-liberec) · [cup/competition lead 2](https://www.molcup.cz/clanek/756-los-ctvrtfinale-probehne-v-patek-4-prosince-2026-od-11-00) · [cup/competition lead 3](https://www.molcup.cz/clanek/754-zlin-privita-v-poslednim-osmifinale-plzen-2-prosince-2026).

### DEN — Denmark
- **Pyramid / season:** Superliga > 1st > 2nd > 3rd Division > Danmarksserien (regional). winter.
- **Baseline January / July IDs:** 1, 2, 3~, 4~, Cup / 1, 2, 3, 4, Cup.
- **League format and exchanges:** 12 and 6/6 split, full points; last European ticket may require cross-split decider; lower tiers split as declared.
- **National cup: DEN.Cup:** DBU Pokalen: run preliminary regional admission, later tier entry, round-specific single/two legs per DBU current rules; existing QF/SF two-leg assumptions verify.
- **Other competitions and status:** Historic Danish Super Cup and League Cup not active; avoid auto-creating.
- **Evidence / starting points:** [league evidence 1](https://superliga.dk/nyheder/tidspunkt-for-europa-playoff-kampen) · [cup/competition lead 1](https://www.dbu.dk/turneringer-og-resultater/love-og-regler/landsdaekkende-turneringer/turneringspropositioner/) · [cup/competition lead 2](https://www.dbu.dk/boern-og-unge/skolepokalen/datoplan/) · [cup/competition lead 3](https://www.dbu.dk/resultater/hold/797849_500760/kampprogram).

### ENG — England
- **Pyramid / season:** Premier League > Championship > League One > League Two > National League > NL North/South > Steps 3–6 regional. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4, 5, 6.national-league-north~, 6.national-league-south~, 7.isthmian~, 7.northern-premier-league~, 7.southern-central~, 7.southern-south~, 8.isthmian-north~, 8.isthmian-south-central~, 8.isthmian-south-east~, 8.northern-east~, 8.northern-midlands~, 8.northern-west~, 8.southern-central~, 8.southern-south~, EFL, FA, Shield / 1, 2, 3, 4, 5, 6.national-league-north, 6.national-league-south, 7.isthmian, 7.northern-premier-league, 7.southern-central, 7.southern-south, 8.isthmian-north, 8.isthmian-south-central, 8.isthmian-south-east, 8.northern-east, 8.northern-midlands, 8.northern-west, 8.southern-central, 8.southern-south, EFL, FA, Shield.
- **League format and exchanges:** 20 top, 38 games; 24 EFL teams per division generally; Championship playoff expands four to six from 2026/27; NLS regional movements, licensing and gaps at tier 8.
- **National cup: ENG.FA:** FA Cup existing ENG.FA: qualifying/entry bands, replays only in applicable qualifying rounds, no replays proper; EFL Cup ENG.EFL separate, regional opening, European byes; see C4/C45.
- **Other competitions and status:** Existing Shield and EFL Cup; EFL Trophy, FA Trophy/Vase, National League Cup missing; county cups optional.
- **Evidence / starting points:** [league evidence 1](https://www.efl.com/news/2026/march/05/efl-statement--sky-bet-championship-play-off-format/) · [cup/competition lead 1](https://www.thefa.com/competitions/fa-vase/more/round-dates) · [cup/competition lead 2](https://www.thefa.com/news/2025/jun/05/isuzu-partnership-renewal) · [cup/competition lead 3](https://www.thefa.com/competitions/fa-vase/more/prize-fund).

### ESP — Spain
- **Pyramid / season:** LaLiga > Segunda > Primera Federación (2) > Segunda Federación (5) > Tercera Federación (18 territorial). winter.
- **Baseline January / July IDs:** 1, 2, 3.1~, 3.2~, 4.1~, 4.2~, 4.3~, 4.4~, 4.5~, Cup, Supercup / 1, 2, 3.1, 3.2, 4.1, 4.2, 4.3, 4.4, 4.5, Cup, Supercup.
- **League format and exchanges:** 20/22 top tiers; tier 3 winners directly + playoff 2–5, reserve parent limits; tier 4/5 regional allocations. RFEF two-team vs multi-team ranking separate.
- **National cup: ESP.Cup:** Copa del Rey: late Supercopa clubs enter R32; provincial preliminary, Copa Federación qualifiers, tier-seeded ties, semis two legs; confirm season field.
- **Other competitions and status:** Supercopa existing four-team; Copa Federación missing, national and regional path feeds Copa del Rey; former Copa de la Liga inactive.
- **Evidence / starting points:** [league evidence 1](https://rfef.es/sites/default/files/2026-05/1._CNL_Primera_Federacion_-_20260526.pdf#page=9) · [cup/competition lead 1](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf#page=24) · [cup/competition lead 2](https://rfef.es/es/noticias/la-copa-federacion-coronara-su-nuevo-campeon-el-proximo-14-de-noviembre) · [cup/competition lead 3](https://rfef.es/sites/default/files/pdf/circulares/nr_y_bc_torneos_federacion_de_futbol_masculino.pdf#page=38).

### EST — Estonia
- **Pyramid / season:** Premium Liiga > Esiliiga > Esiliiga B > II liiga > III/IV regional. summer.
- **Baseline January / July IDs:** 1, 2, 3, 4, 5.nw*, 5.se, Cup / 1, 2, 3, 4, 5.nw*, 5.se, Cup.
- **League format and exchanges:** 10 top; reserve separation and maximum U21 teams; tier2/3 direct/playoff depend on eligible clubs and licensing; no fabrication of missing feeder.
- **National cup: EST.Cup:** Evald Tipneri Karikas: winter-spanning cup independent of leagues; entrants and full-round draws from EJL annual materials.
- **Other competitions and status:** Superkarikas active 2026; Väikesed karikavõistlused (small cup) active for eligible lower tiers, verify exact exclusions.
- **Evidence / starting points:** [league evidence 1](https://jalgpall.ee/voistlused/esiliiga/esiliiga-tutvustus) · [cup/competition lead 1](https://jalgpall.ee/voistlused/karikavoistlused/vaikesed-karikavoistlused/eesti-2025-a-vaikeste-karikavoistluste-mangupaevad) · [cup/competition lead 2](https://jalgpall.ee/voistlused/karikavoistlused/eesti-2026-27-a-karikavoistluste-mangupaevad) · [cup/competition lead 3](https://jalgpall.ee/voistlused/uudised/a-le-coq-superkarika-piletid-on-valja-muudud-n25702?siteacc=events).

### FIN — Finland
- **Pyramid / season:** Veikkausliiga > Ykkösliiga > Ykkönen > Kakkonen (regional) > Kolmonen etc.. summer.
- **Baseline January / July IDs:** 1, 2, 3, 4.a, 4.b, 4.c, Cup / 1, 2, 3~, 4.a~, 4.b~, 4.c~, Cup.
- **League format and exchanges:** 12 top 6/6 split; no European playoff after reform; ten Ykkösliiga; lower playoffs and regional allocation qualified fields.
- **National cup: FIN.Cup:** Suomen Cup: eligible registered senior sides, phased entries; Routes/Regions and Roots linked lower-tier cups require dated criteria.
- **Other competitions and status:** Liigacup, Ykkösliigacup, Regions Cup and Roots Cup; all separate, calendar before/within league.
- **Evidence / starting points:** [league evidence 1](https://www-assets.palloliitto.fi/62562/1774195903-ykkosliiga2026.pdf#page=2) · [cup/competition lead 1](https://www-assets.palloliitto.fi/62562/1768387037-miesten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=10) · [cup/competition lead 2](https://www-assets.palloliitto.fi/62562/1770154445-valtakunnallinen-jalkapallon-kilpailutoiminta-2026.pdf#page=3) · [cup/competition lead 3](https://www-assets.palloliitto.fi/62562/1773917277-jalkapallokirja_2026.pdf#page=428).

### FRA — France
- **Pyramid / season:** Ligue 1 > Ligue 2 > National/Ligue 3 transition > National 2 > National 3 > regional leagues. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4.a~, 4.b~, 4.c~, Cup / 1, 2, 3, Cup.
- **League format and exchanges:** 18 top 34 rounds; tier2 4 v 5 then winner vs 3, then top-flight 16th two-leg; licence/administrative league decisions external.
- **National cup: FRA.Cup:** Coupe de France: open territorial and overseas qualifiers; top-flight enters R64; gap-based home reversal (C4 rules), earlier direct shootouts; actual qualified club field needed.
- **Other competitions and status:** Trophée des Champions active; Coupe de la Ligue suspended after 2019/20, no automatic future edition.
- **Evidence / starting points:** [league evidence 1](https://www.lfp.fr/article/publication-du-calendrier-general-de-la-ligue-2-bkt-pour-la-saison-2026-2027) · [cup/competition lead 1](https://www.fff.fr/11-les-reglements/390-les-reglements-des-competitions-nationales.html) · [cup/competition lead 2](https://media.fff.fr/uploads/document/e2f8dcd2d4253d8936127b55f533c730.pdf#page=126) · [cup/competition lead 3](https://media.fff.fr/uploads/documents/reglement-de-la-coupe-de-france-20252026-ok.pdf#page=1).

### FRO — Faroe Islands
- **Pyramid / season:** Betri Deildin > 1. deild > 2. deild > 3. deild. summer.
- **Baseline January / July IDs:** 1, 2, 3, Cup / 1, 2, 3~, Cup.
- **League format and exchanges:** 10 top, several cycles; reserve/senior dependencies especially lower divisions. Fourth-tier field missing.
- **National cup: FRO.Cup:** Løgmanssteypið: clubs in four men's tiers, one team per club; use rules for preliminary, knockout, two-legged semis where specified.
- **Other competitions and status:** Stórsteypið active; charity/season opener, confirm edition entrants/double fallback.
- **Evidence / starting points:** [league evidence 1](https://www.fsf.fo/fsf/logir-og-reglur-2/kappingarreglur/kappingarreglugerdin/) · [cup/competition lead 1](https://www.fsf.fo/fsf/logir-og-reglur-2/kappingarreglur/kappingarreglur-fyri-steypakappingar-2/) · [cup/competition lead 2](https://www.fsf.fo/logir-savn/kappingarreglur-fyri-steypakappingar/) · [cup/competition lead 3](https://www.fsf.fo/ab-og-b68-leggja-fyri/).

### GEO — Georgia
- **Pyramid / season:** Erovnuli Liga > Erovnuli Liga 2 > Liga 3 > Liga 4 > regional. summer.
- **Baseline January / July IDs:** 1, 2, 3, 4, Cup / 1, 2, 3, 4~, Cup.
- **League format and exchanges:** 10 top; two-leg promotion/relegation legs, reserve separation; regional feeder decisions external.
- **National cup: GEO.Cup:** David Kipiani Cup: GFF 2026 format changed; extract updated requirements, not unverified old knockout.
- **Other competitions and status:** Georgia Super Cup now semifinal/final tournament; verify 2026 qualification and third-place stage from GFF.
- **Evidence / starting points:** [league evidence 1](https://www.erovnuliliga.ge/en/node/9776) · [cup/competition lead 1](https://www.gff.ge/ge/media/news/31600) · [cup/competition lead 2](https://www.gff.ge/ge/media/news/31639) · [cup/competition lead 3](https://gff.ge/ge/media/news/31639).

### GER — Germany
- **Pyramid / season:** Bundesliga > 2. Bundesliga > 3. Liga > Regionalligen > Oberligen > Verbands-/Landesliga etc.. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4.bayern, 4.nord, 4.nordost, 4.sudwest, 4.west, Cup, Supercup / 1, 2, 3, 4.bayern, 4.nord, 4.nordost, 4.sudwest, 4.west, Cup, Supercup.
- **League format and exchanges:** 18/18/20; two direct plus 16th/third challenge; tier3 reserve ceiling; 2027/28 regional qualification then four 20-club groups in 2028/29, dated Oberliga feeders and quotas.
- **National cup: GER.Cup:** DFB-Pokal 64: prior first/second leagues (36), 3. Liga top four, 21 state-cup winners plus 3 regional extra slots; seeded pots, single knockout; exclude reserves/handle duplicate qualifiers.
- **Other competitions and status:** Existing Franz Beckenbauer Supercup; 21 Landespokale must feed Pokal; DFL-Ligapokal historical.
- **Evidence / starting points:** [league evidence 1](https://www.dfb.de/news/kompassmodell-kommt-dfb-bundestag-beschliesst-regionalliga-reform/) · [cup/competition lead 1](https://www.dfb.de/maenner/wettbewerbe/dfb-pokal/modus) · [cup/competition lead 2](https://www.dfb.de/en/men/mens-dfb-pokal) · [cup/competition lead 3](https://www.dfb.de/news/faq-hier-wird-die-erste-dfb-pokalrunde-live-gezeigt/).

### GIB — Gibraltar
- **Pyramid / season:** Gibraltar Football League (no independent current second senior tier). winter.
- **Baseline January / July IDs:** 1, Cup / 1, Cup.
- **League format and exchanges:** 12→11 pack, 2026/27 20 regular matches then 6/5 split; European Challenge route depends on Rock Cup and eligibility; no fictional promotions.
- **National cup: GIB.Cup:** Rock Cup: GFA handbook and dated rules; exact entry and tie procedure from official rules.
- **Other competitions and status:** Pepe Reyes Cup active 2026; separate from league Challenge/other youth competitions.
- **Evidence / starting points:** [league evidence 1](https://gibraltarfa.com/uploads/documents/Rules/Season%202026-27/GFL%20Competition%20Regulations%202026-27.pdf#page=1) · [cup/competition lead 1](https://gibraltarfa.com/uploads/documents/Rules/Season%202026-27/GFA%20Handbook%20Definitions%20and%20Interpretation.pdf#page=9) · [cup/competition lead 2](https://www.gibraltarfa.com/governance/rules-regulations-and-registrations) · [cup/competition lead 3](https://www.gibraltarfa.com/uploads/documents/Rules/Season%202026-27/GFA%20Handbook%20Definitions%20and%20Interpretation.pdf#page=8).

### GRE — Greece
- **Pyramid / season:** Super League > Super League 2 > Gamma Ethniki (regional) > EPS leagues. winter.
- **Baseline January / July IDs:** 1, 2.a*, 2.b*, Cup / 1, 2, Cup.
- **League format and exchanges:** 14, 4/4/6 groups, different points carry; July SL2 single league; R3 Gamma feeder pools are projections, not tables; verify second promotion quota.
- **National cup: GRE.Cup:** Greek Cup has league phase since 2025/26, not plain knockout; annual EPO proclamation 2026/27, extract pot quotas, matches and knockout ladder.
- **Other competitions and status:** Super Cup revived/active 2026; EPS cups feed regional structure, Gamma competition optional.
- **Evidence / starting points:** [league evidence 1](https://www.sl2.gr/eidiseis/apofaseis-synedriasis-dioikitikoy-symboylioy-15-7-2026-0) · [cup/competition lead 1](https://www.epo.gr/el/arthra/h-prokiryxi-toy-superbet-kypelloy-elladas-2026-27) · [cup/competition lead 2](https://www.epo.gr/el/superbet-kypello-elladas) · [cup/competition lead 3](https://www.epo.gr/en/superbet-greek-cup).

### HUN — Hungary
- **Pyramid / season:** NB I > NB II > NB III (4 regional groups) > county leagues. winter.
- **Baseline January / July IDs:** 1, 2, 3.ne, 3.nw, 3.se, 3.sw, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 top, 3 cycles; NB II 15–16 down, regional champion playoffs; January regional membership exists, July needs feeder pool.
- **National cup: HUN.Cup:** Magyar Kupa: staged county and national entry; official rules also define Amateur Cup.
- **Other competitions and status:** Amatőr Kupa active, derived from amateur cup progress; former League Cup and Supercup inactive leads.
- **Evidence / starting points:** [league evidence 1](https://dokumentumtar.mlsz.hu/file/dokumentumtar/4746/file/2026-2027--evi-nb-ii--ferfi-felnott-nagypalyas-versenykiiras-2026-04-14.pdf#page=6) · [cup/competition lead 1](https://dokumentumtar.mlsz.hu/doc/versenykiirasok-3115/202627) · [cup/competition lead 2](https://dokumentumtar.mlsz.hu/doc/versenykiirasok-3115/202627/a-202627.-evi-ferfi-felnott-nagypalyas-labdarugo-magyar-kupa-versenykiirasa) · [cup/competition lead 3](https://dokumentumtar.mlsz.hu/file/dokumentumtar/4596/file/2026-2027--evi-ferfi-felnott-nagypalyas-labdarugo-magyar-kupa-es-amator-kupa-versenykiirasa-2025-11-25.pdf#page=3).

### IRL — Republic of Ireland
- **Pyramid / season:** League of Ireland Premier Division > First Division; separate regional/intermediate/junior competitions. summer.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 10 top; First Division 2v5 and 3v4 two legs, single final, winner challenges premier incumbent. Research proposed third tier separately, never assume admission.
- **National cup: IRL.Cup:** FAI Cup: calendar season; senior clubs plus intermediate/junior qualifiers, confirm annual draw bands.
- **Other competitions and status:** President’s Cup active; League of Ireland Cup inactive (no confirmed return); FAI Intermediate Cup and Junior Cup, regional senior cups candidate.
- **Evidence / starting points:** [league evidence 1](https://www.leagueofireland.ie/news/explained-sse-airtricity-mens-first-division-play-offs/) · [cup/competition lead 1](https://www.leagueofireland.ie/news/key-dates-schedule-confirmed-2026-loi-season/) · [cup/competition lead 2](https://www.leagueofireland.ie/news/2027-league-ireland-key-dates/) · [cup/competition lead 3](https://www.leagueofireland.ie/news/tickets-sale-2026-mens-presidents-cup/).

### ISL — Iceland
- **Pyramid / season:** Besta deild > Lengjudeild > 2. deild > 3. deild > 4. deild and lower. summer.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 top 6/6 split; Lengjudeild playoff; lower divisions missing beyond tier2.
- **National cup: ISL.Cup:** 2026 KSÍ Cup: all member clubs one team each; top 12 + holder (if outside top tier) enter R32; 20 or 19 preliminary winners; regional prelim allowed; ET then penalties.
- **Other competitions and status:** Lengjubikar tiered A/B/C group cups and Meistarakeppni (champions cup); pre-season, separate from main cup.
- **Evidence / starting points:** [league evidence 1](https://www.ksi.is/oll-mot/mot?id=7025545) · [cup/competition lead 1](https://cms.ksi.is/media/y4jdvpqi/dreifibre-f-2-2026-reglugerd-um-knattspyrnumo-t-bikarkeppni-ksi.pdf#page=1) · [cup/competition lead 2](https://www.ksi.is/um-ksi/frettir/motamal/fylkir-lengjubikarmeistarar-karla-2026/) · [cup/competition lead 3](https://www.ksi.is/api/download/media/ec1f1lv1/reglugerd-ksi-um-knattspyrnumo-t-janu-ar-2026.pdf#page=28).

### ISR — Israel
- **Pyramid / season:** Ligat Ha'Al > Liga Leumit > Liga Alef regional > Liga Bet > Liga Gimel. winter.
- **Baseline January / July IDs:** 1, 2~, Cup / 1, 2, Cup.
- **League format and exchanges:** 14 top 6/8 split full points; second tier splits per season; validate lower regional structure and status.
- **National cup: ISR.Cup:** State Cup: league-tier entry and draws; official federation cup rulebook, current revisions needed.
- **Other competitions and status:** Toto Cup Al and Toto Cup Leumit distinct; Champion of Champions supercup; verify European participant exceptions and linkage.
- **Evidence / starting points:** [league evidence 1](https://www.football.org.il/files/league%2026.7/%D7%A4%D7%9C%D7%99%D7%90%D7%95%D7%A3%20%D7%9C%D7%99%D7%92%D7%94%20%D7%9C%D7%90%D7%95%D7%9E%D7%99%D7%AA.pdf#page=1) · [cup/competition lead 1](https://www.football.org.il/files/takanon/7.24/%D7%AA%D7%A7%D7%A0%D7%95%D7%9F%20%D7%90%D7%9C%D7%99%D7%A4%D7%95%D7%AA%20%D7%9E%D7%90%D7%95%D7%A9%D7%A8%20%D7%9C%D7%99%D7%95%D7%9D%2010.7.24.pdf#page=56) · [cup/competition lead 2](https://www.football.org.il/files/takanon/2026/%D7%AA%D7%A7%D7%A0%D7%95%D7%9F%20%D7%94%D7%A8%D7%99%D7%A9%D7%95%D7%9D%20-%20%D7%A0%D7%95%D7%91%D7%9E%D7%91%D7%A8%202026.pdf#page=14) · [cup/competition lead 3](https://www.football.org.il/files/Rules/cup.pdf#page=20).

### ITA — Italy
- **Pyramid / season:** Serie A > Serie B > Serie C (3) > Serie D (9) > Eccellenza, Promozione etc.. winter.
- **Baseline January / July IDs:** 1, 2, 3.a~, 3.b~, 3.c~, 4.a~, 4.b~, 4.c~, 4.d~, 4.e~, 4.f~, 4.g~, 4.h~, 4.i~, Cup / 1, 2, 3.a, 3.b, 3.c, Cup.
- **League format and exchanges:** 20 top; title/relegation decider when applicable, Serie B conditional playoff gap, two-leg playout; Serie C promotion playoff across groups, reserve parent limits.
- **National cup: ITA.Cup:** Coppa Italia: 44 entrants 20+20+4; 8 seeds enter R16, fixed bracket, semifinal 2 legs, direct penalties per stage; verify annual official seed order.
- **Other competitions and status:** Supercoppa Italiana edition-specific (four in 2025/26 vs single match in 2026/27); Coppa Italia Serie C/D, Supercoppa Serie C, Poule Scudetto Serie D missing.
- **Evidence / starting points:** [R3 association review](https://github.com/kaoruixv/footballsim/blob/main/R3-ASSOCIATIONS.md) · [cup/competition lead 1](https://www.lega-pro.com/wp-content/uploads/2026/04/Terzo-Pacchetto-Dirette-e-Differite-Sintesi-2025-2026-Arezzo.pdf#page=6) · [cup/competition lead 2](https://www.lega-pro.com/wp-content/uploads/2025/07/2526-49L.pdf#page=1) · [cup/competition lead 3](https://www.lega-pro.com/com/2526-88DIV.pdf#page=1).

### KAZ — Kazakhstan
- **Pyramid / season:** Premier League > First League > Second League (regional conferences). summer.
- **Baseline January / July IDs:** 1, 2, 3.ne*, 3.sw*, Cup / 1, 2, 3.ne*, 3.sw*, Cup.
- **League format and exchanges:** 16 top; second league conference winners subject to reserve eligibility; official KFF title tie and ranking source; keep remaining provisional.
- **National cup: KAZ.Cup:** Kazakhstan Cup: amateur qualifying places evidenced 2026, verify annual group/knockout, entrants and round calendar.
- **Other competitions and status:** Super Cup likely active (verify annual domestic event); 2024 League Cup exists, current 2026 edition unverified, disable by default.
- **Evidence / starting points:** [R3 association review](https://github.com/kaoruixv/footballsim/blob/main/R3-ASSOCIATIONS.md) · [cup/competition lead 1](https://kff.kz/ru/news/28385) · [cup/competition lead 2](https://kff.kz/ru/news/27712) · [cup/competition lead 3](https://kff.kz/ru/news/27518).

### KOS — Kosovo
- **Pyramid / season:** Superliga > Liga e Parë > Liga e Dytë > regional lower. winter.
- **Baseline January / July IDs:** 1, 2, 3~, Cup / 1, 2*, Cup.
- **League format and exchanges:** 10 top; 18→16 second tier, two promoted and one survival tie; third-tier and missing clubs need valid list.
- **National cup: KOS.Cup:** Kosovo Cup: circulated earlier FFK regulation; obtain current draw, eligibility, legs and tie rules.
- **Other competitions and status:** Kosovar Supercup active tradition; confirm 2026 edition and entrants.
- **Evidence / starting points:** [R3 association review](https://github.com/kaoruixv/footballsim/blob/main/R3-ASSOCIATIONS.md) · [cup/competition lead 1](https://ffk-kosova.com/) · [cup/competition lead 2](https://ffk-kosova.com/volunteers) · [cup/competition lead 3](https://ffk-kosova.com/garat/Albi-Mall-superliga).

### LIE — Liechtenstein
- **Pyramid / season:** Clubs play in Swiss league pyramid; cup only in LIE. no domestic league.
- **Baseline January / July IDs:** Cup / Cup.
- **League format and exchanges:** No domestic league standings or promotion; use SUI tier assignments while keeping LIE affiliation, including reserve teams. No Swiss European access for LIE clubs via league.
- **National cup: LIE.Cup:** FL-Cup: eligible registered LIE teams incl multiple club sides; LFV reports 18 teams 2026/27, not just clubs in loaded Swiss tiers; national cup UEFA route, reserve eligibility checked.
- **Other competitions and status:** No domestic supercup or league cup evidenced; never invent league.
- **Evidence / starting points:** [league evidence 1](https://www.lfv.li/breitenfussball/vereinsfussball/erwachsenenfussball/) · [cup/competition lead 1](https://www.lfv.li/news?cHash=274d6b8fe82f74c19730435876a522b6&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=2753) · [cup/competition lead 2](https://www.lfv.li/news?cHash=8dad40f5b8075b225b89300ef2c12a52&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=2745) · [cup/competition lead 3](https://www.lfv.li/fileadmin/user_upload/Dateien/Aktiv-Cup/Reglement/LFV-Cupreglement-2018.pdf#page=1).

### LTU — Lithuania
- **Pyramid / season:** A Lyga > I Lyga > II Lyga A/B > regional. summer.
- **Baseline January / July IDs:** 1, 2, 3, 4, Cup / 1, 2, 3, 4, Cup.
- **League format and exchanges:** 10 top; I Lyga revised playoff vs 14th and conditional admissions with vacancy; preserve reserve exclusions and official tie order.
- **National cup: LTU.Cup:** LFF taurė 2026 regulations cover entrants and knockout; complete cascade and draw separately.
- **Other competitions and status:** LFF Supertaurė active, dated regulation for 2026 and 2027; not a league berth.
- **Evidence / starting points:** [league evidence 1](https://www.lff.lt/wp-content/uploads/2026/10/2026-Pirma-lyga-varz%CC%8Cybu%CC%A8-nuostatai.pdf#page=9) · [cup/competition lead 1](https://www.lff.lt/wp-content/uploads/2026/01/2026-Super-taure%CC%87s-varz%CC%8Cybu%CC%A8-nuostatai.pdf#page=1) · [cup/competition lead 2](https://www.lff.lt/wp-content/uploads/2026/03/2026-LFF-Taure%CC%87s-varz%CC%8Cybu%CC%A8-nuostatai.pdf#page=1) · [cup/competition lead 3](https://www.lff.lt/dokumentai/varzybu-nuostatai/).

### LUX — Luxembourg
- **Pyramid / season:** National Division > Division of Honour > 1re Division (regional) > 2e/3e divisions. winter.
- **Baseline January / July IDs:** 1, 2~, Cup / 1, 2, Cup.
- **League format and exchanges:** 16 top; single survival ties supported; regional feeders absent in July/January.
- **National cup: LUX.Cup:** Coupe de Luxembourg: FLF draws, amateur tier qualifications, regulation to extract.
- **Other competitions and status:** Supercup irregular/revived lead 2026; Coupe FLF not assumed senior until eligibility verified.
- **Evidence / starting points:** [league evidence 1](https://www.flf.lu/post-296485v4/posts/66415) · [cup/competition lead 1](https://app.flf.lu/bio/getPDF/344#page=5) · [cup/competition lead 2](https://app.flf.lu/bio/getPDF/340#page=98) · [cup/competition lead 3](https://app.flf.lu/bio/getPDF/341#page=101).

### LVA — Latvia
- **Pyramid / season:** Virslīga > 1. līga > 2. līga regional > 3. līga regional. summer.
- **Baseline January / July IDs:** 1, 2, 3.a, 3.b, 4.central, 4.east, 4.north, 4.west, Cup / 1, 2, 3.a, 3.b, 4.central, 4.east, 4.north, 4.west, Cup.
- **League format and exchanges:** 10 top; two-leg promotion playoff, ban duplicate teams in Virslīga, verify regional admissions and reserve limits.
- **National cup: LVA.Cup:** Latvijas kauss: annual bracket, top entrant stage and exact single-leg rules to verify.
- **Other competitions and status:** Superkauss active February (2026 location abroad); former Winter Cup last 2018 discovery lead.
- **Evidence / starting points:** [league evidence 1](https://lff.lv/files/documents/2355/Noteikumi_par_klubu_rotaciju_LFF_sacensibas_25022026.pdf#page=1) · [cup/competition lead 1](https://lff.lv/files/documents/2312/Superkausa_reglaments_2026.pdf#page=1) · [cup/competition lead 2](https://lff.lv/files/documents/2312/Superkausa_reglaments_2026_.pdf#page=1) · [cup/competition lead 3](https://lff.lv/files/documents/2312/Latvijas_viriesu_Superkausa_reglaments_2026.pdf#page=1).

### MDA — Moldova
- **Pyramid / season:** Super Liga > Liga 1 groups > Liga 2 regions. winter.
- **Baseline January / July IDs:** 1, 2.a*, 2.b*, 3.nord, 3.sud, Cup / 1, 2.a*, 2.b*, Cup.
- **League format and exchanges:** 8 top, champion group six takes half mutual points rounded down; promotion group resets, retention round up. Need lower packs and edition-specific membership.
- **National cup: MDA.Cup:** Cupa Moldovei: FMF updated June 2026, cross-tier entrants, new venue and round provisions; compare prior rule.
- **Other competitions and status:** Supercupa Moldovei listed by FMF; exact 2026 staging and rule pending, not automatically schedule date.
- **Evidence / starting points:** [league evidence 1](https://www.fmf.md/cdn/docs/Regulamentul%20Campionatului%20RM%20la%20fotbal%202026-2027%20%28ComEx%2019.06.2026%29%20.pdf) · [cup/competition lead 1](https://www.fmf.md/cdn/docs/Regulamentul%20Cupei%20Republicii%20Moldova%20%28ComEx%2019.06.2026%29.pdf#page=1) · [cup/competition lead 2](https://www.fmf.md/cdn/docs/Regulamentul%20Cupei%20Republicii%20Moldova%20%28ComEx%2019.06.2026%29.pdf#page=5) · [cup/competition lead 3](https://www.fmf.md/cdn/docs/Regulamentul%20Cupa%20Republicii%20Moldova%20%2802.08.2024%29.pdf#page=3).

### MKD — North Macedonia
- **Pyramid / season:** First MFL > Second MFL > Third MFL regions. winter.
- **Baseline January / July IDs:** 1, 2~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12→10 top playing 36; second tier 14; two direct exchanges + eighth vs third neutral and penalties when tied.
- **National cup: MKD.Cup:** Kup na Makedonija: federation propozicii; retrieve current men's knockout/round rules.
- **Other competitions and status:** Historical Super Cup last observed 2015; inactive lead.
- **Evidence / starting points:** [league evidence 1](https://www.ffm.mk/wp-content/uploads/2026/07/propozicii-prva-mfl-sezona-2026-2027.pdf) · [cup/competition lead 1](https://www.ffm.mk/propozicii/) · [cup/competition lead 2](https://www.ffm.mk/wp-content/uploads/2026/07/propozicii-prva-mfl-sezona-2026-2027.pdf#page=33) · [cup/competition lead 3](https://www.ffm.mk/%D0%BF%D0%B0%D0%BD%D0%B4%D0%B5%D0%B2-%D0%BC%D0%B0%D0%BA%D0%B5%D0%B4%D0%BE%D0%BD%D0%B8%D1%98%D0%B0-%D1%9C%D0%B5-%D1%81%D0%B5-%D1%81%D0%BE%D0%BE%D1%87%D0%B8-%D1%81%D0%BE-%D1%81%D0%B8%D0%BB%D0%BD%D0%B8/).

### MLT — Malta
- **Pyramid / season:** Premier League > Challenge League > National Amateur League I/II. winter.
- **Baseline January / July IDs:** 1~, 2, 3, 4, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 top: opening/closing periods, not plain round robin; Challenge 15 games then 8/8, two promoted/relegated; check period title/relegation logic.
- **National cup: MLT.Cup:** FA Trophy national cup; preliminary and R32 draw, entry eligibility from Malta FA.
- **Other competitions and status:** BOV Super Cup active; BOV National Cup evolving lower-tier competition; confirm replacement/renaming of Challenge/Amateur cups per year.
- **Evidence / starting points:** [league evidence 1](https://www.mfa.com.mt/news/competitions/draws-held-ahead-of-202627-domestic-league-season/) · [cup/competition lead 1](https://www.mfa.com.mt/competitions/bov-super-cup/) · [cup/competition lead 2](https://www.mfa.com.mt/news/competitions/draws-held-for-meridianbet-fa-trophy-preliminary-round-and-round-of-32/?language=en) · [cup/competition lead 3](https://www.mfa.com.mt/competitions/meridianbet-fa-trophy/).

### MNE — Montenegro
- **Pyramid / season:** First League > Second League > Third League North/Centre/South. winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 10 top; 8th/9th survival ties; regional feeder tournament absent.
- **National cup: MNE.Cup:** Kup Crne Gore: FSCG 2025/26 and current propozicije; stage/draw details to extract.
- **Other competitions and status:** No recent super/league cup confirmed; regional qualifying tournaments only when actual evidence.
- **Evidence / starting points:** [league evidence 1](https://fscg.me/files/documents/6675/Propozicije%20bara%C5%BEa%20za%20Prvu%20ligu%20-%2025-26.pdf#page=1) · [cup/competition lead 1](https://fscg.me/propisi-i-dokumenti/propozicije/) · [cup/competition lead 2](https://fscg.me/vijesti/14225/mornar-osvojio-kup/) · [cup/competition lead 3](https://fscg.me/files/documents/6678/Propozicije%20Kupa%20Crne%20Gore%20-%2025-26.pdf#page=1).

### NED — Netherlands
- **Pyramid / season:** Eredivisie > Eerste Divisie > Tweede Divisie > Derde Divisie > Vierde Divisie etc.. winter.
- **Baseline January / July IDs:** 1, 2~, 3, 4.a~, 4.b~, Cup / 1, 2, 3, Cup.
- **League format and exchanges:** 18 top; periods and promotions, 16th incumbent playoff, licensed reserve restrictions; pro/amateur boundary not automatic.
- **National cup: NED.Cup:** KNVB Beker: current rulebook ties, professional/qualified amateur field, European byes if specified.
- **Other competitions and status:** Johan Cruijff Schaal active, reigning league champion hosts; confirm double-winner successor.
- **Evidence / starting points:** [league evidence 1](https://www.knvb.nl/downloads/bestand/29580/reglement-play-off-promotie-degradatie-2025-26#page=2) · [cup/competition lead 1](https://www.knvb.nl/downloads/bestand/29574/reglement-eurojackpot-knvb-beker-2026-27#page=6) · [cup/competition lead 2](https://www.knvb.nl/competities/overige-competities/johan-cruijff-schaal) · [cup/competition lead 3](https://www.knvb.nl/node/182).

### NIR — Northern Ireland
- **Pyramid / season:** Premiership > Championship > NIFL PIL/National Conference transition > regional leagues. winter.
- **Baseline January / July IDs:** 1, 2~, 3~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 top 6/6 after 33; Championship expands; 2026/27 National Conference 12, 22+10 games, eligibility; league cup holder may enter Europe playoff final.
- **National cup: NIR.Cup:** Irish Cup: IFA structure reformed 2026/27, regional intermediates enter qualifying; verify exact rounds.
- **Other competitions and status:** BetMcLean Cup missing (highest priority for access); Intermediate Cup, Junior Cup, County Antrim Shield, Mid-Ulster Cup, Charity Shield status by edition.
- **Evidence / starting points:** [league evidence 1](https://www.nifootballleague.com/media/21845/nifl-premiership-rules-regulations-2026-27.pdf#page=11) · [cup/competition lead 1](https://www.nifootballleague.com/rules-regulations/) · [cup/competition lead 2](https://www.nifootballleague.com/news/2026/november/betmclean-cup-quarter-and-semi-final-draws/) · [cup/competition lead 3](https://www.nifootballleague.com/media/3275/nifl-league-cup-rules-19-20.pdf#page=8).

### NOR — Norway
- **Pyramid / season:** Eliteserien > OBOS > PostNord groups > Norsk Tipping groups > regions. summer leagues; winter cup reform.
- **Baseline January / July IDs:** 1, 2, 3.1, 3.2, Cup / 1, 2, 3.1, 3.2, Cup.
- **League format and exchanges:** 16 top; higher ladder 5v6 plus next rounds; second-tier retention against regional runner-up tie winner; regional missing fourth tier.
- **National cup: NOR.Cup:** NM transitioned to split-year cup: ordinary autumn rounds into May final; January 2026 may contain an ongoing 2026 edition, NM 2027 district qualifications Jan–June 2026, not same calendar league year.
- **Other competitions and status:** Mesterfinalen historic/inactive; district cup qualifying now substantive.
- **Evidence / starting points:** [league evidence 1](https://www.fotball.no/tema/nff-nyheter/2026/slik-spilles-kvalifiseringskampene/) · [cup/competition lead 1](https://www.fotball.no/kretser/ostfold/2025/ny-ordning-i-nm-alle-kan-vare-med/) · [cup/competition lead 2](https://www.fotball.no/kretser/oslo/konkurranse/artikler/2026/kretsvis-kvalifisering-nm-menn-senior-2027/) · [cup/competition lead 3](https://www.fotball.no/turneringer/nm-menn/2026/slik-spilles-nm-menn-2026/).

### POL — Poland
- **Pyramid / season:** Ekstraklasa > I liga > II liga > III liga (4) > IV liga regional. winter.
- **Baseline January / July IDs:** 1, 2, 3~, 4.1~, 4.2~, 4.3~, 4.4~, Cup / 1, 2, 3, 4.1, 4.2, 4.3, 4.4, Cup.
- **League format and exchanges:** 18 top; region winners and runner-up path to II according to dated PZPN rule, regional assignments and reserve status.
- **National cup: POL.Cup:** Puchar Polski: 2026/27 PZPN season rulebook; regional winners and league entrants, one-leg bracket; verify hosting and entry exemptions.
- **Other competitions and status:** Superpuchar active institutional competition, edition date subject to federation. Former Ekstraklasa Cup inactive.
- **Evidence / starting points:** [league evidence 1](https://pzpn.pl/federacja/aktualnosci/2024-06-13/komunikat-polskiego-zwiazku-pilki-noznej) · [cup/competition lead 1](https://pzpn.pl/public/system/files/site_content/635/7375-Sprawozdanie%20z%20posiedzenia%20Zarz%C4%85du%20V.2026.pdf#page=56) · [cup/competition lead 2](https://pzpn.pl/federacja/dokumenty) · [cup/competition lead 3](https://pzpn.pl/public/system/files/site_content/635/7379-Regulamin%20Pucharu%20Polski%202026-2027.pdf#page=4).

### POR — Portugal
- **Pyramid / season:** Primeira Liga > Liga Portugal 2 > Liga 3 (2) > Campeonato de Portugal regional > districts. winter.
- **Baseline January / July IDs:** 1, 2, 3.a~, 3.b~, Cup / 1, 2, 3.a, 3.b, Cup.
- **League format and exchanges:** 18 top; 3rd faces 16th two legs; Liga 3 group-to-promotion stages; B-team ceiling and region moves.
- **National cup: POR.Cup:** Taça de Portugal: tier-based admission/draw; lower host, top entrants R64 and later two-leg semifinal model; confirm latest regulations.
- **Other competitions and status:** Taça da Liga active 8-team in 2026/27, expanded to all pro clubs approved for following season; Supertaça from FPF regulation. 
- **Evidence / starting points:** [league evidence 1](https://www.ligaportugal.pt/news/27762/emparelhamento-dos-playoffs-definido) · [cup/competition lead 1](https://www.ligaportugal.pt/news/27935/definidos-os-quartos-de-final-da-allianz-cup-20262027) · [cup/competition lead 2](https://www.ligaportugal.pt/opiniao/1185/allianz-cup%3A-20-anos-de-historias-que-ficam-connosco) · [cup/competition lead 3](https://www.ligaportugal.pt/opiniao/1164/20-anos-e-um-novo-ciclo-para-todos).

### ROU — Romania
- **Pyramid / season:** Liga I > Liga II > Liga III (8 series) > county Liga IV etc.. winter.
- **Baseline January / July IDs:** 1, 2~, Cup / 1, 2, Cup.
- **League format and exchanges:** 16, 6/10 split half carry; lower survival tie, UEFA playoff after cup context; 86/88 eligible third-tier pools projected, no real tables.
- **National cup: ROU.Cup:** Cupa României: county regional qualification, national KO/playoff, 24-team phase with 4 groups of six playing three games, top 2 each to QF; verify pot/ranking regulations.
- **Other competitions and status:** Supercupa active July; old Cupa Ligii inactive; county cups feed national phase.
- **Evidence / starting points:** [league evidence 1](https://www.frf.ro/competitii/competitii-masculin/liga-2-casa-pariurilor/marti-22-iulie-va-avea-loc-tragerea-la-sorti-a-programului-pentru-sezonul-regular-din-liga-2-casa-pariurilor-editia-2025-2026/) · [cup/competition lead 1](https://www.frf.ro/competitii/competitii-masculin/miercuri-17-iunie-tragerea-la-sorti-a-fazei-regionale-a-cupei-romaniei-betano-2026-2027/) · [cup/competition lead 2](https://cuparomaniei.frf.ro/stiri/ziua-1-in-faza-grupelor-5-meciuri-17-goluri-rezultatele-marcatorii-si-clasamentele-acum/) · [cup/competition lead 3](https://cuparomaniei.frf.ro/stiri/s-au-tras-la-sorti-grupele-cupei-romaniei-betano-editia-2026-2027/).

### RUS — Russia
- **Pyramid / season:** Premier League > First League > Second League A/B > Third Division regional. winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 16 top; two direct + two contested survival subject to licences; missing lower tiers need authentic pool; UEFA suspension separate.
- **National cup: RUS.Cup:** RUS.Cup implemented 1.4.1: 16 RPL, 4 double groups; 3/2/1/0 scoring, loser transfer, regional path and grand final; don't redo, fill missing earlier regional evidence.
- **Other competitions and status:** Russian Supercup missing, regulation adopted Dec 2025; UEFA suspended, domestic competition remains active.
- **Evidence / starting points:** [league evidence 1](https://www.rfs.ru/subject/1/documents/preview?documentId=1868#page=18) · [cup/competition lead 1](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=7) · [cup/competition lead 2](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=6) · [cup/competition lead 3](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=1).

### SCO — Scotland
- **Pyramid / season:** Premiership > Championship > League One > League Two > Highland/Lowland (East/West from 2026/27) > regional. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4, 5.highland~, 5.lowland~, Cup, LeagueCup / 1, 2, 3, 4, 5.highland, 5.lowland-east, 5.lowland-west, Cup, LeagueCup.
- **League format and exchanges:** 12, 33+5 split; promotion/playoffs, Club 42 and regional winners conditional; retain geography and licensing.
- **National cup: SCO.Cup:** Scottish Cup, national regional qualification with top entry R32, neutral semis; no assumed replay; existing Premier Sports Cup eight groups of five and five byes.
- **Other competitions and status:** KDM Evolution Trophy/Challenge Cup active and absent, plus Highland/Lowland regional cups later. No regular national supercup.
- **Evidence / starting points:** [league evidence 1](https://spfl.co.uk/admin/filemanager/images/shares/pdfs/SPFL%20Rules%20and%20Regulations%2026-Jul-23%20%28MASTER%20COPY%29%20%282%29.pdf#page=32) · [cup/competition lead 1](https://spfl.co.uk/pages/challenge-cup-format) · [cup/competition lead 2](https://spfl.co.uk/news/kdm-evolution-trophy-202627) · [cup/competition lead 3](https://spfl.co.uk/news/kdm-evolution-trophy-fixtures).

### SMR — San Marino
- **Pyramid / season:** Campionato Sammarinese (single division only). winter.
- **Baseline January / July IDs:** 1, Cup / 1, Cup.
- **League format and exchanges:** 16 in model; regular champion, postseason placement bracket for other awards; academy eligibility separate; no relegation tier.
- **National cup: SMR.Cup:** Coppa Titano: federation knockout and multi-leg evidence; current regulation/round legs, Academy eligibility check.
- **Other competitions and status:** Supercoppa active federation rule, single match champion vs cup winner subject to double exception.
- **Evidence / starting points:** [league evidence 1](https://www.fsgc.sm/en/single-news/campionato-domani-le-finali-dei-playoff/2208) · [cup/competition lead 1](https://www.fsgc.sm/it/notizia/coppa-titano-domagnano-tre-fiori-in-three-acts-tomorrow-the-first-three-semi-finalists/2527) · [cup/competition lead 2](https://www.fsgc.sm/cdn/documents/regolamento-organico/377.pdf?v=1749473945#page=18) · [cup/competition lead 3](https://www.fsgc.sm/en/history).

### SRB — Serbia
- **Pyramid / season:** SuperLiga > Prva Liga > Srpska Liga regions > zones. winter.
- **Baseline January / July IDs:** 1, 2~, Cup / 1, 2, Cup.
- **League format and exchanges:** 16→14→12; 6/8 then 33 main games, European and survival bracket; tier2 contracts to 14 from 2028/29; verify lower feeders.
- **National cup: SRB.Cup:** Kup Srbije: draw and current competition page; tier/qualifier entry and single/two-leg changes check season proclamation.
- **Other competitions and status:** No current supercup/league cup established; regional cups only verified.
- **Evidence / starting points:** [league evidence 1](https://fss.rs/wp-content/uploads/2026/11/propozicije-prva-liga-26-27.pdf) · [cup/competition lead 1](https://fss.rs/wp-content/uploads/2026/11/propozicije-futsal-kup-26-27.pdf#page=1) · [cup/competition lead 2](https://fss.rs/takmicenje/mozzart-bet-kup-srbije-26-27/?script=lat) · [cup/competition lead 3](https://fss.rs/vesti/kup/?script=lat).

### SUI — Switzerland
- **Pyramid / season:** Super League > Challenge League > Promotion League > 1. Liga groups > interregional 2. Liga etc.. winter.
- **Baseline January / July IDs:** 1, 2, 3, 4.1~, 4.2~, 4.3~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 split after 33, 6/6 five more, 11th vs tier2 runner-up both legs; LIE cross-border affiliation and SFL licences.
- **National cup: SUI.Cup:** Swiss Cup: 64 national field, six single elimination rounds, amateur/regional qualifiers, exclude LIE clubs from Swiss cup per annual eligibility.
- **Other competitions and status:** Swiss Super Cup and League Cup historic inactive; lower regional cups as qualification.
- **Evidence / starting points:** [league evidence 1](https://sfl.ch/de/articles/dcl-klub-spielt-im-hinspiel-der-barrage-zu-hause) · [cup/competition lead 1](https://www.football.ch/en/schweizer-cup/spieldaten-modus.aspx) · [cup/competition lead 2](https://org.football.ch/portaldata/28/Resources/dokumente/de/03_schweizer_cup/3.2_Schweizer_Cup_Informationen_Weisungen_2025-26_DE.pdf?v=1780957089#page=4) · [cup/competition lead 3](https://org.football.ch/PortalData/28/Resources/offizielle_mitteilungen/2024/Schweizer_Cup_D_2024_markup.pdf#page=3).

### SVK — Slovakia
- **Pyramid / season:** Niké Liga > 2. Liga > 3. Liga conference groups > regional. winter.
- **Baseline January / July IDs:** 1, 2~, 3.stred~, 3.vychod~, 3.zapad~, Cup / 1, 2, Cup.
- **League format and exchanges:** 12 with 6/6 split; champion up, runner-up vs penultimate; conditional European knockout if cup passes down.
- **National cup: SVK.Cup:** Slovnaft Cup: 307 entrants announced 2026/27, multi-tier qualifying and draw; field expansion and byes, tie/hosting per handbook.
- **Other competitions and status:** Slovak Super Cup historic, Czech–Slovak Super Cup cross-border lead; no future default.
- **Evidence / starting points:** [league evidence 1](https://futbalsfz.sk/monacobet-liga-rastie-navstevnost-pred-televiznymi-obrazovkami-vyse-miliona-divakov/) · [cup/competition lead 1](https://futbalsfz.sk/slovnaft-cup-na-starte-pohara-rekordnych-307-klubov/) · [cup/competition lead 2](https://futbalsfz.sk/fortuna-sa-stala-oficialnym-stavkovym-partnerom-slovnaft-cupu/) · [cup/competition lead 3](https://futbalsfz.sk/slovnaft-cup-pozname-stvrtfinalove-dvojice-dohravka-pohronia-so-slovanom-ma-novy-termin/).

### SVN — Slovenia
- **Pyramid / season:** 1. SNL > 2. SNL > 3. SNL East/West > regional. winter.
- **Baseline January / July IDs:** 1, 2~, 3.vzhod~, 3.zahod~, Cup / 1, 2, 3.vzhod, 3.zahod, Cup.
- **League format and exchanges:** 10 top; ninth faces second-tier challenger two legs; separate regional winners and geography-dependent relegations.
- **National cup: SVN.Cup:** Pokal Pivovarna Union: 181 clubs 2026/27 (regional start), verify national round entry and draw.
- **Other competitions and status:** Superpokal discontinued lead (last 2015).
- **Evidence / starting points:** [league evidence 1](https://www.nzs.si/Doc/Info/2024/31-24_Spremembe%20in%20dopolnitve%20Sklepov%20za%20tekmovanja%20v%20organizaciji%20NZS%20v%20%C4%8Dlanski%20kategoriji.pdf#page=1) · [cup/competition lead 1](https://www.nzs.si/podrocja/novinarji/novice/181-klubov-v-boj-za-pokal-pivovarna-union-412248) · [cup/competition lead 2](https://www.nzs.si/klubi/moski/1-skl/klubi/sd-dob/vsebina) · [cup/competition lead 3](https://www.nzs.si/klubi/moski/pokal-pivovarna-union/vsebine?type=news).

### SWE — Sweden
- **Pyramid / season:** Allsvenskan > Superettan > Ettan Norra/Södra > Division 2 regional > Division 3 etc.. summer leagues; winter cup.
- **Baseline January / July IDs:** 1, 2, 3.norra, 3.sodra, Cup / 1, 2, 3.norra, 3.sodra, Cup.
- **League format and exchanges:** 16 top 30 games; 2 direct exchanges with Superettan, playoffs; annual promotion revision for ranks 3/4; check 2026/27 vs later from SvFF.
- **National cup: SWE.Cup:** Svenska Cupen: 64 district teams + 32 top-two clubs; 32 qualify to groups, 8 groups of 4, 8 winners in knockout. See detailed contract.
- **Other competitions and status:** Supercup discontinued in 2016; no annual reactivation. District cups provide entry.
- **Evidence / starting points:** [league evidence 1](https://www.svenskfotboll.se/serier-cuper/kvalspel/kval/) · [cup/competition lead 1](https://www.svenskfotboll.se/serier-cuper/svenska-cupen/tavlingsinformation/?cmpscreen=) · [cup/competition lead 2](https://www.svenskfotboll.se/serier-cuper/svenska-cupen/speldatum/) · [cup/competition lead 3](https://www.svenskfotboll.se/nyheter/cuper/2026/11/gruppspelet-lottas/).

### TUR — Türkiye
- **Pyramid / season:** Süper Lig > TFF 1. Lig > TFF 2. Lig groups > TFF 3. Lig groups > BAL. winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 18 top; TFF 1. Lig playoff ladder: third awaits final, fourth/fifth host eliminators, semifinal two legs; regional feeders missing.
- **National cup: TUR.Cup:** Türkiye Kupası: 2025/26 group phase, TFF decided return to knockout from 2026/27; amended Aug regulation; never reuse old group format across edition.
- **Other competitions and status:** Süper Kupa four-team new format, dated draw/venue. Older Spor Toto Cup etc archive only.
- **Evidence / starting points:** [league evidence 1](https://www.tff.org/Resources/TFF/Documents/STATULER/2026-2027/2026-2027-sezonu-tff-1-lig-musabakalari-statusu.pdf#page=2) · [cup/competition lead 1](https://www.tff.org/default.aspx?ftxtID=51078&pageID=687) · [cup/competition lead 2](https://www.tff.org/default.aspx?ftxtID=51214&pageID=687) · [cup/competition lead 3](https://www.tff.org/Resources/TFF/Documents/STATULER/2025-2026/Turkiye-Kupasi-Musabakalari-Statusu.pdf#page=4).

### UKR — Ukraine
- **Pyramid / season:** UPL > First League > Second League > amateur Championship. winter.
- **Baseline January / July IDs:** 1, 2, Cup / 1, 2, Cup.
- **League format and exchanges:** 16 top; survival ties two legs; real wartime withdrawals, ground restrictions and eligibility expressly sourced.
- **National cup: UKR.Cup:** Kubok Ukrainy 2026/27: 68 entrants 67 one-leg ties in seven rounds, blind draws, straight penalties except final; official page final calendar typo must reconcile.
- **Other competitions and status:** Super Cup regulation exists but staged editions paused since wartime (no confirmed 2026 match); amateur cup eligible feeder verify.
- **Evidence / starting points:** [league evidence 1](https://www.pfl.ua/upload/docs/2025/688358c6efa21_Reglament_2025-26.pdf#page=34) · [cup/competition lead 1](https://kubok.uaf.ua/pages/format) · [cup/competition lead 2](https://uaf.ua/news/rezultaty-zerebkuvannia-14-finalu-beton-kubka-ukrayiny-20262027) · [cup/competition lead 3](https://uaf.ua/files/biblioteka/ndocs_1049.pdf#page=140).

### WAL — Wales
- **Pyramid / season:** Cymru Premier > Cymru North/South > Ardal four regions > area leagues. winter.
- **Baseline January / July IDs:** 1, 2.cymru-north~, 2.cymru-south~, Cup / 1, 2.cymru-north, 2.cymru-south, Cup.
- **League format and exchanges:** 12→16 top, 6/4/6; 35/33/35 games and access playoff; region 2 champs + playoff challengers subject to licences, new field only when funded.
- **National cup: WAL.Cup:** Welsh Cup: association qualifying/conference rounds, actual eligibility of cross-border clubs; preserve FAW vs ENG league paths.
- **Other competitions and status:** Nathaniel MG Cup and Welsh Blood Service League Cup removed from 2026/27 calendar; historical 2025/26 still possible, no rollover. FAW Premier Cup historical.
- **Evidence / starting points:** [league evidence 1](https://faw.cymru/cymru-leagues/news/jd-cymru-premier-promotion-and-relegation-system-confirmed-for-2025-26-season/) · [cup/competition lead 1](https://faw.cymru/cymru-leagues/news/statement-nathaniel-mg-cup-and-welsh-blood-service-league-cup/) · [cup/competition lead 2](https://faw.cymru/cymru-leagues/news/category/cups/welsh-blood-service-league-cup/) · [cup/competition lead 3](https://faw.cymru/cymru-leagues/news/category/cups/nathaniel-mg-cup/).

## 5. Priority rule contracts (19)

These are research contracts, not production configurations. Facts and precise calendars require dated source check. Null fields and explicitly identified blockers must be closed or surfaced as a projection/unknown. Keep prior rule versions and legacy save behaviour.

### SWE.Cup — 2026/27 (P0)
- **Entrants:** total: 96; district: 64; topTwo: 32.
- **Phase graph:**
  - Q1: teams = 64; mode = geographic knockout; legs = 1; advancers = 32; window = 2–11 June 2026.
  - Q2: teams = 64; mode = north/south 16 district v 16 pro in each section; district hosts; legs = 1; advancers = 32; window = 18–20 and 25–27 August 2026.
  - groups: teams = 32; groups = 8; groupSize = 4; matchesPerTeam = 3; draw = 16 highest ranked assigned, other 16 free draw; seeded home schedule per regulations; advancers = 8; window = 21/28 February and 7 March 2027; ranking = points, GD, GF, H2H points, H2H GD, H2H GF, lowest disciplinary score, highest pre-cup rank.
  - QF: teams = 8; legs = 1; draw = four best group winners host remaining four, drawn; window = 14 March 2027.
  - SF: teams = 4; legs = 1; draw = free draw; window = 21 March 2027.
  - final: teams = 2; legs = 1; draw = home designated by free draw; window = 6 May 2027.
- **Access:** national cup winner via UEFA access list, eligible/licensed only.
- **Open fields:** full season entry list and before-anchor dates; cup round extra-time and hosting exceptions per final approved rule; player/staff discipline data if needed.
- **Acceptance check:** 96 unique entrants; 32→32→8; 48 group games, 7 knockout after groups; 119 matches including Q1/Q2; no unknown June results imported on July anchor; QF home seeds rank group winners.
- **Sources:** [1: Information om Svenska Cupen - Svensk fotboll](https://www.svenskfotboll.se/serier-cuper/svenska-cupen/tavlingsinformation/?cmpscreen=) · [2: Speldatum - Svensk fotboll](https://www.svenskfotboll.se/serier-cuper/svenska-cupen/speldatum/) · [3: Gruppspelet lottat - Svensk fotboll](https://www.svenskfotboll.se/nyheter/cuper/2026/11/gruppspelet-lottas/) · [4: Förslag](https://www.svenskfotboll.se/49785f/globalassets/svff/dokumentdokumentblock/tavling/tavlingsforeskrifter/2026/foreskrifter-svenska-cupen-2026-2027.pdf#page=1) · [5: ÖREBRO LÄNS FOTBOLLFÖRBUND](https://www.svenskfotboll.se/48f8d2/globalassets/distrikt/orebro-lan/dokument/christian/dokumentbank-tavling/tavlingsforeskrifter/tavlingsforeskrifter-kvalet-till-sv-cupen-2026.pdf#page=1) · [6: Förslag](https://www.svenskfotboll.se/4965ad/globalassets/distrikt/varmland/dokument/tavling/tavlingsforeskrifter/2026/svenska-cupen-2026-2027---foreskrifter.pdf#page=4) · [7: FTB 2026/2027](https://www.svenskfotboll.se/4a741a/globalassets/svff/dokumentdokumentblock/tavling/tavlingsforeskrifter/2026/ftb-2026-2027-v1-20260622.pdf#page=15) · [8: # Omg. 1 (Gruppspel)](https://www.svenskfotboll.se/4ad641/globalassets/svff/dokumentdokumentblock/tavling/tavlingsforeskrifter/2026/foreskrifter-for-futsal-herrar-2025-2026---rev.-251128.pdf#page=3).

### NOR.Cup — NM 2026 transition / NM 2027 onward (P0)
- **Entrants:** ordinaryRound1: 128; qualifying: district qualification plus automatic quota from leagues; quota by region and annual federation declaration.
- **Phase graph:**
  - district: mode = district qualifiers, January–May then regional playoff around June.
  - round1: teams = 128; legs = 1; window = 22–23 August 2026 (NM 2027; some exceptions); 64 pairings announced June 11; draw = NFF geography and recent meeting avoidance.
  - main: mode = single-elimination through May 2027 final; exact round calendar sourced separately.
- **Access:** winner to following UEFA access cycle according to UEFA/NFF declaration.
- **Open fields:** two contemporaneous cup editions may overlap; import both edition IDs as known at Jan and July; exact 2026 edition results and bracket; regional auto-entry quotas and final tie rules.
- **Acceptance check:** July 2026 has published R1 pairings for NM 2027 only; Jan 2026 does not see June draw; season ID distinct from summer league; no duplicate cup champions.
- **Sources:** [1: Ny ordning i NM-alle kan være med! - Norges Fotballforbund](https://www.fotball.no/kretser/ostfold/2025/ny-ordning-i-nm-alle-kan-vare-med/) · [2: Kretsvis kvalifisering til NM Menn 2027 - Norges Fotballforbund](https://www.fotball.no/kretser/oslo/konkurranse/artikler/2026/kretsvis-kvalifisering-nm-menn-senior-2027/) · [3: Slik spilles NM 2026 - Norges Fotballforbund](https://www.fotball.no/turneringer/nm-menn/2026/slik-spilles-nm-menn-2026/) · [4: NM menn: Slik spilles 1. runde - Norges Fotballforbund](https://www.fotball.no/turneringer/nm-menn/2027/nm-menn-slik-spilles-1.-runde) · [5: gjelder også personer som arbeider for klubben i forbindelse med avvikling ](https://www.fotball.no/globalassets/regler-og-retningslinjer/turneringsbestemmelser/turneringsbestemmelser-nmm-2026.pdf#page=4).

### ROU.Cup — 2026/27 (P0)
- **Entrants:** regional: 42; regions: 7; regionGroups: 2; groupSize: 3; nationalGroups: 24; topFlightDirect: 8; playoffWinners: 16.
- **Phase graph:**
  - regional: mode = 14 three-team pools; winner of each meets paired region winner; seven regional places; window = 8/11/15 July groups, 18 July final.
  - national: mode = three early rounds plus playoff; 16 survivors; window = 29 July, 5/12/19 August.
  - groups: teams = 24; groups = 4; groupSize = 6; matchesPerTeam = 3; draw = pot-based subset, not full group RR; advancers = 8; window = 2 September, 28 October, 2 December.
  - QF: teams = 8; window = 3 March 2027.
  - SF: teams = 4; window = 21 April.
  - final: teams = 2; window = 12 May.
- **Access:** national cup route.
- **Open fields:** official exact seed pot pairing, home assignment, complete tie ranking and match resolution; FRF 2022 removed away goals in direct comparisons; 2025/26 actual regional/league-phase results and bracket to Jan cutoff.
- **Acceptance check:** 24 group entrants, 36 group fixtures not 60; 8 qualifiers; no same association group duplicates; no future winners inferred.
- **Sources:** [1: Miercuri, 17 iunie: tragerea la sorți a fazei regionale a Cupei României Be](https://www.frf.ro/competitii/competitii-masculin/miercuri-17-iunie-tragerea-la-sorti-a-fazei-regionale-a-cupei-romaniei-betano-2026-2027/) · [2: Rezultatele, marcatorii și clasamentele după prima etapă din faza grupelor ](https://cuparomaniei.frf.ro/stiri/ziua-1-in-faza-grupelor-5-meciuri-17-goluri-rezultatele-marcatorii-si-clasamentele-acum/) · [3: S-au tras la sorți grupele Cupei României Betano, ediția 2026-2027 | CUPA R](https://cuparomaniei.frf.ro/stiri/s-au-tras-la-sorti-grupele-cupei-romaniei-betano-editia-2026-2027/) · [4: Precizări referitoare la criteriile de departajare în grupele Cupei Românie](https://www.frf.ro/recomandate/precizari-referitoare-la-criteriile-de-departajare-in-grupele-cupei-romaniei-betano/) · [5: CUPA ROMÂNIEI BETANO | Tabloul sferturilor de finală, calendar și clasament](https://www.frf.ro/competitii/competitii-masculin/cupa-romaniei-betano-cfr-u-hermannstadt-si-arges-merg-mai-departe-in-sferturile-competitiei/) · [6: Programul meciurilor din prima etapă a grupelor: toate meciurile vor fi la ](https://cuparomaniei.frf.ro/stiri/programul-meciurilor-din-prima-etapa-a-grupelor-toate-meciurile-vor-fi-la-tv-sau-pe-frf-tv/).

### GRE.Cup — 2025/26 and 2026/27 (P0)
- **Entrants:** total: unresolved; leaguePhase: unresolved; qualification: EPO season-specific top divisions and preliminary qualification.
- **Phase graph:**
  - qualifying: mode = season proclamation.
  - league: mode = single shared league-phase table, pot-defined opponents not full round robin; advancers = 12.
  - playoff: teams = 8; entryRanks = 5, 6, 7, 8, 9, 10, 11, 12; advancers = 4; window = 22–23 December 2026.
  - QF: teams = 8; entry = top four plus playoff winners.
  - SF: teams = 4.
  - final: teams = 2; window = May 2027.
- **Access:** national cup route.
- **Open fields:** EPO field size and precise pot constraints for both editions, match count and tie order; do not use third-party reported field without proclamation; knockout hosting/legs and exact dates.
- **Acceptance check:** rank 1–4 advance to QF, ranks 5–12 playoff, others out, no synthetic round-robin; 2025/26 and 2026/27 separately.
- **Sources:** [1: H Προκήρυξη του Superbet Κυπέλλου Ελλάδας 2026-27 | ΕΠΟ - Ελληνική Ομοσπονδ](https://www.epo.gr/el/arthra/h-prokiryxi-toy-superbet-kypelloy-elladas-2026-27) · [2: Superbet Κύπελλο Ελλάδας | ΕΠΟ - Ελληνική Ομοσπονδία Ποδοσφαίρου](https://www.epo.gr/el/superbet-kypello-elladas) · [3: Superbet Greek Cup | ΕΠΟ - Ελληνική Ομοσπονδία Ποδοσφαίρου](https://www.epo.gr/en/superbet-greek-cup) · [4: Η αγωνιστική ανάπτυξη του Superbet Κυπέλλου Ελλάδας | ΕΠΟ - Ελληνική Ομοσπο](https://www.epo.gr/en/node/33423) · [5: Superbet Κύπελλο Ελλάδας: διαρκής αναβάθμιση με νέο αέρα και αλλαγές | ΕΠΟ ](https://www.epo.gr/en/node/33281) · [6: CHAPTER 5 — COMPETITION LANDSCAPE](https://hns.family/files/documents/32320/UEFA-european-club-talent-and-competition-landscape-2025.pdf#page=64) · [7: Greek Cup: League Phase schedule released - Neos Kosmos](https://neoskosmos.com/en/2026/08/26/sport/greek-cup-league-phase-schedule-released/) · [8: Greece Invented Its Own "Champions League"](https://sportaran.com/en/post/v-grecii-pridumali-svoyu-ligu-chempionov/) · [9: Olympiacos Stay Perfect in Greek Cup League Phase: Full Standings - Yahoo S](https://sports.yahoo.com/articles/olympiacos-stay-perfect-greek-cup-231350057.html).

### TUR.Cup — 2025/26 (groups) and 2026/27 (knockout) (P0)
- **Entrants:** total: unresolved.
- **Phase graph:**
  - 2025/26: mode = qualifiers→group phase→knockout; specific field and 90-minute tiebreak rules from 2025/26 statute.
  - 2026/27: mode = 5 preliminary knockout rounds→R16→QF→SF(two legs)→final; legsExceptSemifinal = 1; calendarWeeks = 10.
- **Access:** national cup route.
- **Open fields:** August 26 amendments and exact entry tiers, pot/exemption rules; Jan 2026 group records; no amendment assumed at July anchor.
- **Acceptance check:** match counts and separate edition phase graphs; two semifinal legs in 2026/27, no stale groups; preserve actual 2025/26 fixtures.
- **Sources:** [1: 2026-2027 Sezonu Türkiye Kupası Müsabakaları Statüsü Yayınlandı - Duyuru ve](https://www.tff.org/default.aspx?ftxtID=51078&pageID=687) · [2: 2026-2027 Sezonu Türkiye Kupası Müsabakaları Statüsü'nde Değişiklik - Duyur](https://www.tff.org/default.aspx?ftxtID=51214&pageID=687) · [3: 2025 – 2026 SEZONU](https://www.tff.org/Resources/TFF/Documents/STATULER/2025-2026/Turkiye-Kupasi-Musabakalari-Statusu.pdf#page=4) · [4: Türkiye Kupası Yeni Sezondan İtibaren Eleme Usulüne Göre Oynanacak - Duyuru](https://www.tff.org/default.aspx?ftxtID=49872&pageID=687) · [5: Türkiye Kupası'nın Değerinin Artırılması Amacıyla Formatı Değiştirildi - Du](https://www.tff.org/default.aspx?ftxtID=43114&pageID=687).

### GER.Cup — 2025/26 and 2026/27 (P0)
- **Entrants:** total: 64; priorBundesliga: 18; prior2Bundesliga: 18; prior3LigaTop: 4; stateWinners: 21; extraStateSlots: 3.
- **Phase graph:**
  - first: teams = 64; draw = 2 pots; lower category hosts; source exact annual procedure.
  - main: mode = six single-leg rounds incl final.
- **Access:** national cup route; state cups only feed Pokal.
- **Open fields:** 21 winners and three extra slots per official regional declaration; disqualification and double qualification replacement; particular state cup competitions and full eligibility; no placeholders.
- **Acceptance check:** exact 64 sides not 40; 63 fixtures, distinct first-team clubs; reserve exclusion; actual regional winners or unresolved slots.
- **Sources:** [1: DFB-Pokal](https://www.dfb.de/maenner/wettbewerbe/dfb-pokal/modus) · [2: Men's German football cup DFB-Pokal](https://www.dfb.de/en/men/mens-dfb-pokal) · [3: FAQ: Hier wird die erste DFB-Pokalrunde live gezeigt](https://www.dfb.de/news/faq-hier-wird-die-erste-dfb-pokalrunde-live-gezeigt/).

### CRO.Cup — 2026/27 (P0)
- **Entrants:** total: 48; coefficientSeeds: 16; countyWinners: 21; countyRunnersUp: 11.
- **Phase graph:**
  - preliminary: teams = 32; advancers = 16; legs = 1.
  - R32: teams = 32; entry = 16 prelim winners + 16 five-year cup-performance seeds; legs = 1.
  - later: mode = single-leg knockout.
- **Access:** national cup route.
- **Open fields:** county competition fields and official 5-year coefficient ranking; exact seed/hosting rounds; source published after July anchor.
- **Acceptance check:** 48 unique clubs; 47 matches; 16 seeded exclusions from preliminary, no assumed clubs.
- **Sources:** [1: Izvršni odbor Hrvatskog nogometnog saveza je temeljem članka 43. i članka 4](https://www.hns.family/files/documents/33166/Propozicije%20natjecanja%20SuperSport%20HNK.pdf#page=1) · [2: Izvršni odbor Skupštine Hrvatskog nogometnog saveza (u daljnjem tekstu: IO ](https://hns.family/files/documents/31464/Propozicije%20natjecanja%20Superkupa.pdf#page=1) · [3: Propozicije natjecanja HNS-a](https://hns.family/dokumenti/propozicije-natjecanja-hns-a/).

### UKR.Cup — 2026/27 (P0)
- **Entrants:** total: 68.
- **Phase graph:**
  - qualifying: matches = 9.
  - R64: matches = 28.
  - R32: matches = 16.
  - R16: matches = 8.
  - QF: matches = 4.
  - SF: matches = 2.
  - final: matches = 1.
- **Access:** national cup route.
- **Open fields:** Official format page claims 68 entrants/67 matches, but its listed round counts add to 68; reconcile first-round/byes before enabling runtime rules.; official page has inconsistent printed final year; obtain actual calendar before import; final extra-time and withdrawals; exact round entry and eligible amateur slots.
- **Acceptance check:** single-elimination invariant 68−1=67; reject inconsistent source arithmetic; accept only reconciled round counts; do not invent missing match.
- **Sources:** [1: Формат Кубка України з футболу – Дати, Основні моменти та Сітка](https://kubok.uaf.ua/pages/format) · [2: Результати жеребкування 1/4 фіналу Beton Кубка України-2026/2027 | UAF](https://uaf.ua/news/rezultaty-zerebkuvannia-14-finalu-beton-kubka-ukrayiny-20262027) · [3: «ЗАТВЕРДЖЕНО»](https://uaf.ua/files/biblioteka/ndocs_1049.pdf#page=140).

### LIE.Cup — 2026/27 (P0)
- **Entrants:** total: 18; eligibility: registered LFV teams including reserves; do not use Swiss tier cutoff.
- **Phase graph:**
  - prelim: window = 7–9 August 2026 scheduled.
  - main: mode = knockout, exact byes and hosting as LFV rules.
- **Access:** only Liechtenstein association cup route; Swiss league affiliation not Swiss UEFA route.
- **Open fields:** dated 18-team declaration timing relative to July; eligibility for reserve winner/cup successor; complete club/team identities incl lower Swiss tiers; edition-specific pairings and result cutoff.
- **Acceptance check:** separate team IDs for reserves; LFV affiliation not SUI; no domestic league; no cross-association duplicate UEFA entry.
- **Sources:** [1: LFV 2026/27 cup plan, 18 entries](https://www.lfv.li/nationale-wettbewerbe/interum-fl-cup/spielplan-2026/2027) · [2: News | LFV](https://www.lfv.li/news?cHash=274d6b8fe82f74c19730435876a522b6&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=2753) · [3: News | LFV](https://www.lfv.li/news?cHash=8dad40f5b8075b225b89300ef2c12a52&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=2745) · [4: Liechtensteiner Cup (FL-Cup)](https://www.lfv.li/fileadmin/user_upload/Dateien/Aktiv-Cup/Reglement/LFV-Cupreglement-2018.pdf#page=1) · [5: Developing football in Liechtenstein | UEFA.com](https://www.uefa.com/nationalassociations/LIE/) · [6: Liechtenstein Football Cup](https://en.wikipedia.org/wiki/Liechtenstein_Football_Cup) · [7: Aleksander Čeferin encouraged by Liechtenstein’s progress | UEFA.com](https://www.uefa.com/news-media/news/0259-0f8e74945960-7edf4396fa26-1000%E2%80%93aleksander-ceferin-encouraged-by-liechtenstein-s-progress/).

### ENG.EFLTrophy — 2026/27 (P1)
- **Entrants:** total: 64; leagueOne: 24; leagueTwo: 24; invitedAcademies: 16.
- **Phase graph:**
  - groups: groups = 16; groupSize = 4; regions = 2; regionGroups = 8; matchesPerTeam = 3; draw = three EFL clubs plus one invited academy; academy away in all group games except authorised change; advancers = 32; window = September–November 2026; points = verify current edition; 3 regulation win, 2 shootout win, 1 shootout loss, 0 regulation loss per previous rules.
  - R32: teams = 32; window = week 7 December.
  - R16: teams = 16; window = week 11 January 2027.
  - QF: teams = 8; window = week 15 February.
  - SF: teams = 4; window = week 8 March.
  - final: teams = 2; window = 11 April 2027.
- **Access:** none to UEFA.
- **Open fields:** current rulebook ordered tiebreakers, round-specific direct kicks/ET, seeds and home draw; 2025/26 historical opening group fixtures and 2026/27 published June 25 draw; identities must match distinct U21 teams.
- **Acceptance check:** 64 unique entrants, 96 group fixtures +31 knockout=127; group shootout points exactly, no club parent score crossover.
- **Sources:** [1: EFL 2026/27 Trophy draw, entrants and rounds](https://www.efl.com/news/2026/june/25/efl-trophy-group-stage-draw-confirmed/) · [2: Homepage - The English Football League](https://www.efl.com/documents/efl-trophy-rules/) · [3: Play-Off Final date Championship. League One, League Two, Carabao Cup Final](https://www.efl.com/competitions/key-dates/) · [4: EFL Trophy Rules - The English Football League](https://www.efl.com/document/trophy-rules/) · [5: SECTION EIGHT | BRISTOL STREET MOTORS TROPHY RULES](https://www.efl.com/documents/efl-handbook.pdf#page=334) · [6: Jersey Mike's Trophy: Round of 32 ball numbers - The English Football Leagu](https://www.efl.com/news/2026/november/19/jersey-mike-s-trophy--round-of-32-draw/).

### ENG.NationalLeagueCup — 2026/27 (P1)
- **Entrants:** total: 32; nationalLeague: 16; PL2: 16.
- **Phase graph:**
  - groups: groups = 4; groupSize = 8; groupComposition = 4 senior NL and 4 PL2; matchesPerTeam = 4; draw = only cross-category games, all at NL grounds; advancers = 8; window = Aug–Nov 2026.
  - QF: teams = 8; window = 19–20 January 2027.
  - SF: teams = 4; window = 9–10 February.
  - final: teams = 2; window = 16–17 March.
- **Access:** none to UEFA.
- **Open fields:** group point system and tiebreaker from rulebook; academy selection priority excludes EFL Trophy, invitations by date; August draw cannot be visible at July start.
- **Acceptance check:** 64 group fixtures, 7 knockout, every group fixture NL vs PL2, never NL vs NL, all group hosts NL; knockout direct penalties.
- **Sources:** [1: National League Cup explained](https://www.premierleague.com/en/news/4438291/national-league-cup-format-explained) · [2: Draw made for 2026/27 National League Cup group stages](https://www.premierleague.com/en/news/4685073/draw-made-for-202627-national-league-cup-group-stages) · [3: National League Cup explained](https://www.premierleague.com/ar/news/4438291).

### SCO.ChallengeCup — 2026/27 (P1)
- **Entrants:** leaguePhase: 40; leagueOne: 10; leagueTwo: 10; premiershipB: 10; guestClubs: 10; lateChampionship: 10.
- **Phase graph:**
  - league: pots = 4; matchesPerTeam = 6; draw = two opponents from each of three other pots; B teams away every game; advancers = 22; window = August 11/12 to October 13.
  - R32: teams = 32; entry = 22 league-phase qualifiers plus 10 Championship; 10 Championship plus top six league-phase seeds; window = November 3/4.
  - R16: teams = 16.
  - QF: teams = 8.
  - SF: teams = 4.
  - final: teams = 2; window = March 27/28 or April 3/4 2027.
- **Access:** none to UEFA.
- **Open fields:** exact cutoff of 22 inferred arithmetically from 32 minus ten; confirm official lower rank elimination and tiebreaks; 2025/26 smaller league-phase format distinct; July 16 draw too late for Jul anchor.
- **Acceptance check:** 40×6/2 =120 phase games; 32 round after 10 additions; all B teams away; no fictional guest lists.
- **Sources:** [1: KDM Evolution Trophy 2026/27 | SPFL](https://spfl.co.uk/pages/challenge-cup-format) · [2: KDM Evolution Trophy 2026/27 | SPFL](https://spfl.co.uk/news/kdm-evolution-trophy-202627) · [3: KDM Evolution Trophy fixtures out this week | SPFL](https://spfl.co.uk/news/kdm-evolution-trophy-fixtures).

### NIR.LeagueCup — 2026/27 (P1)
- **Entrants:** total: unresolved; eligibility: NIFL season-specific declaration; transition changes divisions.
- **Phase graph:**
  - main: mode = knockout; verified first round and QF/SF draws, read full rules.
- **Access:** eligible League Cup winner enters European playoff final under NIFL Premiership §7; no automatic UEFA place just for trophy.
- **Open fields:** full entrant field and byes, cup rules and exact dates; exceptions when winner already qualifies/unlicensed or league playoff unavailable.
- **Acceptance check:** winner dependency before Euro-playoff field; winner already qualified excluded; resolve §7 variants; separate Irish Cup access; league table never awards missing cup winner invisibly.
- **Sources:** [1: Rules & Regulations | NI Football League](https://www.nifootballleague.com/rules-regulations/) · [2: BETMCLEAN CUP QUARTER AND SEMI-FINAL DRAWS | NI Foot...](https://www.nifootballleague.com/news/2026/november/betmclean-cup-quarter-and-semi-final-draws/) · [3: ## 19. Team Line Ups](https://www.nifootballleague.com/media/3275/nifl-league-cup-rules-19-20.pdf#page=8) · [4: BETMcLEAN CUP 2026/27 - ROUND ONE DRAW | NI Football...](https://www.nifootballleague.com/news/2026/september/betmclean-cup-202627-round-one-draw/) · [5: BACK FOR THE BOYLE SPORTS PREMIERSHIP! | NI Football...](https://www.nifootballleague.com/news/2026/june/back-for-the-boyle-sports-premiership/) · [6: Microsoft Word - NIFL Premiership Rules & Regulations 2026-27.docx](https://www.nifootballleague.com/media/21845/nifl-premiership-rules-regulations-2026-27.pdf#page=9) · [7: Microsoft Word - NIFL Premiership Rules & Regulations 2026-27.docx](https://www.nifootballleague.com/media/21845/nifl-premiership-rules-regulations-2026-27.pdf#page=10) · [8: Microsoft Word - NIFL Premiership Rules & Regulations 2025-26](https://www.nifootballleague.com/media/18636/nifl-premiership-rules-regulations-2025-26.pdf#page=9).

### POR.LeagueCup — 2026/27, 2027/28 change (P1)
- **Entrants:** total: 8; previousTopTier: 6; previousSecondTier: 2.
- **Phase graph:**
  - QF: teams = 8; legs = 1; window = 27–29 October 2026.
  - SF: teams = 4; legs = 1; window = 5–6 January 2027.
  - final: teams = 2; legs = 1; window = 9 January 2027, Leiria.
- **Access:** none to UEFA.
- **Open fields:** exact replacement eligibility and ties/hosts per competition regulations; 2027/28 announced all professional teams; do not derive future stages until final rule.
- **Acceptance check:** 7 ties; prior season ranks not current, season 2027/28 different field.
- **Sources:** [1: Liga Portugal - Definidos os quartos de final da Allianz CUP 2026/2027](https://www.ligaportugal.pt/news/27935/definidos-os-quartos-de-final-da-allianz-cup-20262027) · [2: Liga Portugal - Allianz CUP: 20 anos de histórias que ficam connosco](https://www.ligaportugal.pt/opiniao/1185/allianz-cup%3A-20-anos-de-historias-que-ficam-connosco) · [3: Liga Portugal - 20 anos e um novo ciclo para todos](https://www.ligaportugal.pt/opiniao/1164/20-anos-e-um-novo-ciclo-para-todos) · [4: Liga Portugal - Leiria volta a receber Final Four da Allianz CUP](https://www.ligaportugal.pt/noticias/28770/leiria-volta-a-receber-final-four-da-allianz-cup) · [5: Liga Portugal - Contas, troféus e VAR](https://www.ligaportugal.pt/opiniao/1095/contas-trofeus-e-var) · [6: Liga Portugal - “Grandes Adeptos” com Reinaldo Teixeira](https://www.ligaportugal.pt/news/28087/%22grandes-adeptos%22-com-reinaldo-teixeira).

### FIN.LeagueCup — 2026 (P1)
- **Entrants:** total: 12.
- **Phase graph:**
  - groups: groups = 2; groupSize = 6; draw = geographic, top 3 by prior Veikkausliiga rank in each group get 3 home games; promoted ranked last; matchesPerTeam = 5; advancers = 4; window = 16 January–22 February 2026.
  - SF: teams = 4; window = March.
  - final: teams = 2; window = March.
- **Access:** none to UEFA.
- **Open fields:** official current tiebreaks and exact SF hosting; draw in Dec 2025 available at January, July may be archive-only from already completed result.
- **Acceptance check:** 30 group matches, 3 KO; no January re-generation if group pairings published; no second 2026 competition from July start.
- **Sources:** [1: ​Särvintä tiistain lounaalle – Liigacupin lohkovaiheen otteluohjelma julki ](https://www.veikkausliiga.com/uutiset/2025/12/15/sarvinta-tiistain-lounaalle-liigacupin-lohkovaiheen-otteluohjelma-julki-kello-1100) · [2: ​Liigacupin 2027 lohkovaiheen otteluohjelma julkaistu | Uutiset | Veikkausl](https://www.veikkausliiga.com/uutiset/2026/12/03/liigacupin-2027-lohkovaiheen-otteluohjelma-julkaistu) · [3: ​Liigacupin finaalin kotijoukkueen arvonta keskiviikkona Suomen Cupin arvon](https://www.veikkausliiga.com/uutiset/2026/03/02/liigacupin-finaalin-kotijoukkueen-arvonta-keskiviikkona-suomen-cupin-arvonnan-yhteydessa).

### ITA.Supercup — 2025/26 vs 2026/27 (P1)
- **Entrants:** previousEdition: 4 teams (league top 2 and cup finalists, deduplicate per edition); thisEdition: 2.
- **Phase graph:**
  - 2025/26: mode = two SF + final, four entrants.
  - 2026/27: mode = one match; entry = champion and Coppa Italia winner; if same, Coppa Italia losing finalist (confirmed example); window = 22 December 2026, San Siro (announcement Oct 1).
- **Access:** none to UEFA.
- **Open fields:** exact 2025/26 rules and tie resolution; 2027/28 must await annual decision; July cannot know October announced venue/date.
- **Acceptance check:** on double choose cup finalist not league runner-up in 2026/27; do not retain previous four-team event.
- **Sources:** [1: News | EA Sports FC Supercup | Lega Serie A](https://www.legaseriea.it/supercoppa/news/la-ea-sports-fc-supercup-2026-2027) · [2: News | EA Sports FC Supercup | Lega Serie A](https://en.legaseriea.it/supercoppa/news/the-ea-sports-fc-supercup-in-numbers) · [3: News | EA Sports FC Supercup | Lega Serie A](https://en.legaseriea.it/supercoppa/news/ea-sports-fc-supercup-20252026).

### GEO.Supercup — 2026 (P1)
- **Entrants:** total: 4; eligibility: four Georgian clubs entered in UEFA competitions under GFF 2026 announcement.
- **Phase graph:**
  - SF: teams = 4; window = 27 June 2026.
  - final: teams = 2; window = unresolved.
- **Access:** none additional to UEFA; uses existing UEFA entrants.
- **Open fields:** third-place match, final date, exact tie procedures, edition-specific seed rule.
- **Acceptance check:** 4 distinct already qualified UEFA clubs, no league runner-up substitution arbitrary; July historical SF if sourced only.
- **Sources:** [1: სუპერთასი 2026 | მატჩების თარიღები ცნობილია - GFF - საქართველოს ფეხბურთის ფ](https://gff.ge/ge/media/news/31600) · [2: 18. როდა საქართველოს ტაისის გამარჩევული ხედვა ისეთი გუბ-](https://gff.ge/sites/default/files/2026-04/2026%20%E1%83%AC%E1%83%9A%E1%83%98%E1%83%A1%20%E1%83%93%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%94%E1%83%91%E1%83%90.pdf#page=55) · [3: 27 ივნისს სუპერთასის ნახევარფინალური მატჩები გაიმართება - GFF - საქართველოს](https://www.gff.ge/ge/media/news/31639).

### ESP.FederacionCup — 2025/26 and 2026/27 (P1)
- **Entrants:** total: unresolved; source: regional qualifying plus national eligible clubs.
- **Phase graph:**
  - regional: mode = federation-specific, own schedule.
  - national: mode = verify 32 team national stage and seed/path from RFEF.
- **Access:** Copa del Rey qualification for specified semifinalists (validate rules before enabling dependency).
- **Open fields:** complete annual eligibility, top-team exclusions and slot allocation; direct entry to Copa del Rey and timing.
- **Acceptance check:** only verified number of qualifying clubs; no UEFA slot; qualifiers filled before Copa draw or unresolved.
- **Sources:** [1: Document](https://rfef.es/sites/default/files/2025-12/5._Torneos_Federacion.pdf#page=23) · [2: REAL FEDERACIÓN ESPAÑOLA DE FÚTBOL](https://rfef.es/sites/default/files/2025-12/5._Torneos_Federacion.pdf#page=15) · [3: REAL FEDERACIÓN ESPAÑOLA DE FÚTBOL](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf#page=23) · [4: Document](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf#page=24) · [5: La Copa Federación coronará a su nuevo campeón el próximo 14 de noviembre |](https://rfef.es/es/noticias/la-copa-federacion-coronara-su-nuevo-campeon-el-proximo-14-de-noviembre) · [6: La Copa ya tiene enfrentamientos de dieciseisavos | www.rfef.es](https://rfef.es/es/noticias/la-copa-ya-tiene-enfrentamientos-de-dieciseisavos).

### MLT.NationalCup — 2026/27 (P2)
- **Entrants:** total: 31; eligibility: BOV National League 1/2 and Gozo Football League Second Division.
- **Phase graph:**
  - R32: teams = 31; byes = 1; window = 2–4 October 2026.
  - R16: teams = 16; window = 23–25 October.
  - QF: teams = 8; window = 17–18 November.
  - SF: teams = 4; window = 9–10 March 2027.
  - final: teams = 2; window = 18 April.
- **Access:** none to UEFA unless FA rule explicitly states otherwise.
- **Open fields:** elimination leg count/tie policy; 2025/26 name and entry structure separate; September draw not at July anchor.
- **Acceptance check:** one bye not duplicate entrant; stable alias from Amateur Cup to National Cup; Gozo club IDs valid.
- **Sources:** [1: Teams discover Road to the Final for 2026/27 edition of BOV National Cup](https://www.mfa.com.mt/news/competitions/teams-discover-road-to-the-final-for-202627-edition-of-bov-national-cup/) · [2: BOV Challenge League](https://www.mfa.com.mt/competitions/bov-challenge-league/) · [3: Draws held ahead of 2026/27 domestic league season](https://www.mfa.com.mt/news/competitions/draws-held-ahead-of-202627-domestic-league-season/).

## 6. Missing or unrepresented secondary competitions — research catalogue

94 candidates or families; proposed IDs must be reconciled with any newer workstream before building. P1 = high impact; P2 active secondary/supercup; P3 deeper/conditional; P4 archive or disabled. When a status is a lead/unconfirmed, do not activate. If unlisted, exact entrant rules, legs, draw, dates and ranking are unresolved. The table is a priority inventory, not a complete census of every regional and amateur competition.

| Proposed ID | Type | Status | Priority | Rule / outstanding detail | Evidence |
|---|---|---|---|---|---|---|
| ALB.Supercup | supercup | active-confirmed | P2 | Single match per season declaration; verify double winner and time window. | [1](https://fshf.org/sq/superkupa-e-shqiperise-egnatia-dinamo-city-perballen-me-27-dhjetor-ne-arena-egnatia/) [2](https://fshf.org/sq/superkupa-e-shqiperise-egnatia-dinamo-city-ja-si-jane-mbyllur-10-perballjet-e-fundit-mes-dy-skuadrave/) [3](https://fshf.org/sq/ne-shtepine-e-futbollit-kombetarja-abissnet-superiore-superkupa-temat-kryesore-te-emisionit-te-kesaj-jave/) |
| AND.Supercup | supercup | active-confirmed | P2 | Prior league and cup qualifiers; verify double rule. | [1](https://www.faf.ad/pnfg/NNws_ShwNewDup?cod_primaria=3001749&cod_secundaria=3001749&codigo=1009347) [2](https://www.faf.ad/pnfg/NPcd/NFG_VisCompeticiones_Vis?cod_primaria=1000123&codcompeticion=690763) [3](https://www.faf.ad/pnfg/NPcd/NFG_VisCompeticiones_Vis?cod_primaria=1000123&codcompeticion=622712) |
| ARM.Supercup | supercup | active-confirmed | P2 | Observed 12 March 2026; confirm rule edition. | [1](https://noah.am/en/media/noah-is-the-winner-of-the-armenian-super-cup) [2](https://en.wikipedia.org/wiki/Armenian_Supercup) [3](https://sport.news.am/eng/print/157756/) |
| AUT.Supercup | supercup | archive-lead | P4 | No current edition; historical competition only. | [1](https://en.wikipedia.org/wiki/Austrian_Supercup) [2](https://www.wu.ac.at/fileadmin/wu/d/i/privatrecht/Perner/Berufssportrecht2025/Korn_Sport_und_Medien_2025_.pdf#page=13) [3](https://www.derstandard.at/story/2084674/der-supercup-liegt-auf-eis) |
| AZE.Supercup | supercup | archive-lead | P4 | Last observed 2013; do not roll over. | [1](https://en.wikipedia.org/wiki/Azerbaijan_Supercup) [2](https://rsssf.org/tablesa/azersupcuphist.html) [3](https://www.idman.biz/en/news/football/45431) |
| BEL.Supercup | supercup | active-confirmed | P2 | One match, prior league/cup qualifiers; season-specific host and double rule. | [1](https://www.proleague.be/nieuws/dit-zijn-de-krijtlijnen-van-de-kalender-in-2026-2027-latere-start-geen-midweekvoetbal-en-croky-cup-finale-na-de-competitie) [2](https://www.proleague.be/nieuws/volkswagen-supercup-tussen-union-en-club-brugge-gaat-door-op-zondag-20-juli) [3](https://www.proleague.be/nieuws/club-brugge-zet-kaa-gent-opzij-in-supercup) |
| BIH.Supercup | supercup | postponed-edition | P2 | Revived competition; 2026 postponement is not abolition or completed match. | [1](https://www.nfsbih.ba/vijesti/odgodena-utakmica-superkupa-bosne-i-hercegovine/) [2](https://www.nfsbih.ba/vijesti/saopstenja-za-javnost/odrzana-7-sjednica-izvrsnog-odbora-ns-fs-bih/) [3](https://www.nfsbih.ba/vijesti/saopstenja-za-javnost/odrzana-12-sjednica-izvrsnog-odbora-ns-fs-bih-2/) |
| BLR.Supercup | supercup | current-lead | P2 | 2026 documented by secondary source; confirm ABFF draw and double rules. | [1](https://en.wikipedia.org/wiki/Belarusian_Super_Cup) [2](https://nashaniva.com/en/387291) [3](https://www.youtube.com/watch?v=891fxyOE9Vs) |
| BUL.Supercup | supercup | active-confirmed | P2 | Federation schedule, verify current tie and double rule. | [1](https://bfunion.bg/news/51507/0) [2](https://bfunion.bg/uploads/2025-08-08/naredba-2025-2026-final-final-27062025.pdf#page=31) [3](https://bfunion.bg/uploads/2025-07-01/finansov-pravilnik-2025-2026-final.pdf#page=4) |
| BUL.AmateurCup | specialist | current-lead | P3 | Separate amateur entrant restrictions, obtain annual rulebook. | [1](https://bfunion.bg/news/51507/0) [2](https://bfunion.bg/uploads/2025-08-08/naredba-2025-2026-final-final-27062025.pdf#page=31) [3](https://bfunion.bg/uploads/2025-07-01/finansov-pravilnik-2025-2026-final.pdf#page=4) |
| CRO.Supercup | supercup | conditional-edition | P2 | League vs cup winner; if double, may not be held; no automatic runner-up. | [1](https://hns.family/files/documents/24414/Propozicije%20natjecanja%20Supersport%20Superkupa.pdf#page=1) [2](https://www.rsssf.org/tablesk/kroasupcuphist.html) [3](https://en.wikipedia.org/wiki/Croatian_Football_Super_Cup) |
| CYP.Supercup | supercup | active-confirmed | P2 | Federation rules for 2023-28; confirm specific entrant resolution. | [1](https://www.cfa.com.cy/Gr/news/53531) [2](https://www.cfa.com.cy/Gr/news/54256) [3](https://www.cfa.com.cy/Gr/news/53953) |
| CYP.LowerCup | specialist | active-confirmed | P3 | Third tier and STOK eligible teams; separate rounds. | [1](https://www.cfa.com.cy/Gr/news/53531) [2](https://cfa.com.cy/En/competitions/68651644) [3](https://www.cfa.com.cy/En/competitions/68160192) |
| CZE.Supercup | supercup | archive-lead | P4 | Last domestic edition 2015; cross-border successor separate. | [1](https://en.wikipedia.org/wiki/Czech_Supercup) [2](https://www.dsfs.de/wp-content/uploads/2025/05/Ehrentafel-Tschechien.pdf#page=2) [3](https://www.rsssf.org/tablest/tsjslsupcuphist.html) |
| DEN.Supercup | supercup | archive-lead | P4 | Historic, disabled. | [1](https://en.wikipedia.org/wiki/Danish_League_Cup) [2](https://en.wikipedia.org/wiki/Danish_Super_Cup) [3](https://www.rsssf.org/tablesd/densupcuphist.html) |
| DEN.LeagueCup | league-cup | archive-lead | P4 | Historic, disabled. | [1](https://en.wikipedia.org/wiki/Danish_League_Cup) [2](https://en.wikipedia.org/wiki/Danish_Super_Cup) [3](https://www.rsssf.org/tablesd/densupcuphist.html) |
| ENG.EFLTrophy | specialist | active-confirmed | P1 | 48 L1/L2 +16 invited U21, 16 regional groups of four, then 32-team knockout. | [1](https://www.efl.com/news/2026/june/25/efl-trophy-group-stage-draw-confirmed/) [2](https://www.efl.com/documents/efl-trophy-rules/) [3](https://www.efl.com/competitions/key-dates/) [4](https://www.efl.com/document/trophy-rules/) |
| ENG.FATrophy | specialist | active-confirmed | P1 | Eligible NLS Steps 1–4; season entry list and staged rounds, exact ties from rules. | [1](https://www.thefa.com/competitions/fa-vase/more/round-dates) [2](https://www.thefa.com/news/2025/jun/05/isuzu-partnership-renewal) [3](https://www.thefa.com/competitions/fa-vase/more/prize-fund) |
| ENG.FAVase | specialist | active-confirmed | P3 | Eligible NLS Steps 5–6; lower pyramid membership required. | [1](https://www.thefa.com/competitions/fa-vase/more/round-dates) [2](https://www.thefa.com/news/2025/jun/05/isuzu-partnership-renewal) [3](https://www.thefa.com/competitions/fa-vase/more/prize-fund) |
| ENG.NationalLeagueCup | specialist | active-confirmed | P1 | 16 NL +16 PL2; four mixed groups of eight; cross-category four matches, top two per group to QF. | [1](https://www.premierleague.com/en/news/4438291/national-league-cup-format-explained) [2](https://www.premierleague.com/en/news/4685073/draw-made-for-202627-national-league-cup-group-stages) [3](https://www.premierleague.com/ar/news/4438291) |
| ESP.FederacionCup | specialist | active-confirmed | P1 | Regional and national rounds; verify four semifinalists' Copa del Rey entry rule. | [1](https://rfef.es/sites/default/files/2025-12/5._Torneos_Federacion.pdf#page=23) [2](https://rfef.es/sites/default/files/2025-12/5._Torneos_Federacion.pdf#page=15) [3](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf#page=23) |
| ESP.LeagueCup | league-cup | archive-lead | P4 | Historical, verify archive if implementing. | [1](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf) [2](https://rfef.es/sites/default/files/pdf/circulares/102_con_anexos_20250624.pdf#page=24) [3](https://rfef.es/es/noticias/la-copa-federacion-coronara-su-nuevo-campeon-el-proximo-14-de-noviembre) [4](https://rfef.es/sites/default/files/pdf/circulares/nr_y_bc_torneos_federacion_de_futbol_masculino.pdf#page=38) |
| EST.Supercup | supercup | active-confirmed | P2 | League champion versus national cup winner; verify double. | [1](https://jalgpall.ee/voistlused/karikavoistlused/vaikesed-karikavoistlused/eesti-2025-a-vaikeste-karikavoistluste-mangupaevad) [2](https://jalgpall.ee/voistlused/karikavoistlused/eesti-2026-27-a-karikavoistluste-mangupaevad) [3](https://jalgpall.ee/voistlused/uudised/a-le-coq-superkarika-piletid-on-valja-muudud-n25702?siteacc=events) |
| EST.SmallCup | specialist | active-confirmed | P3 | Eligible lower-tier sides, current calendar official. | [1](https://jalgpall.ee/voistlused/uudised/kes-lahevad-vastamisi-vaikeste-karikavoistluste-veerandfinaalis-n26147?siteacc=events) [2](https://jalgpall.ee/voistlused/karikavoistlused/vaikesed-karikavoistlused/eesti-2025-a-vaikeste-karikavoistluste-mangupaevad) [3](https://jalgpall.ee/voistlused/uudised/eesti-jalgpalli-liit-avaldas-teise-liiga-ja-teise-liiga-b-kalendri-n25761?siteacc=events) |
| FIN.LeagueCup | league-cup | active-confirmed | P1 | 12, 2 geographic groups of 6, one cycle; top 2 to SF; Jan–Mar. | [1](https://www.veikkausliiga.com/uutiset/2025/12/15/sarvinta-tiistain-lounaalle-liigacupin-lohkovaiheen-otteluohjelma-julki-kello-1100) [2](https://www.veikkausliiga.com/uutiset/2026/12/03/liigacupin-2027-lohkovaiheen-otteluohjelma-julkaistu) [3](https://www.veikkausliiga.com/uutiset/2026/03/02/liigacupin-finaalin-kotijoukkueen-arvonta-keskiviikkona-suomen-cupin-arvonnan-yhteydessa) |
| FIN.YkkosliigaCup | league-cup | current-lead | P2 | Separate second-tier competition; verify 2026 full stage rules. | [1](https://www-assets.palloliitto.fi/62562/1770154445-valtakunnallinen-jalkapallon-kilpailutoiminta-2026.pdf#page=3) [2](https://www-assets.palloliitto.fi/62562/1778845048-jalkapallon-valtakunnallista-kilpailutoimintaa-koskevat-jarjestamismaaraykset-2026.pdf#page=4) [3](https://www-assets.palloliitto.fi/62562/1773917277-jalkapallokirja_2026.pdf#page=429) |
| FIN.RegionsCup | specialist | active-confirmed | P3 | Linked to Suomen Cup, determine qualified lower-tier sides using official rules. | [1](https://www-assets.palloliitto.fi/62562/1768387037-miesten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=1) [2](https://www-assets.palloliitto.fi/62562/1768380061-naisten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=1) [3](https://www-assets.palloliitto.fi/62562/1768387037-miesten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=10) |
| FIN.RootsCup | specialist | active-confirmed | P3 | Separate lower-tier eligible competition; qualification rule to extract. | [1](https://www-assets.palloliitto.fi/62562/1768387037-miesten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=1) [2](https://www-assets.palloliitto.fi/62562/1768380061-naisten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=1) [3](https://www-assets.palloliitto.fi/62562/1768387037-miesten-suomen-cup-ja-regions-cup-roots-saannot-2026.pdf#page=10) |
| FRA.Supercup | supercup | active-confirmed | P2 | Edition declared in 2026/27 season-opening; verify double. | [1](https://www.lfp.fr/article/le-rc-lens-accueillera-le-trophee-des-champions-en-ouverture-de-la-saison-2026-2027) [2](https://www.lfp.fr/article/la-lfp-et-decathlon-devoilent-le-ballon-du-trophee-des-champions-2026) [3](https://www.lfp.fr/article/publication-du-calendrier-general-de-la-ligue-2-bkt-pour-la-saison-2026-2027) |
| FRA.LeagueCup | league-cup | archive-lead | P4 | Suspended after 2019/20; no return confirmed. | [1](https://www.lfp.fr/article/lens-recevra-le-trophee-des-champions) [2](https://www.lfp.fr/assets/20210311_PV_CA_2cd894030c.pdf#page=3) [3](https://www.lfp.fr/assets/23_24_Reglement_Trophee_Champions_24_01_cb4ea638f1.pdf#page=2) |
| FRO.Supercup | supercup | current-lead | P2 | Federation competition page; verify men's edition and rules separately. | [1](https://www.fsf.fo/kappingar-og-urslit/storsteypid/) [2](https://www.fsf.fo/ab-og-b68-leggja-fyri/) [3](https://www.fsf.fo/seinasta-royndin-adrenn-kappingarbyrjan/) |
| GEO.Supercup | supercup | active-confirmed | P1 | 2026 four European entrants, two semifinals then finals; verify placement and tie provisions. | [1](https://gff.ge/ge/media/news/31600) [2](https://gff.ge/sites/default/files/2026-04/2026%20%E1%83%AC%E1%83%9A%E1%83%98%E1%83%A1%20%E1%83%93%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%94%E1%83%91%E1%83%90.pdf#page=55) [3](https://www.gff.ge/ge/media/news/31639) |
| GER.StateCups | qualifying-family | active-confirmed | P1 | 21 state cups yield DFB places, three extra slots; stable separate association subcodes and actual winners. | [1](https://www.dfb.de/maenner/wettbewerbe/dfb-pokal/modus) [2](https://www.dfb.de/en/men/mens-dfb-pokal) [3](https://www.dfb.de/news/faq-hier-wird-die-erste-dfb-pokalrunde-live-gezeigt/) |
| GER.LeagueCup | league-cup | archive-lead | P4 | Historic; no modern annual edition. | [1](https://www.dfb.de/maenner/wettbewerbe/dfb-pokal/modus) [2](https://www.dfb.de/en/men/mens-dfb-pokal) [3](https://www.dfb.de/news/faq-hier-wird-die-erste-dfb-pokalrunde-live-gezeigt/) |
| GIB.PepeReyes | supercup | active-confirmed | P2 | GFA edition schedule confirms competition. | [1](https://www.gibraltarfa.com/competitions/pepe-reyes-cup-2026-3403113) [2](https://www.gibraltarfa.com/news/men-s-domestic-football-fixtures-confirmed-for-the-2026-27-season-866) [3](https://www.gibraltarfa.com/uploads/documents/Rules/Season%202026-27/GFA%20Handbook%20Definitions%20and%20Interpretation.pdf#page=9) |
| GRE.Supercup | supercup | active-confirmed | P2 | Revived active, two sides per current declaration. | [1](https://www.epo.gr/el/node/33416) [2](https://www.epo.gr/en/competition/447/stage/1161/group/1768/matches) [3](https://www.epo.gr/el/arthra/superbet-super-cup-o-ofi-egrapse-istoria) |
| HUN.AmateurCup | specialist | active-confirmed | P3 | Derive finalists under Magyar Kupa rules and avoid duplicate competition fixtures. | [1](https://budapest.mlsz.hu/hir/a-mezoors-legyozte-a-kelent-az-amator-kupa-dontojeben) [2](https://dokumentumtar.mlsz.hu/file/dokumentumtar/4596/file/2026-2027--evi-ferfi-felnott-nagypalyas-labdarugo-magyar-kupa-es-amator-kupa-versenykiirasa-2025-11-25.pdf#page=13) [3](https://gyor.mlsz.hu/hir/csucson-a-mezoors-megnyerte-az-amator-kupat) |
| HUN.LeagueCup | league-cup | archive-lead | P4 | No current edition. | [1](https://epa.oszk.hu/03500/03597/00061/pdf/EPA03597_tabellaparade_2017_24.pdf#page=52) [2](https://www.livesoccertv.com/competitions/hungary/szuperkupa/) [3](https://en.wikipedia.org/wiki/Szuperkupa) |
| HUN.Supercup | supercup | archive-lead | P4 | No current edition. | [1](https://epa.oszk.hu/03500/03597/00061/pdf/EPA03597_tabellaparade_2017_24.pdf#page=52) [2](https://www.livesoccertv.com/competitions/hungary/szuperkupa/) [3](https://en.wikipedia.org/wiki/Szuperkupa) |
| IRL.PresidentsCup | supercup | active-confirmed | P2 | Season opener, declared entrants. | [1](https://www.leagueofireland.ie/news/key-dates-schedule-confirmed-2026-loi-season/) [2](https://www.leagueofireland.ie/news/2027-league-ireland-key-dates/) [3](https://www.leagueofireland.ie/news/tickets-sale-2026-mens-presidents-cup/) |
| IRL.LeagueCup | league-cup | archive-lead | P4 | Inactive, verify formal cancellation/revival. | [1](https://www.leagueofireland.ie/news/ea-sports-sponsor-league-ireland-national-underage-leagues/) [2](https://www.thesun.ie/sport/17773405/john-russell-league-cup-ireland-football-shelbourne/) [3](https://d2w4iw8gs9jo14.cloudfront.net/6417/0798/8911/2020_Financial_Statement.pdf#page=9) |
| IRL.IntermediateCup | specialist | current-lead | P3 | Qualifying/amateur competition; verify association rules. | [1](https://www.leagueofireland.ie/news/key-dates-schedule-confirmed-2026-loi-season/) [2](https://www.leagueofireland.ie/news/2027-league-ireland-key-dates/) [3](https://www.leagueofireland.ie/news/tickets-sale-2026-mens-presidents-cup/) |
| IRL.JuniorCup | specialist | current-lead | P3 | Separate amateur competition; verify entry. | [1](https://www.leagueofireland.ie/news/key-dates-schedule-confirmed-2026-loi-season/) [2](https://www.leagueofireland.ie/news/2027-league-ireland-key-dates/) [3](https://www.leagueofireland.ie/news/tickets-sale-2026-mens-presidents-cup/) |
| ISL.LeagueCupA | league-cup | active-confirmed | P1 | Season-specific group list and seeded knockout. | [1](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=1) [2](https://en.wikipedia.org/wiki/Icelandic_Men%27s_Football_League_Cup) [3](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=2) |
| ISL.LeagueCupB | league-cup | current-lead | P3 | Separate eligible division and group rules. | [1](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=1) [2](https://en.wikipedia.org/wiki/Icelandic_Men%27s_Football_League_Cup) [3](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=2) |
| ISL.LeagueCupC | league-cup | current-lead | P3 | Separate eligible division and group rules. | [1](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=1) [2](https://en.wikipedia.org/wiki/Icelandic_Men%27s_Football_League_Cup) [3](https://www.ksi.is/library/Skrar/Motamal/Lengjubikarinn%202026%20-%20Ri%C3%B0laskipting.pdf#page=2) |
| ISL.Supercup | supercup | active-confirmed | P2 | Champion vs cup winner, league runner-up on double confirmed. | [1](https://cms.ksi.is/media/y4jdvpqi/dreifibre-f-2-2026-reglugerd-um-knattspyrnumo-t-bikarkeppni-ksi.pdf#page=1) [2](https://www.ksi.is/um-ksi/frettir/motamal/fylkir-lengjubikarmeistarar-karla-2026/) [3](https://www.ksi.is/api/download/media/ec1f1lv1/reglugerd-ksi-um-knattspyrnumo-t-janu-ar-2026.pdf#page=28) |
| ISR.TotoCupAl | league-cup | current-lead | P1 | Top-tier special bracket, European entrant exception; get current IFA proclamation. | [1](https://en.wikipedia.org/wiki/Toto_Cup) [2](https://en.wikipedia.org/wiki/2026%E2%80%9327_Toto_Cup_Leumit) [3](https://en.wikipedia.org/wiki/2026%E2%80%9327_Toto_Cup_Al) |
| ISR.TotoCupLeumit | league-cup | current-lead | P2 | Separate second-tier tournament, current stage rules unknown. | [1](https://en.wikipedia.org/wiki/Toto_Cup) [2](https://en.wikipedia.org/wiki/2026%E2%80%9327_Toto_Cup_Leumit) [3](https://en.wikipedia.org/wiki/2026%E2%80%9327_Toto_Cup_Al) |
| ISR.Supercup | supercup | active-confirmed | P2 | Separate supercup, verify Toto Cup linkage. | [1](https://www.football.org.il/national-team-player/?itemid=%7B7418B27C-6B22-4F24-BDAC-89ECA95EBC33%7D) [2](https://www.football.org.il/en/national-team-player/?itemid=%7B40046E65-E548-4CF9-8ABE-F153BD8710F8%7D) [3](https://www.football.org.il/?itemid=%7BF9042CD7-5D6B-4FD9-B7D8-CFE48206839E%7D) |
| ITA.Supercup | supercup | active-confirmed | P1 | 2025/26 four-team format; 2026/27 single match league/cup winner, cup finalist on double. | [1](https://www.legaseriea.it/supercoppa/news/la-ea-sports-fc-supercup-2026-2027) [2](https://en.legaseriea.it/supercoppa/news/the-ea-sports-fc-supercup-in-numbers) [3](https://en.legaseriea.it/supercoppa/news/ea-sports-fc-supercup-20252026) |
| ITA.SerieCCup | specialist | active-confirmed | P1 | Full Serie C eligible field, season-specific exemptions, derive QF/SF legs from regulations. | [1](https://www.lega-pro.com/wp-content/uploads/2026/04/Terzo-Pacchetto-Dirette-e-Differite-Sintesi-2025-2026-Arezzo.pdf#page=6) [2](https://www.lega-pro.com/wp-content/uploads/2025/07/2526-49L.pdf#page=1) [3](https://www.lega-pro.com/com/2526-88DIV.pdf#page=1) |
| ITA.SerieDCup | specialist | current-lead | P3 | Separate tier-four cup; 2026/27 rules still need extraction. | [1](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-seried/stagione-sportiva-2025-26/14794-cu-01-attivita-ufficiale-stagione-sportiva-2025-2026/file#page=1) [2](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-seried/stagione-sportiva-2025-26/14938-cu-9-date-campionato-e-coppa-italia-serie/file#page=1) [3](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-coppa-italia/stagione-2023-24/11228-cu-01-coppa-italia-serie-d-regolamento/file#page=1) |
| ITA.SerieCSupercup | specialist | current-lead | P3 | Group champions determine dedicated competition, annual round/ranking. | [1](https://www.lega-pro.com/wp-content/uploads/2026/04/Terzo-Pacchetto-Dirette-e-Differite-Sintesi-2025-2026-Arezzo.pdf#page=6) [2](https://www.lega-pro.com/wp-content/uploads/2025/07/2526-49L.pdf#page=1) [3](https://www.lega-pro.com/com/2526-88DIV.pdf#page=1) |
| ITA.SerieDScudetto | specialist | current-lead | P3 | Competition among Serie D group winners; annual format. | [1](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-seried/stagione-sportiva-2025-26/14794-cu-01-attivita-ufficiale-stagione-sportiva-2025-2026/file#page=1) [2](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-seried/stagione-sportiva-2025-26/14938-cu-9-date-campionato-e-coppa-italia-serie/file#page=1) [3](https://seried.lnd.it/it/comunicati-ufficiali/comunicati-ufficiali-coppa-italia/stagione-2023-24/11228-cu-01-coppa-italia-serie-d-regolamento/file#page=1) |
| KAZ.Supercup | supercup | current-lead | P2 | KFF recognizes category; verify 2026 event. | [1](https://kff.kz/ru/news/26419) [2](https://qfl.kz/upload/iblock/3da/nswgo5ie4uzr0p3m3larx9d439xzh72e.pdf#page=6) [3](https://kazfootball.kz/news/85118) |
| KAZ.LeagueCup | league-cup | edition-unconfirmed | P4 | 2024 rules exist, no current 2026 verification; disabled. | [1](https://kff.kz/ru/news/26419) [2](https://qfl.kz/upload/iblock/3da/nswgo5ie4uzr0p3m3larx9d439xzh72e.pdf#page=6) [3](https://kazfootball.kz/news/85118) |
| KOS.Supercup | supercup | current-lead | P2 | Confirm season and entrants through FFK. | [1](https://www.ffk-ks.com/wp-content/uploads/2025/02/Rregullorja-e-Garave-e-Liges-se-Pare-dhe-Kupes-edicioni-2024-2025.pdf#page=24) [2](https://en.wikipedia.org/wiki/Kosovar_Supercup) [3](https://www.ffk-ks.com/en/report-on-the-competitions-organized-by-ffk/) |
| LTU.Supercup | supercup | active-confirmed | P2 | Federation issued 2026 and 2027 rules; extract tie and double. | [1](https://www.lff.lt/wp-content/uploads/2026/01/2026-Super-taure%CC%87s-varz%CC%8Cybu%CC%A8-nuostatai.pdf#page=1) [2](https://www.lff.lt/wp-content/uploads/2026/03/2026-LFF-Taure%CC%87s-varz%CC%8Cybu%CC%A8-nuostatai.pdf#page=1) [3](https://www.lff.lt/dokumentai/varzybu-nuostatai/) |
| LUX.Supercup | supercup | current-lead | P3 | Irregular editions; 2026 revival report; confirm FLF sanction. | [1](https://lequotidien.lu/sport-national/football-la-supercoupe-relancee-et-deja-relookee/) [2](https://app.flf.lu/bio/getPDF/337#page=168) [3](https://www.rsssf.org/tablesl/luxsupcuphist.html) |
| LVA.Supercup | supercup | active-confirmed | P2 | Official 2026 rules; overseas venue possible. | [1](https://lff.lv/files/documents/2312/Superkausa_reglaments_2026.pdf#page=1) [2](https://lff.lv/files/documents/2312/Superkausa_reglaments_2026_.pdf#page=1) [3](https://lff.lv/files/documents/2312/Latvijas_viriesu_Superkausa_reglaments_2026.pdf#page=1) |
| LVA.WinterCup | league-cup | archive-lead | P4 | Last observed 2018; no current. | [1](https://en.wikipedia.org/wiki/Virsligas_Winter_Cup) [2](https://europeanleagues.com/wp-content/uploads/Domestic-Competitions-Season-202324-Overview-2.pdf#page=67) [3](https://en.wikipedia.org/wiki/Latvian_Higher_League) |
| MDA.Supercup | supercup | edition-unconfirmed | P2 | Official competition index; verify actual edition dates. | [1](https://www.fmf.md/home/competitii/masculin/supercupa-moldovei-1623675066?menu=teams) [2](https://www.fmf.md/home/competitii/masculin/supercupa-moldovei-1623675066) [3](https://www.fmf.md/noutate/3310/istoria-supercupei-moldovei-la-fotbal) |
| MKD.Supercup | supercup | archive-lead | P4 | Last observed 2015. | [1](https://macedonianfootball.com/super-cup-history/) [2](https://en.wikipedia.org/wiki/2015_Macedonian_Football_Supercup) [3](https://rsssf.org/tablesf/fyromsupcuphist.html) |
| MLT.Supercup | supercup | active-confirmed | P2 | League champion vs FA Trophy winner. | [1](https://www.mfa.com.mt/competitions/bov-super-cup/) [2](https://www.mfa.com.mt/news/competitions/draws-held-for-meridianbet-fa-trophy-preliminary-round-and-round-of-32/?language=en) [3](https://www.mfa.com.mt/competitions/meridianbet-fa-trophy/) |
| MLT.NationalCup | specialist | active-confirmed | P2 | 2026/27 renamed Amateur Cup, 31 National League 1/2 and Gozo Second Division entrants, R32 to final, one bye. | [1](https://www.mfa.com.mt/news/competitions/teams-discover-road-to-the-final-for-202627-edition-of-bov-national-cup/) [2](https://www.mfa.com.mt/competitions/bov-challenge-league/) [3](https://www.mfa.com.mt/news/competitions/draws-held-ahead-of-202627-domestic-league-season/) |
| MLT.ChallengeCup | specialist | edition-unconfirmed | P3 | Verify whether an active separate competition still exists; do not merge with National Cup by name. | [1](https://cms.mfa.com.mt/media/15567/exbo-bulletin-1.pdf#page=6) [2](https://matchcentre.mfa.com.mt/articles/general-category/202627-bov-national-cup-1st-round/) [3](https://www.mfa.com.mt/news/competitions/teams-discover-road-to-the-final-for-202627-edition-of-bov-national-cup/) |
| NED.Supercup | supercup | active-confirmed | P2 | League/cup winners, champion stadium; double rule from KNVB. | [1](https://www.knvb.nl/downloads/bestand/29574/reglement-eurojackpot-knvb-beker-2026-27#page=6) [2](https://www.knvb.nl/competities/overige-competities/johan-cruijff-schaal) [3](https://www.knvb.nl/node/182) |
| NIR.LeagueCup | league-cup | active-confirmed | P1 | Missing winner affects top-flight European playoff; obtain season-specific field and rules. | [1](https://www.nifootballleague.com/news/2026/september/betmclean-cup-202627-round-one-draw/) [2](https://www.nifootballleague.com/news/2026/november/betmclean-cup-quarter-and-semi-final-draws/) [3](https://www.nifootballleague.com/news/2026/june/back-for-the-boyle-sports-premiership/) |
| NIR.IntermediateCup | specialist | active-confirmed | P3 | Separate IFA rules; regional intermediate field. | [1](https://www.irishfa.com/irish-football-association/rules-and-regulations) [2](https://www.irishfa.com/news/2026/july/clearer-water-irish-cup-competition-structure-confirmed-for-202627-season) [3](https://www.irishfa.com/news/2026/june/deadline-approaching-for-national-cup-entries) |
| NIR.JuniorCup | specialist | active-confirmed | P3 | Separate junior adult rules. | [1](https://www.irishfa.com/irish-football-association/rules-and-regulations) [2](https://www.irishfa.com/news/2026/july/clearer-water-irish-cup-competition-structure-confirmed-for-202627-season) [3](https://www.irishfa.com/news/2026/june/deadline-approaching-for-national-cup-entries) |
| NIR.CountyAntrimShield | regional-cup | current-lead | P3 | Regional senior, verify organiser's season declaration. | [1](https://www.nifootballleague.com/rules-regulations/) [2](https://www.nifootballleague.com/news/2026/november/betmclean-cup-quarter-and-semi-final-draws/) [3](https://www.nifootballleague.com/media/3275/nifl-league-cup-rules-19-20.pdf#page=8) |
| NIR.CharityShield | supercup | edition-unconfirmed | P3 | Do not roll without federation edition. | [1](https://www.irishfa.com/irish-football-association/rules-and-regulations) [2](https://www.irishfa.com/news/2026/july/clearer-water-irish-cup-competition-structure-confirmed-for-202627-season) [3](https://www.irishfa.com/news/2026/june/deadline-approaching-for-national-cup-entries) |
| NOR.Supercup | supercup | archive-lead | P4 | No modern active edition evidenced. | [1](https://www.rsssf.org/tablesn/noosupcuphist.html) [2](https://rsssf.org/tablesn/noosupcuphist.html) [3](https://www.rsssf.no/stats/SCupFinals.html) |
| POL.Supercup | supercup | active-confirmed | P2 | Annual official field and venue; delay if no declaration. | [1](https://pzpn.pl/public/system/files/site_content/635/7634-ZSO2026_PucharPolski_wersja_polska.pdf#page=1) [2](https://www.pzpn.pl/public/system/files/site_content/635/7634-ZSO2026_PucharPolski_wersja_polska.pdf#page=1) [3](https://pzpn.pl/federacja/dokumenty) |
| POL.LeagueCup | league-cup | archive-lead | P4 | Historic only. | [1](https://pzpn.pl/public/system/files/site_content/635/7375-Sprawozdanie%20z%20posiedzenia%20Zarz%C4%85du%20V.2026.pdf#page=56) [2](https://pzpn.pl/federacja/dokumenty) [3](https://pzpn.pl/public/system/files/site_content/635/7379-Regulamin%20Pucharu%20Polski%202026-2027.pdf#page=4) |
| POR.LeagueCup | league-cup | active-confirmed | P1 | 2026/27 top 6 of previous first tier + top 2 of second; QF, final four; 2027/28 new all-pro format. | [1](https://www.ligaportugal.pt/noticias/28770/leiria-volta-a-receber-final-four-da-allianz-cup) [2](https://www.ligaportugal.pt/opiniao/1095/contas-trofeus-e-var) [3](https://www.ligaportugal.pt/news/28087/%22grandes-adeptos%22-com-reinaldo-teixeira) |
| POR.Supercup | supercup | active-confirmed | P2 | FPF single match, prior league/cup, double winner successor rule retrieve. | [1](https://www.fpf.pt/DownloadDocument.ashx?id=26802#page=10) [2](https://www.fpf.pt/DownloadDocument.ashx?id=26802#page=11) [3](https://www.fpf.pt/downloaddocument.ashx?id=9136#page=8) |
| ROU.Supercup | supercup | active-confirmed | P2 | Official FRF 12 July announced before July anchor. | [1](https://bilete.frf.ro/bilete/cupa-si-supercupa/?setpagelang=ro) [2](https://www.frf.ro/competitii/competitii-masculin/au-fost-puse-in-vanzare-biletele-la-supercupa-romaniei-universitatea-craiova-u-cluj/) [3](https://www.frf.ro/recomandate/supercupa-romaniei-se-va-disputa-pe-12-iulie/) |
| ROU.LeagueCup | league-cup | archive-lead | P4 | No current edition. | [1](https://www.frf.ro/competitii/competitii-masculin/miercuri-17-iunie-tragerea-la-sorti-a-fazei-regionale-a-cupei-romaniei-betano-2026-2027/) [2](https://cuparomaniei.frf.ro/stiri/ziua-1-in-faza-grupelor-5-meciuri-17-goluri-rezultatele-marcatorii-si-clasamentele-acum/) [3](https://cuparomaniei.frf.ro/stiri/s-au-tras-la-sorti-grupele-cupei-romaniei-betano-editia-2026-2027/) |
| RUS.Supercup | supercup | active-confirmed | P2 | Official 2026 regulation; no UEFA dependence. | [1](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=7) [2](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=6) [3](https://www.rfs.ru/subject/1/documents/preview?documentId=1934#page=1) |
| SCO.ChallengeCup | specialist | active-confirmed | P1 | 2026/27 40 league-phase clubs, six games, ten Championship sides join R32; seed top six. | [1](https://spfl.co.uk/pages/challenge-cup-format) [2](https://spfl.co.uk/news/kdm-evolution-trophy-202627) [3](https://spfl.co.uk/news/kdm-evolution-trophy-fixtures) |
| SCO.RegionalCups | qualifying-family | current-lead | P3 | Separate regional competitions (some not qualifiers), use organiser field. | [1](https://historic-media.scottishfa.co.uk/media/12048/judicial-panel-protocol-2024-25.pdf#page=156) [2](https://historic-media.scottishfa.co.uk/media/11798/los42-spfl-shfl-slfl-25-april-2024.pdf#page=10) [3](https://historic-media.scottishfa.co.uk/media/12344/sfa_jpp-2024-25_a5-digital1.pdf#page=167) |
| SMR.Supercup | supercup | active-confirmed | P2 | FSGC single match; double exception verify. | [1](https://www.fsgc.sm/it/notizia/coppa-titano-domagnano-tre-fiori-in-three-acts-tomorrow-the-first-three-semi-finalists/2527) [2](https://www.fsgc.sm/cdn/documents/regolamento-organico/377.pdf?v=1749473945#page=18) [3](https://www.fsgc.sm/en/history) |
| SUI.Supercup | supercup | archive-lead | P4 | Historic, disabled. | [1](https://en.wikipedia.org/wiki/Swiss_Super_Cup) [2](https://www.rsssf.org/tablesz/zwitsupcuphist.html) [3](https://rsssf.org/tablesz/zwitsupcuphist.html) |
| SUI.LeagueCup | league-cup | archive-lead | P4 | Historic, disabled. | [1](https://en.wikipedia.org/wiki/Swiss_Super_Cup) [2](https://www.rsssf.org/tablesz/zwitsupcuphist.html) [3](https://rsssf.org/tablesz/zwitsupcuphist.html) |
| SVK.Supercup | supercup | archive-lead | P4 | Inactive; successor separate cross-border edition. | [1](https://en.wikipedia.org/wiki/Slovak_Super_Cup) [2](https://www.rsssf.org/tablest/tsjslsupcuphist.html) [3](https://www.dsfs.de/wp-content/uploads/2025/05/Ehrentafel-Slowakei.pdf#page=2) |
| SVN.Supercup | supercup | archive-lead | P4 | Last observed 2015. | [1](https://en.wikipedia.org/wiki/2015_Slovenian_Supercup) [2](https://en.wikipedia.org/wiki/Slovenian_Supercup) [3](https://en.wikipedia.org/wiki/2014_Slovenian_Supercup) |
| SWE.Supercup | supercup | discontinued-confirmed-secondary | P4 | Reported ended in Jan 2016; do not generate. | [1](https://www.svt.se/sport/fotboll/supercupen-laggs-ned) [2](https://www.sverigesradio.se/artikel/6346594) [3](https://www.fotbollskanalen.se/artiklar/allsvenskan/klart-svenska-supercupen-laggs-ner) |
| TUR.Supercup | supercup | active-confirmed | P1 | Four-team format from 2025 edition, annual semi-final draw, date-dependent. | [1](https://www.tff.org/default.aspx?ftxtID=51078&pageID=687) [2](https://www.tff.org/default.aspx?ftxtID=51214&pageID=687) [3](https://www.tff.org/Resources/TFF/Documents/STATULER/2025-2026/Turkiye-Kupasi-Musabakalari-Statusu.pdf#page=4) |
| UKR.Supercup | supercup | edition-unconfirmed | P3 | Regulation still exists, no staged 2026 edition verified; inactive unless declaration. | [1](https://upl.ua/uploads/2508/7sPtjWqM-nm-agqmk2IbHuv5PeluObf9.pdf#page=140) [2](https://upl.ua/ua/news/view/3154) [3](https://www.upl.ua/ua/news/view/5476?id=5476) |
| WAL.LeagueCup | league-cup | removed-2026-27 | P3 | 2025/26 historical only; FAW removed from 2026/27 calendar. | [1](https://faw.cymru/cymru-leagues/news/statement-nathaniel-mg-cup-and-welsh-blood-service-league-cup/) [2](https://faw.cymru/cymru-leagues/news/category/cups/welsh-blood-service-league-cup/) [3](https://faw.cymru/cymru-leagues/news/category/cups/nathaniel-mg-cup/) |
| WAL.SecondTierCup | specialist | removed-2026-27 | P3 | 2025/26 historical only; FAW removed from 2026/27 calendar. | [1](https://faw.cymru/cymru-leagues/news/statement-nathaniel-mg-cup-and-welsh-blood-service-league-cup/) [2](https://faw.cymru/cymru-leagues/news/category/cups/welsh-blood-service-league-cup/) [3](https://faw.cymru/cymru-leagues/news/category/cups/nathaniel-mg-cup/) |
| WAL.PremierCup | specialist | archive-lead | P4 | Historical, no modern edition. | [1](https://welshprem.com/other-tournaments/) [2](https://www.rsssf.org/tablesw/walcup09.html) [3](https://en.wikipedia.org/wiki/FAW_Premier_Cup) |

## 7. Continental qualification and rollover
- Use the existing UEFA access list, association coefficient and berth-rebalancing engine. Store association rank, actual access round, path, titleholder reallocations, European performance places; no fixed top-four model.
- Domestic cup winner is a UEFA candidate when assigned by the dated access list; resolve duplication in correct precedence and pass-down according to UEFA and association rules. Distinguish licence and reserve ineligibility. Pending loaded cup or playoff blocks only genuinely dependent slots; never silently nominate an unknown cup winner.
- England's EFL Cup can grant the allocated league-cup access role, subject to UEFA rules. Northern Ireland's eligible League Cup winner enters its European playoff final; not an automatic UEFA berth. Other specialist, supercup or youth-entry tournaments have no direct UEFA access unless specifically stated.
- Liechtenstein's only national route is the national cup. Club league membership in Switzerland never creates a Swiss berth for a Liechtenstein-affiliated team; enforce affiliation and eligible-team rules in both competitions.
- Russia is a full domestic association with suspended UEFA participation. Keep the existing optional alternate-history reinstatement, no retroactive access or arbitrary extra UEFA place.
- Preserve league, cup and qualifying outcomes and their provenance, including already-played results, previous-season qualifiers and wait-for-settlement dependencies. No hidden Elo exposure.

Official evidence: [UEFA members](https://www.uefa.com/nationalassociations/) · [dated access list](https://www.uefa.com/nationalassociations/uefarankings/accesslist/allcompetitions/) · [UCL Article 3](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-3-Entries-for-the-competition-Online) · [UEL Article 3](https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online) · [Russia suspension](https://www.uefa.com/news-media/news/0272-148df1faf082-6e50b5ea1f84-1000--fifa-uefa-suspend-russian-clubs-and-national-teams-from-all-com/) · [C45 regulatory ledger](https://github.com/kaoruixv/footballsim/blob/main/C45-SOURCES.md).

## 8. Historical fixtures: non-negotiable

1. Results before 1 January / 1 July 2026 use only sourced matches. Published fixture and draw data can be imported independently if known before anchor. Later rule changes can define later projected editions, not retroactively reveal actual entrants/replays/results. Preserve publication timestamps and effective dates separately.
2. Separate `historical_result`, `published_pairing`, `published_date`, `round_window`, `historical_unknown`, `deferred`, `simulated_future` and `edited`. Record original vs revised match date, exact vs provisional windows. A known pairing can have an unknown kickoff.
3. Unverified past fixtures, opponents, dates, scores, withdrawals, licences or seed order remain unknown; never fill from simulation. Future fixtures can be generated when genuinely dependent on simulated results/unknown draws, clearly labelled. No hidden historical fill or fake historical champion.
4. Preserve stable club/team IDs and provenance, explicit reserve/academy parent identity, different competition organisation vs association. No phantom clubs to fill missing fields; keep pending slots or documented simulated future entrants from eligible real candidate pools.
5. Championships, knockout cups and qualifiers progress independently, except true prerequisites. Shared calendar handles conflicts and actual windows, does not enforce unnecessary global chronology. Background/database-only tiers are lightweight, and a pool projection cannot claim a real league title or historical table.

## 9. Workstreams and order

**P0 — existing framework corrections.** Reuse R3 league and R2 fixture contracts. Fix SWE, NOR, GRE, ROU, TUR, GER/CRO, UKR, LIE priority national cups; audit each of the other national cups against the dated federation rules, including full real field rather than currently loaded leagues. Preserve 1.4.1 Russian Cup native format, fill genuine Regions history separately. Reconcile known R3 dated reforms, reserve/administrative boundaries, gaps in July lower divisions. Do not rebuild validated simulations.

**P1 — missing major competitions.** EFL Trophy, National League Cup, Scottish Challenge Cup, NIR League Cup (UEFA dependency), Portugal League Cup, Finland League Cup, Iceland League Cup A, Israel Toto Cup, Italy Supercup and Serie C Cup, Copa Federación, German regional association cup feeders, Turkish and Georgian Supercups. Expand minimally necessary roster and competition phase types. 

**P2 — active secondary competitions/supercups.** Prefer rule-driven, parameterized definitions but explicit double-winner selection for each. Distinguish single match, four-team, no edition on double, date/venue and rollover. Add Malta National Cup and verified tier cups without name duplicates. Use both anchors.

**P3 — specialist and regional depth.** FA Trophy/Vase, lower-tier Iceland/Italy cups, intermediate/junior/amateur, regional qualifying families, additional feeder pyramids. Not all competitions need detailed activation; priority where needed for major cup participants and promotions. Preserve actual regional IDs/territory and licensing.

**P4 — archive inactive or unconfirmed.** Keep lifecycle metadata; no modern edition until official revival. Youth/women/futsal/indoor/friendlies are separate projects, except actual academy entrants in covered senior specialist cups. Logos should follow stable, accurate registry; no visual redesign in this research.

## 10. Implementation QA (planned only)
- Registry: 55 association codes; distinct IDs; stable aliases; every active edition has explicit essential entry/format/draw/ranking/calendar/outcome fields or pending/unplayable state. Archive does not roll. Check generation determinism.
- Stage and match invariants: exact field counts/byes/unique real eligible teams; phase qualifiers and loser transfer; leg-specific tie resolution; correct partial fixtures, draw restrictions, home/away, points carry and shootout bonus; count consistency (do not resolve inconsistent source by inventing a match).
- League: regional/cross-tier promotion/relegation, reserve/parent ceilings and forced drops, licences and missing feeders; no fake historical results. Test seeded projections separate from historical cohorts.
- Two anchors: all historical result IDs and hashes preserved, no hindsight in fields or dates, actual historical unknowns remain unknown. Test Norway cross-year cup with summer league, both Turkish editions, Belgian/Austrian/Albanian reforms, LIE Swiss membership, Russia opt-in and default.
- Access: national cup overlaps, NIR League Cup playoff winner, England EFL Cup path, titleholder/EPS rebalance, no accidental UEFA supercup/academy entries. Dependent bracket invalidation in edits.
- Existing save policies, RNG, hidden Elo and independent competition progression preserved; no match-engine redesign. Reopen/replay old saves exact results. Targeted tests with `clubDomestic.mjs`, `clubOpeningFixtures.mjs --catalogue`, `clubEuropeanPlayoffs.mjs`, `clubPhaseCatalogue.mjs`, `clubUi.mjs`, `seasonRecovery.mjs`, existing Russian Cup and selected movement regressions. Full gate only at an integration/release candidate; no deploy without owner approval.
- Performance: lazy pack loading, capped memory, database-only feeders. Measure instant single-match and matchday performance before/after; no compulsory detailed league loads. Use existing UI/pin and match centre contracts.

## 11. What remains unresolved
This specification covers all 55 associations at the pyramid/competition-family level and 19 prioritized detailed contracts. It **does not certify every regulatory clause** for the 424 dated league entries, all 55 main cup rulebooks, all 94 extra candidate entries, every local tier, actual licences, or past fixture completeness. This distinction is intentional. Some official source links are regulation indexes or indexed extracts rather than fully read rules; secondary evidence is a discovery lead. The JSON registry explicitly contains nulls and unresolved fields. Do not load it as production simulation rules. 

Recommended next step: Codex implements P0/P1 in a dedicated branch after comparing exact project baseline and closing mandatory evidence gaps. Retain separate workstreams for regional feeders, primary cup formats and missing secondary cups where possible; integrate and QA afterwards.

