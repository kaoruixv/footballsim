# Stage 5B · Squad management, tactics and player simulation

Local branch `codex/stage-5b` starts at `83a937160ec83d9fd17bd18448629b2b075cb501` on `codex/club-c04-c3-5a`. Keep the C0.4 research assets, crests, prepared packs and dist private as described in [COMBINED-QA.md](COMBINED-QA.md).

## Using the editor

- For a national team, open its profile from World Rankings or a fixture. Choose **Squad & tactics**.
- For clubs, start a simulation, set a competition to **Detailed**, open **Clubs**, then choose **Squad & tactics** beside a club.
- Select a pitch position and a player to swap. Use **Players** to rest or recall players, inspect availability and see career totals. Select reserves, an optional outfield substitution and a captain. Changing formation clears manual picks. **Auto pick XI & bench** retains the tactical instructions and resting list.
- **Save team plan** activates the team and enables management across the current timeline. Other teams stay automatic. Uncheck the timeline switch to pause all plans, or use **Return to automatic** for one team. The two game modes have independent saves.
- Both engines commit a whole result before playback. Set a minute for the second set of tactics or a requested substitution before playing. A substitution can be skipped when the players, quota or window are unavailable. Playback displays the recorded change. There is no live pause-and-resimulate command.

## Architecture

| Location | Responsibility |
| --- | --- |
| `src/engine/management.ts` | Shared plans, five shapes, slot mapping, eligible pool, cover, fitness, recovery, sharpness, tactical instructions and report totals. |
| `src/engine/lineups.ts` | Shared pitch intervals and event planner extracted from national squads. Uses the caller's random stream. Enforces unique entrants, keeper replacement, dismissal, injury, era quotas and windows. |
| `src/engine/scoringExposure.ts` | Integrates goal rates across exits, substitutions, tactical changes and fatigue intervals. Goal minutes use the same exposure. Extra time is reevaluated after the interval change. |
| `src/engine/squads.ts`, `simulator.ts`, `fixtures.ts` | Existing national eligibility, historical ratings, annual offsets, events, shootouts and tournament suspensions. The fixture transaction records each side's workload, including replays. |
| `src/engine/club/players.ts`, `match.ts` | C0.4 adapter, generated cover, seeded player stream, goals, assists, awards and match reports. |
| `src/engine/club/coaching.ts` | Club plan changes, played fixture inputs and deterministic reconstruction of condition in play order. |
| `src/components/TeamEditor.tsx` | Shared touch and keyboard editor, availability, totals and match sheets. National comparisons also include starts, injuries and clean sheets in the existing career and awards view. |

### Strength and event model

The existing Elo share, venue, form noise and Dixon–Coles model remain the baseline. National matches retain their existing bounded squad residual and positional profile. The new terms compare the effective players on the pitch with fresh regulars from the **same roster**. A uniformly stronger roster does not earn another absolute Elo bonus. Finishing and midfield quality affect the team's rate. Defenders and keepers suppress the opposition's rate. Misplaced players and tired legs reduce effective quality.

Mentality, tempo and formation change the openness of play. Pressing interacts with short passing, counterattacking with high lines and width with midfield density. Possession and pressing affect possession estimates too. The tactical and player multiplier is bounded to 0.55–1.55 before the existing short-handed multipliers. Red cards and unreplaced injuries reduce numbers from the minute of departure. Eligibility uses on ≤ minute < off. A departing player may appear in the event that removes them. Scoring, assisting, shot and keeper attribution use eligible players. The captain is a recorded designation with no invented strength bonus.

### State and replay

