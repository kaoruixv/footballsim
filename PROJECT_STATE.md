# Project State: Football Sim

> Historical snapshot: for current branch status, use STATUS.md. For current development and release policy, follow AGENTS.md; older publishing instructions below are superseded.

**Last Updated:** 2026-12-19 | **Phase:** Historical accuracy and gameplay refinement

## 1. Objective

Build a playable alternate-history international football simulator spanning early football to modern tournaments. Historical rules, participation, borders and travel should support plausible fictional results and player-controlled departures from history.

## 2. Hard Constraints & Rules

- **Stack / Tools:** React 19, TypeScript, Vite 6, Tailwind 4, d3-geo, TopoJSON and world-atlas. Run `npm run build` for TypeScript and production validation.
- **Style / Conventions:** Focused changes, readable code, preserve existing saves and caller behavior. Verify specialized historical claims against sources. Keep approximate geography identified in `public/boundaries/SOURCES.txt`.
- **Publishing:** Follow `AGENTS.md`. Deployment, merge, and push to `main` require explicit approval for the current release; never publish unrelated local changes.
- **Do NOT:** Refactor unrelated files, treat every withdrawal as a ban, invent historical certainty, or claim an exhaustive historical audit.

## 3. Settled Decisions (Source of Truth)

- Live game https://kaoruixv.github.io/footballsim/ . Repository https://github.com/kaoruixv/footballsim . Beta 0.7.4 corrects qualifying standings highlights and destinations. The package.json version is not the displayed release version.
- Work in the actual Git checkout `work/release` relative to the enclosing workspace. `outputs/footballsim` is a delivery mirror. Original imported project was `/Users/kaoru/.gemini/antigravity/scratch/alt-football-sim/`. Check current Git status before changing anything.
- Implemented earlier releases include transcript-inspired 1910–1926 formats, a historical 1930 versus continued 16-team timeline choice, and later real/alternative rules. Inspect current code before assuming any individual format is historically complete.
- WWII cancellation follows the launch setting. Disabling WWII uses a fictional postwar political transition. Germany's postwar eligibility is represented. Travel/home advantage varies with era and venue factors stored in the stadium database.
- Bans and withdrawals are distinct, with player overrides. Russia plays the 2022 WC qualifying group. Review before R2 allows suspension or participation. A suspended group winner passes direct qualification to second and the playoff place to third. A suspended runner-up enters the draw and its first opponent advances by walkover without score/Elo changes.
- Playoff paths display separately where the format uses paths, including three for UEFA 2022 and four for 2026. Bulk group simulation pauses for the eligibility review. Instant Tournament follows selected rules automatically.
- Nonparticipants remain in qualifying tables, rank last with zero statistics and cancelled fixtures. Late withdrawals can preserve played fixture records while annulling their standings results. Coverage includes Kenya/Zimbabwe AFCON 2023, North Korea WC 2022, Liberia/Tanzania WC 1994, and selected AFCON 2015 cases including Gambia–Seychelles. Remaining cases still need audit.
- Map uses football associations with historical names, flags and territory changes. Austria and Hungary separate, Bohemia uses a marker, Cyprus uses its full outline. Egypt carries UAR naming in the relevant period. China naming applies before 1949.
- Island markers use a largest-island cutoff smaller than Trinidad island (about 4,768 km²), with historical associations and continental microstates retaining special markers.
- Balkans use 1900 through 1913, 1914 through 1917, then a representative post-WWI arrangement from 1918. Ottoman overlay is dissolved into Anatolia to remove the seam. Prewar Bessarabia is Russian, with an approximate outline.

## 4. Key Files / Structure

Paths below are relative to the Git checkout.

- `AGENTS.md` — current development efficiency and release instructions
- `src/App.tsx` — application state and actions
- `src/types.ts` — shared simulation/save types
- `src/engine/simulator.ts` — qualifying progression and simulation
- `src/engine/wartime.ts` — wartime tournament cancellation
- `src/data/participation.ts` — historical eligibility decisions
- `src/data/historical/continentalDraws.ts` — continental qualifying formats
- `src/data/historicalDraws.ts` — historical draw configuration
- `src/components/TournamentView.tsx` — tournament and eligibility controls
- `src/components/GroupStandingsCard.tsx` — standings and participation display
- `src/components/KnockoutTiesTable.tsx` — playoff paths and ties
- `src/components/WorldMapView.tsx` — map lenses and rendering
- `src/data/boundaries/` — historical boundary snapshots
- `public/boundaries/SOURCES.txt` — geography sources and approximations
- `src/data/stadiums.ts` — venue and travel factors
- `src/data/flagMap.ts`, `src/data/mapPins.ts` — flags and map markers
- `src/data/changelog.ts` — visible release version/history
- `.github/workflows/deploy.yml` — GitHub Pages deployment

## 5. Current Active Task (This Thread Only)

