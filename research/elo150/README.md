# Global club Elo · 1.5.0 private integration

Based on database 88cf9287 (payload ab40364e), the [calibration protocol](../../docs/global-club-elo.md) from ff238971 and [V9](../../CLUB-BALANCE-V9.md) from 4b20d204. Trial implementation. Statistical release gates remain open.

## Rebuild and evidence

From the repository root run `python3 -B research/elo150/build.py` then `python3 -B research/elo150/validate.py` with assertions enabled. Inputs are local. audit.json pins hashes, exclusions by status and historical checks. openings.csv is private. Join start, ID, competition and group to the database membership and evidence_rows tables for source, edition, identity and timing. priorRef points to observation.ref for previous evidence. Reserve kind and parent are from reserveIdentities.json and regional handoffs. Blank means unknown. Preserve the original 26 noncanonical V8 keys for replay. Never import a second team from those legacy keys.

| Method | January | July | Use |
|---|---:|---:|---|
| Locked | 4,152 | 4,152 | V8 including the 63 approvals |
| Bridge | 28 | 26 | Historical participant correction |
| Registry | 147 | 149 | R6 association peer only |
| Previous | 160 | 123 | Earlier top-flight participation |
| Dated | 56 | 92 | Database peer estimate |
| Evidence | 2,450 | 4,040 | Verified earlier participation or table |
| Domestic | 33 | 33 | Domestic field or earlier results |
| Continental | 10 | 10 | Group results |
| Staged | 9,903 | 8,087 | Retrospective pool excluded from runtime |

The seven methods between locked and staged supply 2,884 January and 4,473 July estimates to eloGlobalV9.json, including all 381 R6 clubs and all 116 club/start entries in the seven domestic fields. Keep the underlying R6 metadata intact for older policies. A dated observation on a new club outranks the estimate. No score, roster or membership is created. For staged rows a regional importer can call pack.opening_club with an independently verified dated membership and its source, on original startup data only. It returns a new Club with an estimate and expansionPrior flag. Preserve the evidence in the regional manifest. Do not use the retrospective mapping itself as proof. See pending.csv for the remaining queue by competition and team type.

## Dated evidence

