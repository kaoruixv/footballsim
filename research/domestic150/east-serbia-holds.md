# Serbian T3/T4 review (1.6.1 eastern depth)

Baseline: `cf74d881`; staged I1 database and subsequent `codex/160-research-uefa` handoff `752b581d`, especially `research/160-uefa/balkans.md`.

| Opening | Region | Staged | independently corroborated field | Runtime decision |
|---|---|---:|---:|---|
| Jan | Belgrade | 14 | 14 | hold reciprocal regional settlement |
| Jan | East | 16 | 16 | hold reciprocal regional settlement |
| Jan | West | 16 | 16 | hold reciprocal regional settlement |
| Jan | Vojvodina | 16 | 16 | hold reciprocal regional settlement |
| Jul | Belgrade | 14 | draw after cutoff / incomplete dated admissions | hold |
| Jul | East | 16 | incomplete dated admissions | hold |
| Jul | West | 16 | incomplete dated admissions | hold |
| Jul | Vojvodina | 16 | 16 | hold until the other three regions are resolved |

January: [Belgrade FA 2025/26 draw](https://www.fsb.org.rs/odrzano-izvlacenje-takmicarskih-brojeva-srpske-i-zonske-lige-beograd/), its [November official bulletin](https://www.fsb.org.rs/wp-content/uploads/2025/11/Bilten-br.16.pdf#page=5); [East FA August 2025 calendar](https://fsris.org.rs/wp-content/uploads/2025/08/Raspored-Srpska.pdf#page=1) and [November table](https://sportskastranajuga.com/2025/11/23/srpska-liga-istok-rezultati-15-kola-i-tabela-8/); [West FA October 2025 COMET table](https://fsrzs.com/wp/wp-content/uploads/2023/02/tabelasrpska.pdf#page=1); [Vojvodina July 29 2025 group draw](https://www.zrklik.com/2025/07/pogledajte-raspored-takmicenja-u-srpskoj-ligi-vojvodina-i-vojvodjanskoj-ligi-istok/) and [November 26 newspaper results/table](https://www.sremskenovine.co.rs/wp-content/uploads/2025/11/sremske20251126.pdf#page=22). Confirm all winter sanctions and source any opening results independently; no complete opening results imported.

July: [Vojvodina FA June 24 admission list](https://fsv.rs/fudbalski-savez-vojvodine-cestita-klubovima-plasman-i-ocuvanje-statusa-u-ligama/) already reconciled to 16 I1 IDs in the subsequent UEFA handoff. Three other regions lack complete cutoff-safe admission lists. August draws must not be backdated. Do not force the allocation using the 2026/27 eventual participant table.

[FSS May 29 2025 permanent league decision](https://fss.rs/wp-content/uploads/2019/07/Odluka-o-sistemu-stalnih-takmicenja-za-prvenstva-fudbalskih-liga-i-nadleznim-organima-za-sprovodjenje-takmicenja-na-nivou-FSS-2.pdf#page=3) fixes T3 sizes 14/16/16/16 and four regional champions up. Its article 10 describes four T2 relegations but the same article allocates eight survivors plus four from T1 and four from T3 to the next 16 (six T2 exits implied). [June 5 2026 FSS decision](https://fss.rs/wp-content/uploads/2026/12/odluka-o-sistemu-stalnih-takmicenja-za-prvenstva-fudbalskih-liga-i-nadleznim-organima-za-sprovodjenje-takmicenja-na-nivou-fss-2026.pdf#page=3) explicitly gives six T2 relegations for 2026/27. Resolve the T2 contraction in the existing engine and allocate each descending club to its territorial group; generic one-for-one swaps or a separate net drop to a nonexistent `SRB.3` would be incorrect. Regional associations control lower exchanges; no national automatic replacement assumption.

T4: preserve all 146 January / 140 July staged entries. A future operational pool should target 20–30 eligible stable IDs with all territories represented and include relegated clubs; do not activate the staged public-call placeholder, use later applicants retroactively, or invent regional licence decisions. Vojvodina July discrepancies and Javor Ivanjica IDs remain as recorded by the UEFA handoff. No new playable depth beyond T3.