- Missing optional fields preserve automatic behavior. National settings store team plans. The timeline's nation records carry append-only workload entries keyed by edition and fixture. The fixture engine writes detached team records. Reset and correction remove invalidated loads and the existing card system restores competition discipline. Match reports remain the source for statistics. National backup version 7, legacy imports and club schema 1 continue to work. Do not expect older binaries to reproduce a managed club save.
- Date-based recovery uses six fitness points per rest day. A national fixture without a date assumes four days since the previous tracked game, respecting the new year. Backdated play cannot rewind a team's recovery clock. Forced injuries last 5–28 days and minor knocks two. Minutes, tempo, line and pressing affect load. Sharpness rises with minutes and falls during inactivity. A clean sheet requires 60 minutes played with no goals conceded on the pitch.
- Clubs embed a team's reference roster when first managed. Previously played managed fixtures retain their own plans in `options.coaching.log`. Existing C3 builds competitions in dependency order. A callback at the match boundary collects applicable fixtures, applies player loads in committed command order and sorts new games within each command by date and key. It rebuilds until fixture inputs stabilize, with a 128-pass error guard. This also permits edited scores and changed draws. Playing ahead deliberately commits those minutes first. Advance the calendar for chronological play.
- National bans continue to follow the existing competition and era rules. Clubs use a provisional one-tracked-match suspension for a dismissal or five accumulated bookings. Background club fixtures never load players or generate new player records. Unmanaged games use the existing path. Workload and club ban accounting covers player-simulated games only. Pausing management or playing in background mode pauses this accounting. National standalone friendlies retain their stateless behavior.
- C0.4 FC26 references supply names, IDs and primary positions. Senior lists are a fallback and positions there are estimated. Lists are not combined because identities can overlap. Registration is unverified. Club ability is estimated deterministically if a rating is absent. Generated replacements have separate IDs and labels. An automatic club opponent uses generated cover unless it has a plan for that game. No bulk database fetch is required.

## Integration notes

C4 can continue changing domestic definitions, access, scheduling, tie rules and progression independently. The calendar change only injects the match function. Resolve overlapping edits in club `index.ts`, `types.ts`, `match.ts`, the `Calendar` constructor and the competition UI by retaining that callback, match keys, replay validation and competition detail gating. The bridge test copies the new shared dependencies into its scratch Vite root. If C4 supplies discipline scopes or substitution exceptions, replace the provisional club defaults and version any change that affects replay.

C0.5 can extend `referencePlayers` behind the current dated-squad boundary. Preserve source IDs and embedded inputs. Existing saves do not require another download to replay. The four broad position groups are the basis for fit. The editor labels narrower assignments, without inferring footedness or hidden real-world attributes. Club rosters are static across seasons. No transfers, employment, finances or scouting are included.

The main growth costs are national workload history, detailed club reports and repeated club projections. Long-run catalogue coverage below exercises the normal automatic path. The managed tests cover a smaller set of teams, manual play, a season transition, a league and cup together, and corrected fixtures. Browser testing uses Chromium emulation and keyboard input. Physical devices and screen readers were not tested.

## Verification

Use the locked dependencies and sibling private inputs described in COMBINED-QA. These are the additional checks for this branch.

```sh
npm run clubs:prepare
npm run build
npm run test:5b
npm run bench:5b -- ../combined-qa
npm run test:5b:browser
```

The benchmark needs an unchanged checkout of 83a9371 with dependencies. Browser checks use PLAYWRIGHT_MODULE and CHROME_BIN as in the existing scripts. The preview listens on loopback. All new tests run locally.