- Beta 0.7.1 implements the audited World Cup decisions for 1958, 1966, 1974, 1990, 1998, 2006 and 2018. Selection before the draw supports individual reversals. Kuwait’s three awards resolve on their matchdays with zero Elo change. Earlier scores count normally.
- `npm run replay` checks dated samples for 58 competition/stage-type combinations plus the 1958 Afro-Asian route. A coverage guard checks every curated format from 1934 onward. The suite also replays the selected Euro, CONMEBOL, UEFA and OFC routes from 0.7.0. See docs/qualifying-audit.md for sources and sample limits. Full progression for every edition and browser interaction remain unverified.
- Release validation uses `npm run replay` and `npm run build` locally and in Pages CI. No new dependency.
- In a qualifying zone, open **Historical replay report**. The active and archived rounds are checked in progression order. Use `npm run replay:report -- timeline.json WORLD_CUP 2022 zone_UEFA` for the same comparison on an exported timeline. CLI exit codes are 0 for agreement so far, 1 for a difference and 2 for unavailable or invalid input.
- Coverage includes the 58 format samples, the modeled 1958 Afro-Asian route, seven Euro group stages and their recorded playoff ties, CONMEBOL's recorded qualifying places from 1998–2022 and the 2022 UEFA groups and paths. Sample-only draws check known participants. Dated scores use historical date order. Undated records use reference order. A pending result is skipped until played. A valid alternate draw or fictional score can be the first difference.
- Verified locally with the replay suite, TypeScript and Vite, the export CLI and a production-build Chrome walkthrough from Continue Saved Timeline to the open report. Regression cases cover a score difference in an archived round taking priority over a later draw, an annulment changing first place, a played cancelled fixture, and unchanged historical baselines.
- Beta 0.7.3 reproduced a real qualifier error with the report. Angola and Nigeria tied on 21 points in 2006 CAF Group 4. Nigeria incorrectly ranked first on overall goal difference. Historical qualifying now compares the tied teams’ head-to-head points, goal difference and goals scored first. Recorded second-round berths accept the simulated preliminary winners. See docs/qualifying-audit.md for FIFA and RSSSF references.
- The new regression drives the preliminary round with the historical advancing teams, then checks all 150 recorded second-round scores, all 30 places and all five qualifiers. Changing Angola’s home win to a draw advances Nigeria. The 2010 rules control keeps Nigeria first with the same original scores. A last-resort neutral playoff in 2006 remains unmodeled.
- The offline calibration benchmark is available with `npm run calibrate`. See [protocol and results](docs/calibration.md). It fits a home-adjusted Elo benchmark on 414 CONMEBOL qualifying fixtures from 1998–2014, then tests 269 fixtures from the 2018, 2022 and 2026 editions using pre-cycle Elo anchors and 512 simulations per engine setting per fixture.
- Held-out Brier scores were 0.5698 for the current engine, 0.5624 for stronger home advantage, 0.5620 for home-adjusted Elo and 0.5625 for Elo with fitted team offsets. The paired uncertainty intervals include zero improvement. Keep historical Elo values and live engine defaults. Next, separate crowd and environmental effects, audit Bolivia and Chile by venue and dated ratings, and confirm changes on fresh fixtures outside this sample.
- Proposed next: add a tiebreaker explanation beside a standings difference. Show the tied teams, relevant head-to-head scores or goal ratios, and the edition's comparison order. Verify it with a known tie and an edited score that reverses the order.
- Proposed next: add Replay to this fixture. Rebuild a separate branch to the checkpoint immediately before the difference, preserving the source save and historical draw. Verify the two branches have identical prior fixtures and that editing the checkpoint affects only the new branch.

- Beta 0.7.4 verifies the 2022 AFC final groups against all 60 recorded scores and the displayed rows against the four direct qualifiers and two AFC playoff teams. Other rendered-table checks cover five further AFC editions and the 2026 CAF, CONCACAF and OFC routes. CAF compares runners-up across unequal group sizes using normalized results.
- Run `npm run calibrate:world` for the offline worldwide benchmark. It covers 6,514 held-out fixtures across 214 teams, six confederations and 1920–2025, including all 964 men's World Cup matches through 2022. See [results by decade, region and match type](docs/world-calibration-results.md) and [sample design and limitations](docs/calibration.md). The worldwide benchmark holds out decades and the South American benchmark holds out qualifying editions.
- Worldwide Brier scores were 0.551 for the current engine, 0.546 for stronger home advantage and 0.545 for home-adjusted Elo. The stronger setting improved host win predictions from 46.2% to 52.0% against 51.8% observed. It performed worse in OFC and cross-region games. Keep current live settings until an independent test separates venue and travel effects.
- Next calibration experiments: fit crowd strength on earlier competitive home games, then score fresh whole editions and neutral-site controls by region. Test era scoring against the 1930s–1950s goal shortfall and the draw mechanism for 300+ Elo gaps (14.8% actual versus 9.0% predicted). Audit a team's historical rating only if persistent away and neutral residuals agree with an independently dated source. Preserve the original anchor, source and validation scores for any proposed database patch.

## 6. Deferred / Backlog (Ignore Unless Relevant)

- Complete a sourced, phase-specific audit of historical bans/withdrawals, annulment rules, replacement reasons and player overrides across competitions.
- Check every historical qualification/finals format, seeds, draw restrictions, tiebreakers, replays and playoff progression using recorded outcomes.
- Allow save branching around historical decisions and reproducible comparison of alternate timelines.
- Refine noticeable historical boundary approximations and flag rendering as specific issues arise.
- Continue tuning era-specific travel, climate, altitude and home/host effects against plausible outcomes.

## Keeping future chats small

Start a fresh chat for each discrete task and point it at this file. Ask the agent to read `AGENTS.md` and only the source files relevant to the task. Describe expected behavior and actual behavior in a few lines. Update this file at task completion, replacing stale state instead of appending conversation logs. Keep evidence and long research notes in relevant source references or Git history. Reopen a thread only when continuing the same unfinished task.
