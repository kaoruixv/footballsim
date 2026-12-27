# Club balance V9 — 1.5.0 integration candidate

Baseline: published 1.4.2 (513ad2a2). This is a new-save policy only; existing timelines retain their exact persisted V1–V8 policy. No club IDs, approved V8 opening ratings, sourced results, national match code, release version, or competition rules changed.

| Parameter | V8 | V9 |
|---|---:|---:|
| Default chaos | 55% | 25% |
| Goal share importance (club-only) | 1.00 | 1.06 |
| Domestic / European settlement K | 12 / 18 | 10 / 15 |
| Additional sustained performance swing cap | 35 | 15 |
| Swing slope | 180 | 90 |
| League mean pull / cap | 4% / 12 | 1.5% / 5 |

V9 uses the same opening jitter, historical protection, weak long-term anchor, elite damping and existing European transfer bonus. The club-only goal share adjustment is versioned through the persisted Elo policy; no change to shared national scoring functions. Explicit configured chaos still overrides the default. The small share correction addresses the measured discrepancy between simulated expected score and Elo settlement expectation, preventing systematic punishment of stronger teams. Actual match results still control ratings and promotion; no club-specific winner or standings bias.

## Evidence

`node scripts/clubEloV9.mjs`: 64 seeds per policy per club case, seven distinct leagues, eight club cases including two Championship clubs (the aggregate is case-weighted, not an independent eight-league sample). All seasons use the same July snapshot, league calendar, engine, and fixed seeds; both policies have complete first seasons. Simulations are not a backtest against external historical outcomes.

| Metric | V8 | V9 |
|---|---:|---:|
| Normalised average absolute final-rank deviation from opening strength | 0.1705 | 0.1522 |
| Mean absolute six-month Elo movement | 21.1873 | 16.0127 |
| Mean goals per league fixture | 2.7623 | 2.7609 |
| Inter mean final rank | 2.97 | 2.41 |
| Middlesbrough mean final rank | 8.61 | 6.84 |
| Neutral +200 Elo expected score (win=1, draw=.5) | .72325 | .754875 |
| Neutral +200 Elo outright loss frequency | .1505 | .12525 |
| Neutral +300 Elo outright loss frequency | .09775 | .074125 |

Neutral +200 Elo theoretical expected score is .759747; 8,000 seeded games per gap per policy at gaps 0/100/200/300. Both rating expectation alignment and aggregate rank deviation improve. V9 still allows upsets: Inter was outside the top half after 16 games in 3/64 V8 samples versus 0/64 V9 samples, but specific standings aren't guaranteed. Championship/Lincoln and Turkish outliers remain possible, as intended.

The benchmark additionally verifies all 8,304 approved V8 ratings, both starts' historical scores, reproducible save branch/restore, settlement replay, and performance swing boundaries. Exact V8 serialized-state hashes for a separate ITA.1 test match the unmodified release on both anchors through June 2027 with identical seed/options.

## Remaining validation

Full 1.5.0 integration must run its complete release gates (including the newly registered V9 balance and multi-year selective gates, plus old V8 gates), browser/device and global expanded database coverage. Real historical outcome-distribution backtesting across confederations remains a distinct follow-up: the prior pinned Matches.csv archive is not present locally, and this candidate does not change disputed promoted/feeder opening ratings. Coordinate rating research with `codex/expansion-global-elo` before modifying input ratings.