- The focused suite checks missing positions, the 1906 calendar, duplicate and stale picks, rest, fitness, recovery, injury, actual exclusion of a banned keeper, a planned interval substitution, tactical interactions, late changes, seeded replay, edits, rollback, migration and separate branches. It also replays the C0.4 league and cup, tests out-of-order play and validates a JSON round trip.
- Across 5,000 additional managed club finals, the suite checked 685 forced injury exits, 147 reds, 1,499 extra-time matches and 438 sixth substitutions. It checked on-pitch identities, keeper coverage and quota and window limits. High pressing and counterattacking each changed from favorable to unfavorable as the opponent's approach changed. For equal inputs the maximum absolute expected goal difference across the five tested shapes against 4-4-2 was below 0.008. This check measures internal model behavior.
- National regression commands were `test:timelines`, `test:engine`, `test:editions` and `replay`. Coverage includes 625 audit runs, 273 completed editions, historical eligibility and 100,000 match-law simulations.
- Club regression commands were `test:clubs`, `test:clubs:expansion`, `test:clubs:long` and both legacy clubMigration commands in COMBINED-QA. The four expansion runs covered 849,166 fixtures. Ten long runs covered 442,135 fixtures through June 2036.
- Chromium checks passed for `test:5b:browser`, `test:clubs:browser`, `test:timelines:browser`, `test:mobile` and `test:performance`. The editor checks cover both modes at 360 and 1280 CSS pixels, touch or keyboard assignment, reserves, captain, late tactics, rest, recall, overflow, club IndexedDB reload and season history. The additional access, edition, laws, playback, tables and full save Browser scripts passed. The save suite verified navigation at 320, 390, 768 and 1440 pixels.
- Vite still warns about large chunks. The main script measured 1,097,032 gzip bytes. The browser performance run reported startup samples of 254, 238 and 223 ms and heap samples of 35,983–36,869 KiB. Node's localStorage experimental warning appeared in CLI tests.

### Scoring and cost

The benchmark runs 100,000 fixtures for each engine in each of three configurations, 600,000 matches total. Identical inputs include the initial national world seed and the per-match seed. The original and revised default paths produced identical rolling checksums of score pairs and identical histograms. The managed sample rotates the home side through five formations and tactical presets with a 66th-minute switch. It uses fresh sides, synthetic club coverage and eight national teams in 2024. The upset denominator is fixtures with a pre-venue absolute Elo gap of at least 100. The lower-rated team must win.

| Engine and mode | Goals | Home / away goals | Home wins | Draws | Upsets | µs / match | Heap B / match | JSON B / match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Club base | 2.39462 | 1.33686 / 1.05776 | 43.06% | 26.42% | 15.25% | 1 | 689 | 247 |
| National base | 2.63925 | 1.49075 / 1.14850 | 44.43% | 26.04% | 17.61% | 312 | 32,230 | 8,465 |
| Club default | 2.39462 | 1.33686 / 1.05776 | 43.06% | 26.42% | 15.25% | 1 | 682 | 247 |
| Club managed | 2.40345 | 1.34372 / 1.05973 | 43.12% | 26.37% | 15.32% | 167 | 13,068 | 5,065 |
| National default | 2.63925 | 1.49075 / 1.14850 | 44.43% | 26.04% | 17.61% | 320 | 32,402 | 8,465 |
| National managed | 2.64050 | 1.48624 / 1.15426 | 44.38% | 25.90% | 18.34% | 527 | 37,520 | 9,972 |

| Total goals | 0 | 1 | 2 | 3 | 4 | 5 | 6+ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Club base and default | 10,117 | 20,031 | 27,007 | 20,759 | 12,473 | 6,039 | 3,574 |
| National base and default | 8,052 | 17,401 | 25,428 | 21,769 | 14,438 | 7,566 | 5,346 |
| Club managed | 10,029 | 19,997 | 26,933 | 20,756 | 12,565 | 6,038 | 3,682 |
| National managed | 8,120 | 17,292 | 25,123 | 22,162 | 14,451 | 7,572 | 5,280 |

Times are rounded averages from one local run with concurrent QA. Heap is an approximate post-GC delta for a JSON-decoded copy of 1,000 results. The per-match measurements exclude rendering and save transactions. The separate five-run ENG.1 plus ENG.EFL projection test through 1 June 2027 measured a 3 ms median and 284,977 JSON bytes for automatic play, and 17 ms and 524,791 bytes for one managed side. Results vary with machine, fixture mix and squad coverage.
