# C4.5 · Competition realism and regulatory coverage

Local branch `codex/club-c45` in the new `work/club-c45` worktree starts at `0939534b08e862e163a643be6670243c41b43665` on `codex/club-c05-c4-5b-verified`. Development and validation use the private C0.5 release. No data release, workshop interface, managed-player implementation or shared QA infrastructure changes. No merge, push or deployment.

**This is a partial regulatory implementation.** [Accuracy by competition](C45-ACCURACY.md) inventories 280 domestic codes and all three UEFA competitions. [Evidence and outstanding questions](C45-SOURCES.md) supplements the C4 and C3B sources. Many codes still lack an edition-specific official review. A tested format or an official participant list alone cannot certify an entire competition.

| Start | Verified regulations | Partially verified | Provisional | Historical only | Absent |
| --- | ---: | ---: | ---: | ---: | ---: |
| January 2026 | 0 | 110 | 161 | 9 | 3 |
| July 2026 | 0 | 111 | 104 | 8 | 60 |

January has 231 modeled domestic leagues and 37 cups. Of these, 100 can open immediately and 168 defer the opening edition. July has 176 leagues and 36 cups, 186 immediate and 26 deferred. Each start also loads all three UEFA competitions. Deferral carries supplied membership forward without inventing an opening champion or filling unknown scores. Compared with C4, ten more domestic codes have progression in January and five more in July. The two sets overlap.

## Calendar and replay

I reproduced the Torpedo Kutaisi–HJK problem on the parent engine with the full January catalogue, seed 729. The second Conference Q1 leg targeted 16 July 2026 and landed on 18 September, 64 days late. Blocked dates from two summer leagues left no common rest interval. The old forward search kept advancing through the season, dragging the next rounds into September and October. Through June 2036 the parent produced 86 delays over 14 days in January and 93 in July on that seed.

The new projection reserves a common qualifying midweek before it knows the winners. Domestic league matches align around common summer weekend slots. League-phase and knockout dates receive softer protection so a long international or winter break does not push a whole domestic round away. Known results and published fixtures take priority. Top divisions observe international windows, including a projected pattern after 2028. Named winter intervals, optional edition breaks, the opening FA Cup weekend and optional shared grounds affect placement. Cup and UEFA fixtures can move earlier or later, keeping each side's previous game and the start cutoff as lower bounds. The three-day target can fall to two calendar days with a warning. Dates have day resolution, so this does not establish a precise 48- or 72-hour rest period.

Qualifiers must fit within two days of target or fail explicitly. For other fixtures a necessary delay over 14 days remains possible and warns. The search uses local alternatives and reservations, without moving completed games. There is no global calendar optimizer, travel model, verified ground registry or complete police and broadcaster pairing schedule. Changed coefficients can draw different opponents. The dedicated regression therefore forces the original pairing against C0.5 Finnish and Georgian league calendars and asserts **9 and 16 July**. The legacy C4 congestion example deliberately remains unchanged.

## Regulation changes

