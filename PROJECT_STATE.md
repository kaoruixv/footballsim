# Project State: Football Sim

**Last Updated:** 2026-12-19 | **Phase:** Historical accuracy and gameplay refinement

## 1. Objective

Build a playable alternate-history international football simulator spanning early football to modern tournaments. Historical rules, participation, borders and travel should support plausible fictional results and player-controlled departures from history.

## 2. Hard Constraints & Rules

- **Stack / Tools:** React 19, TypeScript, Vite 6, Tailwind 4, d3-geo, TopoJSON and world-atlas. Run `npm run build` for TypeScript and production validation.
- **Style / Conventions:** Focused changes, readable code, preserve existing saves and caller behavior. Verify specialized historical claims against sources. Keep approximate geography identified in `public/boundaries/SOURCES.txt`.
- **Publishing:** User explicitly authorized automatic publishing of completed, verified game updates. Follow `AGENTS.md`, commit and push to `main` on `kaoruixv/footballsim`, then verify Pages deployment and the served build. Never publish unrelated local changes.
- **Do NOT:** Refactor unrelated files, treat every withdrawal as a ban, invent historical certainty, or claim an exhaustive historical audit.

## 3. Settled Decisions (Source of Truth)

- Live game https://kaoruixv.github.io/footballsim/ . Repository https://github.com/kaoruixv/footballsim . Beta 0.7.0 game changes are in commit `159a2a2`. The package.json version is not the displayed release version.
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

- `AGENTS.md` — standing automatic publishing instruction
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

- Beta 0.7.0 adds sourced qualification history beside teams, more staged exclusions, pre-decision JSON branches and post-draw 2022 Russia branches. Export the alternate outcome before simulating a semifinal. Use Compare a saved branch to see finalist and champion differences. Future simulated scores vary independently.
- Local checks passed: npm run replay and npm run build. Pages runs replay before build. Seven Euro qualifying editions, seven CONMEBOL leagues, the UEFA 2022 seed pots and paths, and the OFC 2022 route have recorded-result checks. The branch check verifies the group records, drawn opponents, and restoration of the saved checkpoint.
- History references and limitations are in docs/qualifying-audit.md. Regional formats outside the replay fixtures remain unchecked. Historical accounts for the prior audit’s named outstanding cases are available, while some awards, replacements and early knockout chains are still approximated by the simulation. No complete browser walkthrough.
- Ideas: a first-divergence match view for branches and a coverage table by qualifying format and edition.

## 6. Deferred / Backlog (Ignore Unless Relevant)

- Complete a sourced, phase-specific audit of historical bans/withdrawals, annulment rules, replacement reasons and player overrides across competitions.
- Check every historical qualification/finals format, seeds, draw restrictions, tiebreakers, replays and playoff progression using recorded outcomes.
- Allow save branching around historical decisions and reproducible comparison of alternate timelines.
- Refine noticeable historical boundary approximations and flag rendering as specific issues arise.
- Continue tuning era-specific travel, climate, altitude and home/host effects against plausible outcomes.

## Keeping future chats small

Start a fresh chat for each discrete task and point it at this file. Ask the agent to read `AGENTS.md` and only the source files relevant to the task. Describe expected behavior and actual behavior in a few lines. Update this file at task completion, replacing stale state instead of appending conversation logs. Keep evidence and long research notes in relevant source references or Git history. Reopen a thread only when continuing the same unfinished task.