* resolutions.csv resolves 29 holds for strength only. Keep 14 Greek club/start entries separate by local union even when names coincide. Keep upstream identity and admission checks. For 15 overlaps use the [Argentine regional field](https://www.afa.com.ar/A/posts/presentacion-del-torneo-federal-regional-amateur) before the [February decisions](https://www.afa.com.ar/es/posts/arbitros-y-cronograma-para-el-torneo-regional-amateur) and the [Yemen second-tier draw](https://www.yemen-window.com/news/211677) in January. July uses promoted sides in [Jamaica](https://www.jamaicaobserver.com/2026/05/31/humble-lion-tru-juice-set-clash-jamaica-football-championships-final/), [Maldives](https://rsssf.org/tablesm/maled2026.html) and [Vietnam](https://en.vff.org.vn/national-second-division-2026-lam-dong-secure-the-last-promotion-spot/).
* evidence.py assigns conservative availability bounds to specific database observations. first-round.csv stores dated game evidence. allocations.json pins 2,004 prior participants and 293 exact [May FA allocations](https://www.thefa.com/-/media/thefacom-new/files/competitions/2026-27/nls/nls-56-club-allocations-202627-v1-140526.ashx). Additional checks include [FA 2025](https://www.thefa.com/news/2025/may/15/nls-allocations), [TFF](https://www.tff.org/default.aspx?ftxtID=48393&pageID=982) and [NFF](https://www.fotball.no/tema/nff-nyheter/2025/her-er-avdelingene-for-post-nord--og-norsk-tipping-ligaen-2026/). Later Dutch allocations are excluded.
* wdl.csv keys completed 2025/26 panels to observation.ref for July only. Earlier AFC East tables use 2025 only. Rank sporting points per game before deductions, use midrank normal scores clipped at the 5th and 95th percentiles and shrink by games / (games + 12). Scale by unedited V8 peer spread. Require balanced wins and losses and paired draws. Groups under six give participation only. The bound column dates participation, with stricter table cutoffs enforced separately.
* domestic.json freezes fields from 40063231. domestic-form.json includes prior Saudi seasons and nine PNG rounds through June 28. Null IDs count only toward the rank denominator. continental.json freezes six group or league phases from 9966aa2b. Apply one symmetric residual against equal opponents with 45 Elo home edge, scaled by the inverse logistic slope at equality and divided by games + 12. Exclude the May 7 awarded result. 194 and 473 eligible games respectively. Follow cupRefs by section and zero-based row. These inputs only refine priors. Keep source material private.

## Estimation limits

* The two cutoffs are fitted separately. Exclude owner edits from peer training. Use the baseline association and tier median for pools of six or more. Extend the last observed local gap bounded to 65–180, otherwise the median positive adjacent gap (114). These are peer assumptions. No team noise, bonus for promotion, title count or parent strength. Use same-kind reserve peers only where at least six informative anchors exist. Other reserves borrow the competition centre and retain independent histories.
* For disconnected pools, build.py lists explicit proxy associations. Brazil uses the Netherlands and Portugal as peers following the research comparison. Other classes and special pathway discounts are modelling assumptions with prior-only confidence. A parallel state or transitional competition does not create an extra national division. No conversion of official ranking points or unmatched Western name leads to Elo. Late ClubElo samples and AFC table data known in December are excluded.
* results.py records 125 regulation outcomes across ten editions from 2017 to 2025 with RSSSF source paths. Exclude the unmatched Wellington game and the forfeit. Use a five-year window, 730-day half-life, half weight for secondary evidence, Gaussian scales of 120 Elo per club and 140 per confederation, and explicit host edges. Translate the relative fit using unedited UEFA anchors only at opening. Apply 100 × tanh(0.65 × gap / 100) only to observed participants. Maximum leave-one-edition change is 100. P05/P95 measure edition sensitivity across 1,000 seed-142 resamples with peer fallback, not predictive interval coverage.

## Chronological checks

backtest.py trains before each tournament with no current labels. earlier.py isolates seven earlier editions under fixed settings. The first edition in each series supplies training only. Scores below measure squared error on regulation win/draw/loss credit across confederations.

| Held out | Games | Model | Equal with venue | Confederation only | Signed bias |
|---|---:|---:|---:|---:|---:|
| 2018–25 | 104 | .16023 | .19356 | .16252 | +.00248 |
| 2011–16 | 45 | .17372 | .19441 | .17439 | +.00208 |

The paired edition bootstrap intervals for both differences against confederation only include zero. The dated R6 comparison favours the model (.16008 vs .19301) on only 21 games across two editions. The 63-game 2025 Club World Cup still has +.089 first-listed bias. Retain low confidence. Masked family, promotion prediction and interval coverage evidence remain incomplete. distributions.csv flags 428 flat prior-only strata plus 42 approved ones. Preserve ties until individual evidence improves.

## Engine and checks

V8 and earlier follow their original paths. V9 retains the verified scoring settings, K factors and elite damping. Expansion IDs receive the same rounded transfer on opposite sides, without opening randomisation, extra bonuses, pull or swing. Ordinary active V9 clubs keep their policy terms, including in mixed matches. The closed-pool zero-sum claim applies to expansion-only fixtures. Idle V9 clubs keep the last settlement even if a stale table would otherwise pull them toward its mean. Rating history and lookup remain ID-based.

Run `node scripts/clubEloLegacyHash.mjs` and `node scripts/clubEloGlobal.mjs`. Hash controls were captured on 513ad2a2. The paired stress test holds match outcomes fixed across densities to isolate accounting. It does not simulate 100 full careers. Separate real Liga 2/3 exchanges exercise return and reload. Run the linked FIFA integration, V8, V9 balance and selective 2030 gates for changes affecting those paths. No deployment.
