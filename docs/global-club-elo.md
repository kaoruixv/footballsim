# Global club Elo • calibration and acceptance protocol

Research proposal, 27 December 2026 · local 1.4.2 base `7d6f040e`. No rating file, runtime change or approval to import. All tuning values and gates below are proposals to preregister before backtesting. No global offsets have been fitted.

## What stays fixed

- At each start (1 January and 1 July 2026), preserve every column of `src/engine/club/eloRatingsV8.json` (4,152 IDs), including all 49 exceptions and 14 requested adjustments in `ELO-V8-EXCEPTIONS.json`. Approved values take precedence. Never reverse-engineer manual edits into league bonuses. Use unedited anchors for scale fitting and report sensitivity including edited clubs. Keep legacy policies, hidden ratings and existing saves intact. Opening locks do not freeze subsequent earned changes.
- R6 `global/database.json` under the same engine directory contains 381 distinct IDs outside that set (134 AFC, 92 CONMEBOL, 69 CAF, 66 Concacaf, 20 OFC). All are marked `not_sourced`. The registry's 1450 plus capped title credit and 2025 participation credit is the comparison baseline only. Qualification, titles, access points and that estimate are not independent performance observations.
- Each regional team delivers evidence, never an independently centred scale. Resolve aliases, relocations, parent links and contested successors centrally before fitting. Use club ID × start for strength, club ID × competition × group × season × effective dates for membership. A second entry never creates a second rating.

## Evidence and implications