- **Domestic progression.** Process linked boundaries from the top down. Check reserve owners, disallowed promotions, forced drops and available feeder slots. Prefer supplied regions or prior membership. English tiers seven and eight have two promotion places per group with a single-leg playoff across fully loaded boundaries. Four go down per parent group. Assignments across vacancies can still be estimates. Closed or incomplete groups can withhold movement. Excess administrative drops cannot enlarge a closed field. A German reserve cannot drop to the required fifth tier because the pack ends at tier four.
- **Leagues.** Added two-team Premier League deciders at the title and relegation cuts. Czech 2026/27 adds seeded split dates, regular-season comparisons, survival ties and replacement priority. Cyprus has three successive three-club exchanges where available. Slovenian regional champions enter division two. Gibraltar uses 20 regular games then five or four, with European playoff logic conditional on cup results. C0.5 lacks the Rock Cup. European boundaries in England, complete regional cascades and administrative rulings remain open.
- **Newly modeled records.** Latvia's four zones feed a 19-game national bracket stored under LVA.4.central with a separate pool winner. Lithuania II B adds home and away, mutual wins, title deciders, a multi-team title round and capped replacements. The A division retains 15 loaded clubs despite 16 announced. Moldova's two Liga 2 groups, Malta's third and fourth levels and Cyprus STOK reuse the documented opening models after deferral. No Lithuanian card totals, Maltese transition results, Latvian promotion rulings or Cypriot amateur feeder are assumed.
- **Cups.** Full English fields produce 112 FA first qualifying ties. Replays use the played date. Regional pairings can use explicit assignments. EFL early rounds fall back to approximate sections by club name. Full Coppa Italia uses entry bands, byes, inherited bracket positions and original seed priority for hosting. Exact allocation, invitations, city reversals and many association cups remain provisional.
- **UEFA.** Use prior winners and league results, holder eligibility and vacancies, association performance places, protected transfers and recent-season coefficient tiebreaks. Five completed years with a two-season access lag allow ranking changes from 2032/33 by default. July can use an earlier full imported series. January lacks qualifying history. Pre-start gaps affect early seeding and performance places. Unloaded associations can use rated fallbacks or synthetic entrants. League-phase discipline uses supplied totals or player reports and seeded estimates. Incomplete historical discipline is omitted. Seven prohibited association pairs apply to generated qualifying and league phases alongside same-association protection. Unknown future pre-draw groups, full titleholder circulars, later political decisions and staff cards remain gaps.
- **Reconstruction.** Known domestic home and away fixtures consume matching quotas. Duplicate scheduled league bookings fail. A single missing future UEFA match can be inferred only when matchday membership and home quotas determine both clubs and orientation. Its date is estimated and flagged. Ambiguous phases withhold progression. Historical results, deductions, exclusions and published ties stay fixed.

## Configuration and compatibility

New saves use `club-c45.1` with `domesticVersion: 3`. Omission in a saved input continues to mean C2, value 1 means C3B and value 2 means C4. No in-place upgrades. Older saves retain their original schedules. A version mismatch is rejected. The optional inputs live in [types.ts](src/engine/club/types.ts) and are copied into the simulation. For example, the following fourth argument to `clubEngine.create` shows the syntax with illustrative values.

```ts
{
  regulations: {
    'ENG.1/2025-26': { ranking: { order: ['gd', 'gf', 'headPoints', 'headAwayGoals'] } },
    'GER.1/2028-29': { breaks: [['2028-12-20', '2029-01-11']] },
    'LTU.4/2029': { excluded: ['club-id'] },
    'UEFA/2029-30': { excluded: ['club-id'] }
  },
  venues: { 'home-a': 'shared', 'home-b': 'shared' },
  cupRegions: { 'home-a': 'north' }
}
```

Use actual pack IDs. Season keys match edition labels. Partial league, generic cup and ranking overrides merge one level deep. Replace whole nested structures when changing them. Special cups have dedicated code. A league's forceDown and excluded arrays affect loaded boundaries. Czech withdrawnWinners belongs on the higher division. A UEFA competition's prohibited pairs replace the default list. `reserveParents`, `regions`, `venues` and `cupRegions` use stable IDs. Optional coefficientHistory is a consecutive pre-start array of year, clubs and associations scores. No configuration edits the workshop or fetches live data during replay.

## Validation

Full C0.5 catalogue, all selectable and records-only competitions together, through **30 June 2036**. Fixtures include historical and scheduled games, including future games in open editions at the horizon. Totals count each run separately.

| Start | Seed | Completed archives | Fixtures | Movements | Qualifying games checked | Delays over 14 days | Longest delay |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| January | 19 | 2,760 | 694,968 | 6,761 | 4,284 | 0 | 14 days |
| January | 729 | 2,760 | 695,006 | 6,756 | 4,288 | 0 | 14 days |
| July | 19 | 2,124 | 535,014 | 5,981 | 4,272 | 0 | 14 days |
| July | 729 | 2,124 | 534,947 | 6,041 | 4,264 | 0 | 14 days |

