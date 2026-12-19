# Offline match calibration

Run `npm ci` once, then `npm run calibrate`. The command reads a checked-in fixture file, loads the production match simulator locally through Vite, and prints results to the terminal. It runs outside the game and Pages deployment. The default uses 512 trials per fixture per engine setting. For a quick execution check, use `npm run calibrate -- 16`. Use the default for the published comparison.

## Protocol

- **Population.** South American World Cup qualifying league matches. Use 414 fixtures from the 1998–2014 editions to fit the benchmark and evaluate on 269 fixtures from the 2018, 2022 and 2026 editions. All fixtures in this sample took place in the designated home team's country. The abandoned Brazil–Argentina fixture in the 2022 cycle has no completed score.
- **Targets.** Use the result at the end of play. Restore the two on-field results that were subsequently forfeited in 2016. Bolivia beat Peru 2–0 and Chile drew 0–0 with Bolivia. The 1997 Chile–Peru return match uses the corrected Santiago home assignment from the project replay archive. Fixture dates, cities and scores are bundled in [the calibration CSV](../scripts/fixtures/calibration-conmebol.csv). [International results dataset](https://github.com/martj42/international_results) · [CAS award summary](https://www.tas-cas.org/generated/assets/lists/dceab111-07bc-435f-b5f9-de88eff9db72/Media_Release_5001_5002.pdf)
- **Inputs.** Both forecasts use the same team's database rating at the previous World Cup epoch, frozen through qualification. Each anchor predates the first fixture in its cohort. This avoids interpolating toward the finals-year anchor. The in-game ratings and squad data are retrospective reconstructions. Their original as-of publication dates are unknown. This evaluates the current database on later editions, with that limitation.
- **Venues.** For the engine, fix the first active catalog stadium matching the historical city and host association. Otherwise use the engine's deterministic home-stadium selector. Matches in the same city can use a different stadium from the actual one. The Elo benchmark uses one regional home bonus.
- **Forecasts.** The engine calls its normal 90-minute World Cup qualifier simulation, with the fixture year, default custom-year settings, and no persistent rating updates, injuries or suspensions. The single candidate changes the host-advantage setting from 48 to 96, affecting crowd and environment calculations. Both configurations start each fixture with the same deterministic random seed. Outcome probabilities use a half-count per category. The independent three-outcome Elo benchmark gives home, draw and away weights of `r`, `k × sqrt(r)` and `1`, where `r = 10^((home Elo − away Elo + bonus)/400)`. Fit the bonus and draw weight by minimizing training log loss on the specified grid.
- **Exploratory database diagnostic.** Fit a common offset per nation on the same earlier matches, using the benchmark home/draw parameters and an independent zero-centered 80-point Gaussian prior for each offset. Score these offsets on the held-out editions with the Elo benchmark. This tests persistent offsets across cycles. It does not estimate an individual epoch anchor.
- **Scoring.** Report mean three-outcome Brier score (sum across the three categories, range 0–2) and natural-log loss. Lower is better. Also report goals per match, home wins and draws, coarse home-win calibration bands, and team result residuals (observed minus expected, with a draw worth half a win). Intervals use 2,000 paired resamples of fixture windows within each edition. These describe uncertainty within the three editions. They exclude uncertainty in the historical anchors, training estimates and transfer to other confederations.

## Held-out findings

The benchmark learned a 220-point regional home bonus and a 0.85 draw weight. Those are coefficients for the Elo probability model. The simulation's home setting uses a different scale. The engine matched a stadium in the recorded host city for 235 of 269 held-out fixtures. The other 34 used a home-country proxy. Each engine variant simulated 137,728 matches.

| Forecast | Home wins | Draws | Goals/match | Brier | Log loss |
|---|---:|---:|---:|---:|---:|
| Recorded | 50.93% | 26.39% | 2.409 | | |
| Current engine | 43.54% | 23.47% | 2.607 | 0.5698 | 0.9573 |
| Stronger home setting | 48.36% | 22.83% | 2.611 | 0.5624 | 0.9432 |
| Home-adjusted Elo | 56.32% | 24.77% | | 0.5620 | 0.9437 |
| Elo with training-derived team offsets | 56.27% | 24.67% | | 0.5625 | 0.9471 |

| Edition | Games | Current Brier | Stronger home Brier | Elo Brier | Recorded goals/match | Simulated goals/match |
|---|---:|---:|---:|---:|---:|---:|
| 2018 | 90 | 0.5949 | 0.5768 | 0.5777 | 2.689 | 2.637 |
| 2022 | 89 | 0.5049 | 0.5067 | 0.5497 | 2.506 | 2.598 |
| 2026 | 90 | 0.6090 | 0.6031 | 0.5584 | 2.033 | 2.587 |

The stronger home setting narrowed the home-win gap by 4.82 percentage points. Its Brier change from the current engine was −0.0074 (paired 95% interval −0.0170 to +0.0020). It also predicted fewer draws and slightly more goals. The Elo benchmark's Brier change from the current engine was −0.0078 (−0.0321 to +0.0156). The current engine scored best in 2022. These observations support testing more targeted parameters across additional confederations before changing global defaults.

**Next engine trial.** Vary the crowd effect independently of travel and altitude. Check home and away forecasts for Bolivia, Ecuador and low-altitude hosts separately. Add historically active stadiums for unmatched cities such as El Alto before attributing errors to team strength. Test goal rates and draws separately by cycle. The 2026 edition accounted for the largest scoring discrepancy. Choose parameters on earlier editions and reserve fresh matches for confirmation.

**Database review.** Bolivia exceeded the engine's average predicted result by 0.344 at home but fell short by 0.071 away. Chile was close at home (−0.009) and fell short away (−0.195). A blanket rating increase for Bolivia or decrease for Chile would also move forecasts on the side where each adjustment has weaker support. Audit their 2014, 2018 and 2022 inputs against independently dated pre-campaign ratings after testing the venue effect. Also check whether letting ratings evolve during campaigns improves forecasts over the frozen-anchor protocol.

The exploratory team offsets ranged from −71 for Peru to +42 for Argentina. As a set they worsened held-out Brier by about 0.0005 (paired 95% interval −0.0071 to +0.0081) and worsened log loss from 0.9437 to 0.9471. The offsets improved 2026 but worsened 2018 and 2022. No permanent historical rating edit is supported by that test.