[Opta's June 2025 league comparison](https://theanalyst.com/articles/strongest-leagues-in-the-world-opta-power-rankings-june-2025) places Brazil's top flight (79.4) between Portugal (79.8) and the Netherlands (78.8) by club average. Compare corresponding rosters and means, not champions or a later season. Its [methodology](https://theanalyst.com/articles/power-rankings-your-club-ranked) describes a hierarchical 0–100 measure using results and sometimes xG. Use the explanation for design only. A later article or live ranking cannot supply earlier snapshots. Do not multiply this scale by a constant.

From the [2025 group results](https://rsssf.org/tablesf/fifa-wcc2025.html) ([FIFA tournament record](https://www.fifa.com/en/articles/match-schedule-fixtures-results-groups-teams-stadiums)), count the 28 UEFA versus other games out of 48, excluding four UEFA-only games and 16 games without UEFA. From the **non-UEFA** side:

| Opponent pool facing UEFA | W | D | L | Score share (W + ½D)/N |
|---|---:|---:|---:|---:|
| CONMEBOL | 2 | 3 | 3 | .438 |
| Concacaf | 1 | 1 | 5 | .214 |
| AFC | 0 | 2 | 4 | .167 |
| CAF | 0 | 1 | 4 | .100 |
| OFC | 0 | 0 | 2 | .000 |

These are selected entrants, often repeated opponents, with just one OFC club. Do not invert these rates to continent offsets. Use all eligible pairings, including non-European ties. In the [2024 Intercontinental Cup](https://www.rsssf.org/tablesf/fifa-icc2024.html) Pachuca beat Botafogo 3–0, advanced on penalties after 0–0 against Al Ahly and lost 0–3 to Real Madrid, who entered directly in the final. Advancement is biased by byes and shootouts. Record the middle match as a draw.

### Local distribution audit

Join unique IDs in `club-data/c0-18/{start}/core/ASSOCIATION.TIER.*json` (including plain TIER.json) to the corresponding V8 column. Pool regional groups once per tier for this diagnostic only. Values are sorted elements at zero-based floor((N−1)q), q = .1, .5, .9. These are pack samples, not claims of complete league membership.

| Pool | January N · P10 / P50 / P90 | July N · P10 / P50 / P90 |
|---|---|---|
| ENG 1 | 20 · 1659 / 1815 / 1937 | 20 · 1700 / 1826 / 1906 |
| ENG 2 | 24 · 1523 / 1586 / 1628 | 24 · 1541 / 1585 / 1647 |
| ENG 6 | 48 · 1090 / 1090 / 1115 | 48 · 1024 / 1119 / 1302 |
| ENG 7 | 88 · 1005 / 1005 / 1005 | 88 · 920 / 1133 / 1133 |
| ENG 8 | 176 · 920 / 920 / 920 | 176 · 958 / 958 / 1058 |
| GER 4 | 90 · 1199 / 1321 / 1419 | 91 · 1256 / 1334 / 1403 |
| ESP 4 | 90 · 1366 / 1432 / 1483 | 90 · 1363 / 1436 / 1454 |
| ITA 4 | 162 · 1284 / 1284 / 1284 | unavailable in sampled packs |

January ENG 1–2 central gap is 229, GER 1–2 is 126 (1726 to 1600). No universal tier drop. Flag zero P90–P10 or ≥50% at one value as a possible default. Exclude such cells from spread training. Check membership churn and missing packs before interpreting movement. Across 283 kind-B pairs in `reserveIdentities.json` with both V8 IDs, parent minus reserve P10/P50/P90 is 113/262/419 in January and 127/277/432 in July. A single parent deduction would miss substantial variation.

## One evidence contract for eight streams

| Stream | Required calibration split |
|---|---|
| UEFA West | Lock V8, separate regional feeders and reserve sides, flag missing July memberships. |
| UEFA East/North | Lock V8, align calendar-year and split seasons, keep suspended pathways separate. |
| AFC East | Separate Australian national and state systems. Use verified cup encounters without assuming promotion. |
| AFC West | Distinguish licensing, closed entries and sporting qualification. No implied feeder. |
| CAF | Retain regional groups and mark continental-only coverage. Do not interpret missing results as defeats. |
| CONMEBOL | One Brazilian identity across state and national play, no synthetic fifth tier. Split Argentine federal and metropolitan routes. |
| Concacaf | Separate closed leagues, affiliate teams and open pyramids. Join split championships without counting combined tables twice. |
| OFC | Separate professional and domestic entries pending identity confirmation. Report single-club bridge dependence. |

For every input retain source ID, publisher, URL or local path, edition, observation date, first known date, retrieval date, checksum/version, rights, field, raw value and adjudication. Keep a conflict log. Require evidence available before the first unplayed day, or explicitly known at opening for membership. Unknown timing goes to review. Never backfill January from July. Retrospective reconstructions need dated original evidence.

Priority after locks and save continuity:

1. Official federation, league, confederation and FIFA match sheets, registrations and rulings. Reconcile venue, duration, squad and sport result separately from legal standings.
2. Corroborated archives such as RSSSF for gaps. Match by competition, edition, round, leg, kickoff and canonical opponents. Resolve postponements and duplicate feeds once. Withhold unresolved scores.
3. Dated broad ratings with documented methodology and permissible use. Cross-check ClubElo and Opta on overlapping clubs. Treat shared result inputs as correlated. Never stack several providers as independent games.
4. Verified tables or promotion cohorts only when raw matches are absent, then matched peer priors. Exclude budgets, badges, reputation, random noise, friendlies, walkovers and simulated results from historical fitting.

## Proposed offline estimator

1. Fit each cutoff separately. For each season or half-season model strength R as pool centre + club deviation. Pool = association × competition pathway × tier × group × period. For concurrent competitions use a single primary pool (documented regular league, otherwise a separate pathway pool) and one latent club strength across events. Constrain deviations to sum to zero over a complete roster. For partial lists use a matched full-roster prior and leave the missing composition uncertain. Do not centre on qualifiers.
2. For each completed competitive game use 90-minute score y = 1, ½ or 0. Exclude ambiguous extra-time totals. Use E = 1/(1+10^((Raway−Rhome−H)/400)), consistent with `seasonalElo.ts`. H is zero at neutral sites, otherwise the dated project home edge. Test host-country effects separately. Minimise weighted fractional cross-entropy −Σw[y ln E + (1−y) ln(1−E)] plus Gaussian penalties (parameter minus prior mean)²/(2 variance). This predicts expected score, not three-way win probability. Start with five years and w = 2^(−ageDays/730), halve weight for uncorroborated secondary records, test 365/1095-day alternatives. Use dated anchors only at their observed period. Link adjacent club periods with a zero-mean change penalty learned from continuing clubs, including movers. Never impose today's V8 on a historical match.
3. Learn within-pool spread from informative complete peer seasons, using (P90−P10)/2.563 as a robust normal-scale starting value. Estimate differences between pools from domestic cups, playoffs, continuing movers, continental ties and world events jointly. Model the actual entrants' deviations. Pool weak group effects toward the same tier and pathway. Estimate transition gaps and variances from comparable routes by cross-validation. Match peers by calendar, competition structure, tier and professional status before geography. Shrink toward the broader supported class when fewer than three independent peer seasons exist. No fixed confederation multiplier or enforced ordering of individual clubs.
4. For an external scale, fit a monotone piecewise-linear mapping by isotonic regression on contemporaneous unedited UEFA overlap, giving equal total weight to each league. Require ≥100 distinct clubs across ≥5 leagues and validation holding out entire leagues. Suppress extrapolation beyond overlap. Use mapped values as a sensitivity check first. Only for missing links may a validated mapped pool mean supply a prior, with held-out mapping error included. Never count the same matches twice. In disconnected components domestic outcomes identify differences only. Hold the absolute centre at that mapped prior or a documented matched peer centre, widen uncertainty and label prior-only. With no defensible peer, return unresolved.
5. For a club without results use the pool centre. If only a reliable table exists, estimate deviation from within-group points-per-game percentile p (midranks, best highest), clipped to [.05,.95], using spread × inverse-normal(p) × games/(games+12). Validate the shrinkage constant against masked clubs. Use sporting points before administrative deductions where documented. Never combine that table with its underlying matches. Identical evidence may produce ties.
6. For feeders without fixtures use verified membership and the source group prior. When only the receiving tier is observed subtract the learned route gap with its uncertainty. A first-ever observed promoted side can use the historical mover cohort conditional on its exact route instead of an unconditional feeder prior. Do not add a promotion bonus to an already ranked champion. For B/C/U23 sides use their own results and same-kind peers in the actual competition. Test parent strength as a centred predictor within that peer group only if it improves held-out error by parent family. Otherwise coefficient zero. No shared history, forced ceiling or promotion entitlement.

## Uncertainty and handoff

Refit with 1,000 seeded cluster bootstrap draws (seed 142), resampling competition editions and domestic league seasons, keeping ties together. Draw peer centres, transition gaps and mapping errors from out-of-fold residuals in each draw. Retain disconnected draws as prior-only. Report median, P05/P95, bridge removal sensitivity and distinct opponents. Calibrate interval width by masking known ratings in held-out pools. With too few independent clusters use pooled peer prediction errors as a floor. If unsupported, report unquantified uncertainty, never zero. Effective games = min(Σw, (Σw)²/Σw²), zero for no games.

Assign the weakest applicable grade. A bridge is an observed cross-pool link on a path to dated anchors. Count independent editions, excluding mirrored sources.

| Grade | Minimum evidence for a new estimate |
|---|---|
| High | ≥30 effective games, ≥12 opponents, ≥3 bridge editions, 90% interval width ≤160 Elo, removing any one bridge edition shifts centre ≤40 |
| Medium | ≥12 effective games, ≥6 opponents, ≥2 bridge editions, width ≤300, shift ≤80 |
| Low | Other connected estimates including table-only and weakly linked teams |
| Prior-only | No club evidence or no supported path to anchors, even with many local matches |
| Unresolved | Identity conflict or no defensible centre. Withhold. |

Record lock status separately from statistical confidence. Future handoff fields per ID/start include pool, role, parent, membership and eligibility sources, method/version, status, estimate or null, interval, grade, effective games, opponents, bridge editions, last evidence date, source IDs, flags and review reason. Keep estimates distinct from sourced Elo. Publish coverage counts by stream, start, pool, role, grade and exclusion reason, including zero-coverage groups. Review proposed openings outside the V8 test range 500–2300 before import, without clipping or changing existing values.

## Continuity and inflation controls

- In a save, settle the old window once, then carry the exact closing value and history by ID through promotion, relegation, regional reassignment, inactivity, reload and return. Example: 1372.50 closing remains 1372.50 on entry. New snapshot estimates apply to fresh starts only. A dormant club can become less certain without gaining or losing points.
- For proposed expansion accounting, use paired equal and opposite transfers rounded once in hundredths against the same opening ratings. No bonuses for qualification, title, visibility or fixture count. No change without a counted match. Never recenter survivors after departures or force a promoted club toward the destination mean. Keep entry, exit and cross-pool flows separate. No updates from synthetic assumed fixtures.
- Existing `seasonalElo.ts` includes a European bonus and other settlement terms. Preserve those exactly. Audit paired transfers separately from policy effects, including caps and rounding. Compare preserved paths with a matched V8 control. Quarantine mixed-policy residuals for review before enabling new competitions. Never fund corrections by changing European ratings.

## Validation plan and release decision

These are future research gates. No fitting, backtest or simulation is claimed here.

1. **Integrity.** Diff all 8,304 V8 cells, all 63 approvals, legacy policies and saved histories. Require zero changes, duplicate active strengths, future evidence, untraceable inputs or duplicate matches. Check January and July independently. Reconcile pack counts against registered membership and flag unknown groups. Reproduce the two audit tables above.
2. **Blind testing.** Roll forward at six-month cutoffs with strictly earlier training data, using only contemporaneous archives. Hold out the entire 2025 Club World Cup from a pre-tournament fit, then each Intercontinental Cup edition in turn with its own pre-event cutoff. Exclude derived rankings containing the holdout. If dated anchors are unavailable mark that fold untestable. Separately hide clubs, whole leagues, reserve families and feeder pathways. Hold out first ten post-promotion games and report automatic and playoff movers separately. Tune on inner chronological folds only.
3. **Benchmarks.** Compare on identical rows against the exact dated R6 prior where available, a pooled tier mean and a carry-forward baseline for movers. Report coverage, mean squared expected-score error, fractional log loss, mean signed y−E and reliability by expected-score decile. Report masked-rating MAE, 90% interval coverage and P10/P50/P90 by tier, role and grade. Separate edited anchors and repeated defaults from target labels. Give match-weighted and equal-pool results, with paired edition/season bootstrap 95% intervals.
4. **Decision.** Require improvement against the strongest applicable baseline in pooled score error with the upper 95% bound on the difference below zero. In each supported stratum require absolute mean bias ≤.05, error increase ≤.005 and 85–95% coverage on masked ratings. Fewer than 100 games or five independent editions, or fewer than 50 masked ratings for coverage, means insufficient evidence for that gate. Keep those estimates provisional. Flag reversed tier centres, collapsed spread, extreme tails and changes over 100 points on removing one tournament for review. Never tune to force the 2025 table.
5. **Stress tests.** Replay 20 seasons across 100 paired seeds with identical fixtures/results in detailed and background paths, then thin to 25% and zero fixtures. Include a single bridge, disconnected islands, uneven schedules, reserve restrictions, turnover, returning feeder clubs and save/reload at both boundaries. Require exact identity and carry continuity, deterministic replays, zero idle movement and exact agreement for identical counted inputs. Reconcile closing total = opening + entrants − exits + net external transfers + documented policy terms in integer hundredths. Require zero unexplained drift per component per window. In balanced closed expansion pools require zero net transfer and inspect dispersion against full-schedule controls for runaway tails. Compare sparse and full schedules on the same continuing cohort, with no systematic positive drift attributable to missing games.
6. **Handoff.** Archive immutable source hashes, split IDs, fit settings, coverage, exclusions, residual ledgers and failures. Block adoption on any failed invariant. Require separately reviewed data and engine proposals after the regional evidence is available. This document grants no deployment authority.
