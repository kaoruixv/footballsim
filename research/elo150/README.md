# Global club Elo · 1.5.0 private integration

Based on database 88cf9287 (payload ab40364e), the [calibration protocol](../../docs/global-club-elo.md) from ff238971 and [V9](../../CLUB-BALANCE-V9.md) from 4b20d204. Trial implementation. Statistical release gates remain open.

## Rebuild and evidence

From the repository root run `python3 -B research/elo150/build.py` then `python3 -B research/elo150/validate.py` with assertions enabled. Inputs are local. audit.json pins hashes, exclusions by status and historical checks. openings.csv is private. Join start, ID, competition and group to the database membership and evidence_rows tables for source, edition, identity and timing. priorRef points to observation.ref for previous evidence. Reserve kind and parent are from reserveIdentities.json and regional handoffs. Blank means unknown. Preserve the original 26 noncanonical V8 keys for replay. Never import a second team from those legacy keys.

| Method | January | July | Use |
|---|---:|---:|---|
| Locked | 4,152 | 4,152 | V8 including the 63 approvals |
| Bridge | 22 | 22 | Provisional historical participant estimates |
| Registry | 223 | 224 | R6 association peer only |
| Previous | 192 | 155 | Earlier top-flight evidence, no inference of current entry |
| Dated | 57 | 92 | Dated database peer estimate |
| Staged | 12,274 | 12,051 | Retrospective pool, excluded from the shipped table |
| Withheld | 16 | 13 | Unresolved identity or conflicting tier |

Only the four rows between locked and staged enter eloGlobalV9.json. This covers all 381 R6 clubs. It supplies ratings only to registered clubs. Keep the underlying R6 metadata intact for older policies. A dated observation on a new club outranks the estimate. No score, roster or membership is created. For staged rows a regional importer can call pack.opening_club with an independently verified dated membership and its source, on original startup data only. It returns a new Club with an estimate and expansionPrior flag. Preserve the evidence in the regional manifest. Do not use the retrospective mapping itself as proof. Withheld records need resolution upstream.

## Estimation limits

* The two cutoffs are fitted separately. Exclude owner edits from peer training. Use the baseline association and tier median for pools of six or more. Extend the last observed local gap bounded to 65–180, otherwise the median positive adjacent gap (114). These are peer assumptions. No team noise, bonus for promotion, title count or parent strength. Use same-kind reserve peers only where at least six informative anchors exist. Other reserves borrow the competition centre and retain independent histories.
* For disconnected pools, build.py lists explicit proxy associations. Brazil uses the Netherlands and Portugal as peers following the research comparison. Other classes and special pathway discounts are modelling assumptions with prior-only confidence. A parallel state or transitional competition does not create an extra national division. No conversion of official ranking points or unmatched Western name leads to Elo. Late ClubElo samples and AFC table data known in December are excluded.
* results.py records regulation outcomes from Roberto Di Maggio, RSSSF, retrieved 27 December 2026. See the three source URLs there. Includes 2023 Club World Cup, 2024 Intercontinental Cup and 2025 Club World Cup groups. Shootouts award no extra credit. Use 45 for local hosts in 2023–24 and neutral tournament grounds in 2025. Fractional logistic loss uses a 730-day half-life and half weight for secondary evidence. Gaussian penalties use 120 Elo club and 140 entrant-group scales. The historical fit uses no V8 labels. Translate relative ratings at each opening by the median difference on participating unedited UEFA anchors. Apply only to observed participants.
* The initial 65% blend moved 20 of 22 estimates over 100 points when omitting one edition. Bound its correction smoothly with 100 × tanh(0.65 × gap / 100). Maximum observed omission change is now 97. Keep both sensitivity columns. The P05/P95 columns reflect edition sensitivity only, with 1,000 seed-142 resamples and peer fallback for disconnected draws. These are not calibrated predictive intervals. OFC depends on a single entrant.
* The pre-event 2024 and 2025 checks assess the historical component alone. Unseen clubs have zero deviation. The 2025 group holdout MSE was 0.1716 against equal-strength 0.1823, signed first-listed bias +0.105. The five-game 2024 bias was +0.166. No dated R6 or comparable external scale was available for a stronger historical control. Three editions and 60 games fall short of the 5/100 threshold. Do not promote confidence until independent chronological, masked-family, promotion and interval coverage tests pass. No reliable evidence for individual variation in 542 flat prior-only strata. See distributions.csv for small samples and concentrations.

## Engine and checks

V8 and earlier follow their original paths. V9 retains the verified scoring settings, K factors and elite damping. Expansion IDs receive the same rounded transfer on opposite sides, without opening randomisation, extra bonuses, pull or swing. Ordinary active V9 clubs keep their policy terms, including in mixed matches. The closed-pool zero-sum claim applies to expansion-only fixtures. Idle V9 clubs keep the last settlement even if a stale table would otherwise pull them toward its mean. Rating history and lookup remain ID-based.

Run `node scripts/clubEloLegacyHash.mjs` and `node scripts/clubEloGlobal.mjs`. Hash controls were captured on 513ad2a2. The paired stress test holds match outcomes fixed across densities to isolate accounting. It does not simulate 100 full careers. Separate real Liga 2/3 exchanges exercise return and reload. Run the linked FIFA integration, V8, V9 balance and selective 2030 gates for changes affecting those paths. No deployment.