Across 2,459,935 fixtures, 25,539 movements and 17,108 qualifying games the catalogue checks passed. These include a two-day minimum for games on or after the cutoff, unique entrants, opposition and round quotas, prohibited pairs, pot limits, transfer chronology, table arithmetic, archived result stability, cup elimination, FA replays, recovery and season boundaries. The two seeds do not bound every possible save or custom calendar.

Independent examples include the July field of 237 unique European entrants, Shakhtar's direct berth, Paris as first seed, Karviná and Torreense entry stages, England and Spain's performance spots, 112 FA first qualifying ties, the 2026/27 Czech home allocation, national deductions and the Lithuanian exclusion. One held-out Champions League fixture was recovered with its original sides and venue. Removing two withheld progression. The test compares opponents and orientation, without requiring a guessed kickoff date to match. Synthetic cases cover unusual holders, a non-league cup winner, reserve exclusion, withdrawals, blocked qualifiers, shared grounds, title ties and partial selections.

Reproduction from the worktree with private C0.5 inputs and the prepared parent checkout available locally follows.

```sh
npm ci --offline
npm run clubs:prepare
npm run clubs:coverage
npm run build
npm run test:clubs
npm run test:clubs:c4
npm run test:clubs:c45 -- ../verified-c05
npm run test:clubs:expansion
npm run test:clubs:catalogue-long
npm run test:clubs:long
npm run test:5b
npm run test:engine
npm run test:editions
npm run test:timelines
npm run replay
```

- Passed the build and the listed suites. Coverage regenerates the C4.5 matrix and leaves the C4 baseline intact. The evidence list in [clubEvidence.mjs](scripts/clubEvidence.mjs) is independent of test completion. Build chunk warnings and the Node localStorage warning remain.
- The pilot ran five seeds per start through June 2036 (0, 42, 405, 729, 4294967295). Club integration checked 32 English league selection combinations per start, with 6,793 January and 2,485 July pre-cutoff results in the C0.5 foundation checks.
- The optional parent parameter in the C4.5 check loads the separate engine from 0939534. C2, C3B and C4 snapshots generated there at June 2028 were JSON-restored, validated and advanced through 29 June 2029. Serialized editions matched the parent in all six comparisons. This samples the earlier formats, without claiming an exhaustive archive of user saves. Ran `node scripts/clubMigration.mjs <prepared-directory>` separately for c0-2, c0-3 and c0-4 on both starts.
- Managed UEFA play produced player reports and form data. Resuming after July gave the same August editions as uninterrupted progression. Stage 5B passed workload, replay and 5,000 managed final cases. Headless Chrome passed the club and managed browser scripts at 360 and 1280 pixels. The default preview port was occupied, so local copies used loopback ports 19785 and 19796. No browser runner changes were included.

## Remaining work and optional C0.6 inputs

1. Continue official edition reviews, starting with the open major-league European cutoffs, domestic cup allocations and UEFA vacancy exceptions in the matrix. Record the effective season, publication date, federation section and independent fixture or table expectations before raising a grade. Projected seasons reuse the last rule until explicitly superseded.
2. Supply immutable parent and affiliate IDs, season-specific promotion licences, forced demotions, appeals and withdrawals with effective dates. Regional allocations, coordinates and eligible replacement lists would improve cross-group balancing. Include lower feeders for closed boundaries.
3. Add dated qualifying lists, pre-draw groups, all five pre-start coefficient seasons and January qualifying results, disciplinary points including staff, and stadium, city, television and security declarations. Complete domestic cup entries, exemption letters, regional sections, hosted replays, venue reversals and the Rock Cup would reduce fallback awards.
4. Prioritize missing opening results, exact future fixture IDs and round numbers, official winter and international windows, and cross-division memberships. Outstanding records-only cases are ALB.4, AND.2 in July, ARM.2 in July, EST.5.nw, GRE.2, KAZ.3, KOS.2 in July and MDA.2. Each group has its own row and blocker. Keep observations cutoff-safe. No C0.6 data is required by this branch.
